import { createHash, randomBytes } from 'node:crypto';
import { type Ctx, flushOrConflict } from '@buffcore/server';
import type { z } from 'zod';
import { standingOf, standingsOf } from './consent.ts';
import { AddressEntity, type Contact } from './entity.ts';
import type { linkPage, makeLink } from './link-contract.ts';
import { type PreferenceToken, PreferenceTokenEntity } from './link-entity.ts';
import { oneClickPath } from './link-one-click.ts';
import { resolve, resolveOrNull } from './people.ts';
import { type Caller, refuse } from './roles.ts';
import { topicAnswersOf, topicStanding } from './topic-consent.ts';
import { liveTopics, topicOf } from './topics.ts';
import { AGAIN, LINK_BYTES, LINK_DAYS, type LinkState } from './vocabulary.ts';

const DAY = 24 * 60 * 60 * 1000;

/** What a token is kept as: nothing but this hash, so the token itself reaches no query, log or row. */
const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');

/** A link that opens: its row, the person it is for (the one they became, if merged) and whether it is out of date. */
export interface Link {
  row: PreferenceToken;
  person: Contact;
  expired: boolean;
}

/** The link a token opens, or null when it was never ours or its person is gone. */
export async function linkOf(ctx: Ctx, token: string, now = new Date()): Promise<Link | null> {
  const row = await ctx.em.findOne(PreferenceTokenEntity, { tokenHash: hashOf(token) });
  const person = row && (await resolveOrNull(ctx, row.accountId, row.contactId));
  return row && person ? { row, person, expired: row.expiresAt <= now } : null;
}

/**
 * Make the link for one person and one message. The token is random and in the answer once; a double
 * opt-in names the topics it says yes to, which must be hers.
 */
export async function makeOne(ctx: Ctx, caller: Caller, body: z.infer<typeof makeLink.body>) {
  const person = await resolve(ctx, caller.accountId, body.id);
  const live = new Set((await liveTopics(ctx, caller.accountId)).map((topic) => topic.slug));
  if (body.confirms.some((key) => !live.has(key))) throw refuse(400, 'contacts.errors.noTopic');
  const token = randomBytes(LINK_BYTES).toString('base64url');
  const now = new Date();
  ctx.em.create(PreferenceTokenEntity, {
    accountId: caller.accountId,
    contactId: person.id,
    tokenHash: hashOf(token),
    message: body.message,
    business: body.business,
    confirms: [...new Set(body.confirms)],
    expiresAt: new Date(now.getTime() + LINK_DAYS * DAY),
    usedAt: null,
    createdAt: now,
  });
  await flushOrConflict(ctx.em, AGAIN);
  return {
    token,
    path: `/u/${token}`,
    confirmPath: `/confirmed/${token}`,
    oneClickPath: oneClickPath(token, body.topic),
  };
}

/** What every call says for a link that was never ours: no name, no address, no topic. */
const NOBODY: z.infer<typeof linkPage> = {
  state: 'unknown',
  business: '',
  email: '',
  days: LINK_DAYS,
  topics: [],
  confirms: [],
  confirmed: false,
};

/**
 * A person's page as it stands now: their address, each of her topics and whether they get it by
 * email, and whether the link works. `state` is what the page shows: stopped when they asked us to
 * stop, else out of date, else open; a call may say it for itself (a stop on an old link).
 */
export async function pageOf(
  ctx: Ctx,
  link: Link | null,
  state?: LinkState,
): Promise<z.infer<typeof linkPage>> {
  if (!link) return NOBODY;
  const { row, person } = link;
  const [topics, channels, answers, email] = await Promise.all([
    liveTopics(ctx, row.accountId),
    standingsOf(ctx, row.accountId, [person.id]),
    topicAnswersOf(ctx, row.accountId, [person.id]),
    ctx.em.findOne(AddressEntity, { contactId: person.id, channel: 'email', isPrimary: true }),
  ]);
  const stopped = standingOf(channels.get(person.id), 'email') === 'stopped';
  return {
    state: state ?? (link.expired ? 'expired' : stopped ? 'stopped' : 'open'),
    business: row.business,
    email: email?.addressText ?? '',
    days: LINK_DAYS,
    topics: topics.map((topic) => ({
      ...topicOf(topic),
      on:
        topicStanding(channels.get(person.id), answers.get(person.id), 'email', topic.slug)
          .state === 'agreed',
    })),
    confirms: row.confirms,
    confirmed: row.usedAt !== null,
  };
}

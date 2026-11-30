import { type Ctx, flushOrConflict } from '@buffcore/server';
import type { z } from 'zod';
import { countsOf, mayContact, standingOf, standingsOf } from './consent.ts';
import type { canSend, recordConsent } from './contract.ts';
import { AddressEntity, ConsentEntity, ContactEntity } from './entity.ts';
import { resolve, resolveOrNull } from './people.ts';
import { type Caller, refuse } from './roles.ts';
import { topicAnswersOf, topicStanding } from './topic-consent.ts';
import { isLiveTopic } from './topics.ts';
import { detailOf } from './views.ts';
import { AGAIN, CONSENT_CHANNELS } from './vocabulary.ts';

/**
 * Write down what a person said (C-007). A change is a new row, never an edit, and the same answer
 * again writes nothing. A stop counts on every channel at once, whichever one it was said on; once
 * a person has stopped, nothing but another stop is written: only they can start again, and no
 * import or owner's yes undoes it.
 */
export async function answerFor(
  ctx: Ctx,
  caller: Caller,
  id: string,
  body: z.infer<typeof recordConsent.body>,
) {
  const { topic } = body;
  const person = await resolve(ctx, caller.accountId, id);
  const standing = (await standingsOf(ctx, caller.accountId, [person.id])).get(person.id);
  // A stop is from everything, so it is never about one topic.
  if (topic && body.state === 'stopped') throw refuse(400, 'contacts.errors.stopTopic');
  if (topic && !(await isLiveTopic(ctx, caller.accountId, topic))) {
    throw refuse(400, 'contacts.errors.noTopic');
  }
  if (body.state !== 'stopped' && standingOf(standing, body.channel) === 'stopped') {
    throw refuse(409, 'contacts.errors.stopped');
  }
  const held = topic
    ? (await topicAnswersOf(ctx, caller.accountId, [person.id])).get(person.id)?.get(topic)?.[
        body.channel
      ]?.state
    : undefined;
  const now = new Date();
  for (const channel of body.state === 'stopped' ? CONSENT_CHANNELS : [body.channel]) {
    if ((topic ? held : standingOf(standing, channel)) === body.state) continue;
    ctx.em.create(ConsentEntity, {
      accountId: caller.accountId,
      contactId: person.id,
      channel,
      topic: topic ?? null,
      state: body.state,
      source: body.source,
      evidence: body.evidence,
      at: now,
    });
  }
  await flushOrConflict(ctx.em, AGAIN);
  return { person: await detailOf(ctx, person) };
}

/**
 * May this person be sent to on this channel, about this topic when there is one? Not when they are
 * unknown to us, have not agreed, or the topic is not one of hers. A stop covers every topic.
 */
export async function sendCheck(ctx: Ctx, caller: Caller, query: z.infer<typeof canSend.query>) {
  const person = await resolveOrNull(ctx, caller.accountId, query.id);
  const { topic } = query;
  // Someone in a forget's hold is sent nothing, whatever they agreed to (C-042).
  if (!person || person.forgetAt || (topic && !(await isLiveTopic(ctx, caller.accountId, topic)))) {
    return { allowed: false, state: 'unknown' as const };
  }
  const standing = (await standingsOf(ctx, caller.accountId, [person.id])).get(person.id);
  if (!topic) {
    return {
      allowed: mayContact(standing, query.channel),
      state: standingOf(standing, query.channel),
    };
  }
  const about = (await topicAnswersOf(ctx, caller.accountId, [person.id])).get(person.id);
  const { state } = topicStanding(standing, about, query.channel, topic);
  return { allowed: state === 'agreed', state };
}

/**
 * The consent screen's numbers: how many people stand at each answer on each channel, and the ask to
 * those who have not answered about email. The ask goes to people with an email address who have not
 * answered; whoever asked us to stop is never in it, and is named here with the day they did.
 */
export async function summaryOf(ctx: Ctx, caller: Caller) {
  const { accountId } = caller;
  const [people, emails, standing] = await Promise.all([
    ctx.em.find(
      ContactEntity,
      { accountId, mergedIntoId: null, forgetAt: null },
      { orderBy: { fullName: 'asc' } },
    ),
    ctx.em.find(AddressEntity, { accountId, channel: 'email' }),
    standingsOf(ctx, accountId),
  ]);
  const hasEmail = new Set(emails.map((row) => row.contactId));
  // Named as the list names them: by name, else by their primary email.
  const nameOf = (person: (typeof people)[number]) =>
    person.fullName ||
    emails.find((row) => row.contactId === person.id && row.isPrimary)?.addressText ||
    '';
  const skipped = people.flatMap((person) => {
    const said = standing.get(person.id)?.email;
    return said?.state === 'stopped'
      ? [{ id: person.id, name: nameOf(person), at: said.at.toISOString() }]
      : [];
  });
  return {
    total: people.length,
    channels: countsOf(
      people.map((person) => person.id),
      standing,
    ),
    ask: {
      people: people.filter(
        (person) =>
          hasEmail.has(person.id) && standingOf(standing.get(person.id), 'email') === 'unknown',
      ).length,
      skipped,
    },
  };
}

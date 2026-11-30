import { type Ctx, flushOrConflict } from '@buffcore/server';
import { becameOf, standingOf, standingsOf } from './consent.ts';
import { type Consent, ConsentEntity } from './entity.ts';
import { type Link, pageOf } from './links.ts';
import { refuse } from './roles.ts';
import { topicAnswersOf } from './topic-consent.ts';
import { liveTopics } from './topics.ts';
import { AGAIN, CONSENT_CHANNELS, type ConsentChannel } from './vocabulary.ts';

/** One answer from a person's page, as new history: the page is its source and the message its evidence. */
function write(
  ctx: Ctx,
  link: Link,
  answer: { channel: ConsentChannel; topic: string | null; state: Consent['state']; at?: Date },
) {
  ctx.em.create(ConsentEntity, {
    accountId: link.row.accountId,
    contactId: link.person.id,
    source: 'page',
    evidence: link.row.message,
    at: new Date(),
    ...answer,
  });
}

/** Where this person stands on email now, and what they said about each topic by email. */
async function standingNow(ctx: Ctx, link: Link) {
  const { accountId } = link.row;
  const [channels, answers] = await Promise.all([
    standingsOf(ctx, accountId, [link.person.id]),
    topicAnswersOf(ctx, accountId, [link.person.id]),
  ]);
  return {
    channels: channels.get(link.person.id),
    topics: answers.get(link.person.id),
  };
}

/**
 * Say yes to email on their own word when they have not (or said no), then each topic in `wanted`
 * that they do not already hold. A topic the person turned off that they had said yes to is a no.
 * Only answers that change something are written.
 */
async function choose(ctx: Ctx, link: Link, wanted: ReadonlySet<string>, off: boolean) {
  const { channels, topics: said } = await standingNow(ctx, link);
  const live = await liveTopics(ctx, link.row.accountId);
  if (wanted.size > 0 && standingOf(channels, 'email') !== 'agreed') {
    write(ctx, link, { channel: 'email', topic: null, state: 'agreed' });
  }
  for (const { slug } of live) {
    const held = said?.get(slug)?.email?.state;
    if (wanted.has(slug) && held !== 'agreed') {
      write(ctx, link, { channel: 'email', topic: slug, state: 'agreed' });
    } else if (off && !wanted.has(slug) && held === 'agreed') {
      write(ctx, link, { channel: 'email', topic: slug, state: 'not-agreed' });
    }
  }
}

/** Does this link's person stand stopped on email? Then nothing but their own undo changes it. */
async function stopped(ctx: Ctx, link: Link) {
  return standingOf((await standingNow(ctx, link)).channels, 'email') === 'stopped';
}

/** The topics a person chose: the ones listed are the ones they want; the rest go off. */
export async function saveChoices(ctx: Ctx, link: Link, on: readonly string[]) {
  if (link.expired || (await stopped(ctx, link))) return pageOf(ctx, link);
  const live = new Set((await liveTopics(ctx, link.row.accountId)).map((topic) => topic.slug));
  if (on.some((key) => !live.has(key))) throw refuse(400, 'contacts.errors.noTopic');
  await choose(ctx, link, new Set(on), true);
  await flushOrConflict(ctx.em, AGAIN);
  return pageOf(ctx, link);
}

/** Stop everything: every channel not already stopped, which every topic follows. Never refused for age. */
export async function stopEverything(ctx: Ctx, link: Link) {
  const { channels } = await standingNow(ctx, link);
  for (const channel of CONSENT_CHANNELS) {
    if (standingOf(channels, channel) !== 'stopped') {
      write(ctx, link, { channel, topic: null, state: 'stopped' });
    }
  }
  await flushOrConflict(ctx.em, AGAIN);
  return pageOf(ctx, link, 'stopped');
}

/**
 * For each channel stopped from a person's page: the answer they had before the stop, and the stop
 * that stands. A stop from anywhere else is not here: only a stop the page wrote can be taken back.
 */
function pageStops(rows: readonly Consent[]) {
  return CONSENT_CHANNELS.flatMap((channel) => {
    let before: Consent | null = null;
    let stop: Consent | null = null;
    for (const row of rows.filter((each) => each.channel === channel)) {
      if (row.state === 'stopped') stop = row;
      else if (stop === null) before = row;
      else if (row.source === 'page') {
        stop = null;
        before = row;
      }
    }
    return stop?.source === 'page' ? [{ channel, before, stop }] : [];
  });
}

/**
 * Take back a stop made on the page: each channel it stopped goes back to what the person said before
 * (nothing said before reads as a no), and their topics, which a stop only covered, return with it.
 * A stop that came from a reply, the owner or an import stays, and an out-of-date link changes nothing.
 */
export async function undoStop(ctx: Ctx, link: Link) {
  if (link.expired) return pageOf(ctx, link);
  const { accountId } = link.row;
  const { becomes, merged } = await becameOf(ctx, accountId);
  const records = [link.person.id, ...merged.filter((id) => becomes(id) === link.person.id)];
  const rows = await ctx.em.find(
    ConsentEntity,
    { accountId, topic: null, contactId: { $in: records } },
    { orderBy: { at: 'asc', id: 'asc' } },
  );
  for (const { channel, before, stop } of pageStops(rows)) {
    // After the stop it lifts, so that history reads in order.
    const at = new Date(Math.max(Date.now(), stop.at.getTime() + 1));
    write(ctx, link, { channel, topic: null, state: before?.state ?? 'not-agreed', at });
  }
  await flushOrConflict(ctx.em, AGAIN);
  return pageOf(ctx, link);
}

/**
 * The double opt-in: the person opened the link from the email they were sent, so their yes to email
 * and to the topics it names is written down, once. A stop stands, and a link that confirms nothing
 * is not a confirmation link.
 */
export async function confirmChoice(ctx: Ctx, link: Link) {
  if (link.row.confirms.length === 0) return pageOf(ctx, null);
  if (link.expired || (await stopped(ctx, link))) return pageOf(ctx, link);
  if (link.row.usedAt === null) {
    await choose(ctx, link, new Set(link.row.confirms), false);
    link.row.usedAt = new Date();
    await flushOrConflict(ctx.em, AGAIN);
  }
  return pageOf(ctx, link);
}

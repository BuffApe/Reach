import { type Ctx, flushOrConflict } from '@buffcore/server';
import { standingOf, standingsOf } from './consent.ts';
import { ConsentEntity } from './entity.ts';
import type { Link } from './links.ts';
import { topicAnswersOf } from './topic-consent.ts';
import { liveTopics } from './topics.ts';
import { AGAIN } from './vocabulary.ts';

/** The path a mailbox's own Unsubscribe button posts to (RFC 8058), for one link and its topic. */
export const oneClickPath = (token: string, topic?: string) =>
  `/v1/ext/contacts/pages/${token}/unsubscribe${topic ? `?topic=${encodeURIComponent(topic)}` : ''}`;

/**
 * The mailbox's one-click unsubscribe (C-139, RFC 8058): the person is taken off the email's topic at
 * once, with no page and no question. An email with no topic, or one she has since removed, stops
 * email from her altogether. Never refused for age, as a stop is not; an answer that is already so
 * writes nothing, so a second press changes nothing.
 */
export async function unsubscribeAtOnce(ctx: Ctx, link: Link, topic: string | undefined) {
  const { accountId } = link.row;
  const contactId = link.person.id;
  const [channels, answers, live] = await Promise.all([
    standingsOf(ctx, accountId, [contactId]),
    topicAnswersOf(ctx, accountId, [contactId]),
    liveTopics(ctx, accountId),
  ]);
  const email = standingOf(channels.get(contactId), 'email');
  if (email === 'stopped') return;
  const known = topic && live.some((one) => one.slug === topic) ? topic : null;
  const held = known ? answers.get(contactId)?.get(known)?.email?.state : undefined;
  if (known && held === 'not-agreed') return;
  ctx.em.create(ConsentEntity, {
    accountId,
    contactId,
    source: 'page',
    evidence: link.row.message,
    at: new Date(),
    channel: 'email',
    topic: known,
    state: known ? 'not-agreed' : 'stopped',
  });
  await flushOrConflict(ctx.em, AGAIN);
}

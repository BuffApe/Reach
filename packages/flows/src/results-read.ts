import type { Ctx } from '@buffcore/server';
import { type UpdateDelivery, UpdateDeliveryEntity } from './delivery-entity.ts';
import { type Wanted, want } from './flow-step.ts';
import { judge } from './pause.ts';
import { type UpdateResult, UpdateResultEntity } from './results-entity.ts';
import type { UpdateRow } from './update-entity.ts';
import {
  MESSAGE_PAGE,
  MESSAGE_PAGES,
  OUTCOMES,
  type Outcome,
  RESULTS_FRESH_MINUTES,
} from './update-vocabulary.ts';

/** The part of a `channels` message the results need: which email it is, to whom, and where it stands. */
interface Message {
  id: string;
  peer: string;
  status: string;
  createdAt: string;
}

/** A page of them, newest first. */
interface Page {
  items: Message[];
  nextCursor: string | null;
}

/** What a message status says of the email, or nothing yet (queued, sent). */
const outcomeOf = (status: string): Outcome | null =>
  (OUTCOMES as readonly string[]).includes(status) ? (status as Outcome) : null;

/**
 * The messages of a line, newest first, from `channels` by key, until `enough` says the rest are older than anything
 * wanted. `null` when `channels` is not there (or would not answer): the results then keep what they had.
 */
async function messagesOf(
  ctx: Ctx,
  query: { lineId: string; direction: 'in' | 'out' },
  enough: (message: Message) => boolean,
): Promise<Message[] | null> {
  const found: Message[] = [];
  let cursor: string | null = null;
  for (let pages = 0; pages < MESSAGE_PAGES; pages += 1) {
    const asked: Wanted<Page> = await want<Page>(ctx, 'channels.list_messages', {
      query: { ...query, limit: MESSAGE_PAGE, ...(cursor ? { cursor } : {}) },
    });
    if ('missing' in asked) return null;
    for (const one of asked.done.items) {
      if (enough(one)) return found;
      found.push(one);
    }
    cursor = asked.done.nextCursor;
    if (!cursor) break;
  }
  return found;
}

/**
 * Put what `channels` says on each person's copy: what became of the email, and whether they wrote back to the line
 * after it went. The sent messages are found by ID (ordered by time, so the read stops at the oldest of them); the
 * replies are the messages that came in on the same line since, from the people it was sent to.
 */
async function applyMessages(ctx: Ctx, update: UpdateRow, copies: UpdateDelivery[]): Promise<void> {
  const lineId = update.lineId;
  const ids = copies.flatMap((one) => (one.messageId ? [one.messageId] : []));
  if (!lineId || ids.length === 0) return;
  const oldest = [...ids].sort()[0] as string;
  const since = Math.min(...copies.map((one) => one.createdAt.getTime()));
  const sent = await messagesOf(ctx, { lineId, direction: 'out' }, (one) => one.id < oldest);
  const came = await messagesOf(
    ctx,
    { lineId, direction: 'in' },
    (one) => Date.parse(one.createdAt) < since,
  );
  // `channels` not being there answers neither: the copies keep what they had.
  if (!sent || !came) return;
  const wrote = new Set(came.map((one) => one.peer.toLowerCase()));
  const byId = new Map(sent.map((one) => [one.id, one]));
  for (const copy of copies) {
    const message = copy.messageId ? byId.get(copy.messageId) : undefined;
    if (!message) continue;
    copy.outcome = outcomeOf(message.status) ?? copy.outcome ?? null;
    copy.replied = wrote.has(message.peer.toLowerCase());
  }
}

/** The counts of an update's sent copies: an opened or clicked email was delivered too. */
function countsOf(copies: UpdateDelivery[]) {
  const is = (...outcomes: Outcome[]) =>
    copies.filter((one) => one.outcome && outcomes.includes(one.outcome)).length;
  return {
    sent: copies.length,
    delivered: is('delivered', 'opened', 'clicked'),
    opened: is('opened', 'clicked'),
    clicked: is('clicked'),
    bounced: is('bounced'),
    complained: is('complained'),
    replied: copies.filter((one) => one.replied).length,
  };
}

/**
 * Roll an update's results up from `channels`' message status, and keep them. Then the pause rule looks at the
 * numbers: more bounces or spam marks than the workspace's threshold pauses sending.
 */
export async function rollUp(ctx: Ctx, update: UpdateRow, now: Date): Promise<UpdateResult> {
  const copies = await ctx.em.find(UpdateDeliveryEntity, {
    accountId: update.accountId,
    updateId: update.id,
    status: 'sent',
  });
  await applyMessages(ctx, update, copies);
  const counts = countsOf(copies);
  const kept = await ctx.em.findOne(UpdateResultEntity, {
    accountId: update.accountId,
    updateId: update.id,
  });
  const row =
    kept ??
    ctx.em.create(UpdateResultEntity, {
      accountId: update.accountId,
      updateId: update.id,
      ...counts,
      updatedAt: now,
    });
  Object.assign(row, counts, { updatedAt: now });
  await judge(ctx, update, row, now);
  return row;
}

/**
 * An update's results, as new as a few minutes: read again from `channels` when they are older, or never were.
 * `null` for an update that has sent nothing yet.
 */
export async function resultsOf(
  ctx: Ctx,
  update: UpdateRow,
  now = new Date(),
): Promise<UpdateResult | null> {
  const kept = await ctx.em.findOne(UpdateResultEntity, {
    accountId: update.accountId,
    updateId: update.id,
  });
  const fresh = kept && now.getTime() - kept.updatedAt.getTime() < RESULTS_FRESH_MINUTES * 60_000;
  if (kept && fresh) return kept;
  const sent = await ctx.em.count(UpdateDeliveryEntity, {
    accountId: update.accountId,
    updateId: update.id,
    status: 'sent',
  });
  if (sent === 0) return kept;
  return rollUp(ctx, update, now);
}

import type { Ctx } from '@buffcore/server';
import { lastWordsOf } from './brief-facts.ts';
import { type Holder, HolderEntity, type Item, type Note, type Thread } from './entity.ts';
import { addressesOf } from './lines.ts';
import { mentionRow, mentionsOf } from './mentions.ts';
import { lastItems, namesOf } from './previews.ts';
import { sinceOf } from './reminders.ts';
import { replyingIn } from './replying.ts';
import { type Caller, type Hearing, hearingFor } from './roles.ts';
import { RESTRICTED_KINDS } from './vocabulary.ts';

const toHolder = (row: Holder) => ({ memberId: row.memberId, since: row.since.toISOString() });

/**
 * Conversations as an inbox shows them, in the order given: each with who holds it, its line's
 * address, who it is with and its newest words (none a caller may not hear).
 */
export async function summarize(ctx: Ctx, caller: Caller, rows: readonly Thread[], brief = false) {
  const holders = rows.length
    ? await ctx.em.find(HolderEntity, { threadId: { $in: rows.map((row) => row.id) } })
    : [];
  const holderOf = new Map(holders.map((row) => [row.threadId, row]));
  const addresses = rows.length ? await addressesOf(ctx) : new Map<string, string>();
  const names = await namesOf(ctx, rows);
  const lasts = await lastItems(ctx, rows, await hearingFor(ctx, caller));
  const ids = rows.map((row) => row.id);
  const named = await mentionsOf(ctx, caller, ids);
  const drafting = await replyingIn(ctx, caller, ids);
  const since = await sinceOf(ctx, caller, ids);
  const lastWords = brief ? await lastWordsOf(ctx, caller, ids) : undefined;
  return rows.map((row) => {
    const holder = holderOf.get(row.id);
    // A note that names them is why it is theirs to see, unless they hold it already.
    const namedIn = named.get(row.id);
    const mention = holder?.memberId === caller.userId ? undefined : namedIn;
    const last = lasts.get(row.id);
    return {
      id: row.id,
      lineId: row.lineId,
      lineAddress: addresses.get(row.lineId) ?? null,
      peer: row.peer,
      personId: row.personId ?? null,
      name: row.personId ? (names.get(row.personId) ?? null) : null,
      status: row.status,
      snoozedUntil: row.snoozedUntil?.toISOString() ?? null,
      holder: holder ? toHolder(holder) : null,
      last: last ? { body: last.body, direction: last.direction, at: last.at } : null,
      spam: row.spam,
      showImages: row.showImages,
      forwardedFrom: row.forwardedFrom ?? null,
      mention: mention ? mentionRow(mention) : null,
      replying: drafting.get(row.id) ?? [],
      noReplySince: since.get(row.id)?.toISOString() ?? null,
      ...(lastWords
        ? {
            brief: {
              mail: last?.kind === 'message',
              mentioned: !!namedIn && namedIn.createdAt.getTime() > (lastWords.get(row.id) ?? 0),
            },
          }
        : {}),
      createdAt: row.createdAt.toISOString(),
    };
  });
}

/** One conversation as an inbox shows it. */
export async function summaryOf(ctx: Ctx, caller: Caller, row: Thread) {
  return (await summarize(ctx, caller, [row]))[0] as Awaited<ReturnType<typeof summarize>>[number];
}

/**
 * A stored item as the timeline shows it. A call, or a voicemail's words, is `hidden` — no words and
 * no reference to its audio — where the caller may not hear it (Q9).
 */
export function toItem(row: Item, hears: Hearing) {
  const hidden = RESTRICTED_KINDS.includes(row.kind) && !hears(row.threadId);
  return {
    id: row.id,
    threadId: row.threadId,
    kind: row.kind,
    direction: row.direction,
    body: hidden ? '' : row.body,
    hidden,
    reference: hidden ? null : (row.reference ?? null),
    authorId: row.authorId ?? null,
    subject: row.subject ?? null,
    cc: row.copies ?? [],
    mail: hidden ? null : (row.mail ?? null),
    at: row.at.toISOString(),
  };
}

/** A private note as the timeline shows it: the team's own words, `out`, with its author. */
export const noteAsItem = (row: Note) => ({
  id: row.id,
  threadId: row.threadId,
  kind: 'note' as const,
  direction: 'out' as const,
  body: row.text,
  hidden: false,
  reference: null,
  authorId: row.authorId,
  subject: null,
  cc: [],
  mail: null,
  at: row.createdAt.toISOString(),
});

export const toNote = (row: Note) => ({
  id: row.id,
  threadId: row.threadId,
  authorId: row.authorId,
  text: row.text,
  mentions: row.mentions,
  createdAt: row.createdAt.toISOString(),
});

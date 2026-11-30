import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { dialsOf } from './ai-dials.ts';
import { type AiDecision, AiDecisionEntity, type AiDraft, AiDraftEntity } from './ai-entity.ts';
import type { listRecord } from './ai-record-contract.ts';
import { weekOf } from './ai-record-week.ts';
import { switchOf } from './ai-switch.ts';
import { DRAFTING_MS, said } from './ai-views.ts';
import { dialOf, flagOf, SURE_PERCENT } from './ai-vocabulary.ts';
import { HolderEntity, ThreadEntity } from './entity.ts';
import { namesOf } from './previews.ts';
import type { Caller } from './roles.ts';

type Shape = z.infer<typeof listRecord.response>;
type Item = Shape['items'][number];
type Result = Item['result'];

/**
 * What became of a sort, as its thread says it: put back by her, filed (and still filed), left to a
 * person because it was not sure, or kept as it was sorted.
 */
export function sortResult(row: AiDecision): Result {
  if (row.putBackAt) return 'put-back';
  if (row.filed) return 'filed';
  return row.confidence < SURE_PERCENT ? 'unsure' : 'sorted';
}

/**
 * What became of a draft, as its thread says it: no words is one that was thrown away (it promised what
 * nobody offered); then put away, sent by someone's own Send, in her reply, or still waiting. A draft
 * still waiting on a kind whose dial is Off (C-075) is held back, as its thread holds it: not offered.
 */
export function draftResult(row: AiDraft, dialOff: boolean): Result {
  if (!row.body) return 'failed';
  if (row.awayAt) return 'put-away';
  if (row.sentAt) return 'sent';
  if (row.usedAt) return 'in-reply';
  return dialOff ? 'not-offered' : 'waiting';
}

/** What the rows say about their conversations: the mail itself, who it is with, and whose turn it is. */
interface Facts {
  of: (row: {
    threadId: string;
    at: Date;
  }) => Pick<Item, 'conversationId' | 'name' | 'holder' | 'at'>;
  /** The person's name from `contacts`, for the words the AI wrote with `{name}` in them. */
  nameOf: (threadId: string) => string | null;
}

async function factsOf(
  ctx: Ctx,
  accountId: string,
  rows: readonly { threadId: string }[],
): Promise<Facts> {
  const ids = [...new Set(rows.map((row) => row.threadId))];
  const threads = new Map(
    (await ctx.em.find(ThreadEntity, { accountId, id: { $in: ids } })).map((t) => [t.id, t]),
  );
  const holders = new Map(
    (await ctx.em.find(HolderEntity, { threadId: { $in: ids } })).map((h) => [
      h.threadId,
      h.memberId,
    ]),
  );
  const names = await namesOf(ctx, [...threads.values()]);
  const nameOf = (threadId: string) => {
    const personId = threads.get(threadId)?.personId;
    return (personId && names.get(personId)) || null;
  };
  return {
    nameOf,
    of: (row) => ({
      conversationId: threads.get(row.threadId)?.id ?? null,
      // Their name, or their address when `contacts` has none; empty when the mail is gone.
      name: nameOf(row.threadId) ?? threads.get(row.threadId)?.peer ?? '',
      holder: holders.get(row.threadId) ?? null,
      at: row.at.toISOString(),
    }),
  };
}

const sortRow = (row: AiDecision, facts: Facts): Item => ({
  ...facts.of(row),
  id: row.id,
  purpose: 'decide',
  kind: row.chosen,
  flag: flagOf(row),
  followUp: false,
  used: said(row.why, facts.nameOf(row.threadId), null),
  result: sortResult(row),
  sentBy: null,
  costMicros: row.costMicros,
});

const draftRow = (row: AiDraft, facts: Facts, dialOff: boolean): Item => ({
  ...facts.of(row),
  id: row.id,
  purpose: 'write',
  kind: null,
  flag: null,
  followUp: row.followUp,
  used: row.why,
  result: draftResult(row, dialOff),
  sentBy: row.sentBy ?? null,
  costMicros: row.costMicros,
});

/** A draft that was due and never came, dated with its sort: it cost nothing, and its thread says it failed. */
const missingRow = (row: AiDecision, facts: Facts): Item => ({
  ...facts.of(row),
  id: `${row.id}:write`,
  purpose: 'write',
  kind: null,
  flag: null,
  followUp: false,
  used: '',
  result: 'failed',
  sentBy: null,
  costMicros: 0,
});

/** The newest comes first; at the same moment a mail's draft ("write") stands above its sort ("decide"). */
const newestFirst = (a: Item, b: Item): number =>
  b.at.localeCompare(a.at) || b.purpose.localeCompare(a.purpose);

/** Every row there is: sorts, drafts that cost something, and drafts that never came. */
async function totalOf(ctx: Ctx, accountId: string): Promise<number> {
  const cutoff = new Date(Date.now() - DRAFTING_MS).toISOString();
  const [row] = await ctx.em.execute<[Record<string, unknown>]>(
    `select
       (select count(*) from conversations_ai_decision where account_id = ?)
         + (select count(*) from conversations_ai_draft where account_id = ? and cost_micros > 0)
         + (select count(*) from conversations_ai_decision d
             where d.account_id = ? and d.needs_reply and d.at < ?::timestamptz
               and not exists (select 1 from conversations_ai_draft w where w.item_id = d.item_id)) as total`,
    [accountId, accountId, accountId, cutoff],
  );
  return Number(row.total);
}

/**
 * What the AI did (C-032), newest first: the rows are C-022's own (`conversations_ai_decision` and
 * `conversations_ai_draft`), so what a row says is what `get_ai` says of its thread, on and off. A
 * draft that was due and never came is a row too. The cost of a row is what C-022 kept, which `reach`
 * carries to the balance a whole cent at a time.
 */
export async function recordOf(
  ctx: Ctx,
  caller: Caller,
  query: { limit: number; weekFrom: string },
): Promise<Shape> {
  const { accountId } = caller;
  const { limit } = query;
  // Any of the newest `limit` rows is among the newest `limit` of its own table (a draft that never
  // came is dated with its sort), so that is all either table is asked for.
  const decisions = await ctx.em.find(
    AiDecisionEntity,
    { accountId },
    { orderBy: { at: 'desc' }, limit },
  );
  const drafts = await ctx.em.find(
    AiDraftEntity,
    { accountId, costMicros: { $gt: 0 } },
    { orderBy: { at: 'desc' }, limit },
  );
  const written = await ctx.em.find(AiDraftEntity, {
    accountId,
    itemId: { $in: decisions.map((d) => d.itemId) },
  });
  const answered = new Set(written.map((draft) => draft.itemId));
  const facts = await factsOf(ctx, accountId, [...decisions, ...drafts]);
  const waited = Date.now() - DRAFTING_MS;
  // Which drafts are held back (C-075): the dial of the mail the thread was last sorted as is Off.
  const dials = await dialsOf(ctx);
  const sorted = await ctx.em.find(
    AiDecisionEntity,
    { accountId, threadId: { $in: drafts.map((draft) => draft.threadId) } },
    { orderBy: { at: 'desc', id: 'desc' } },
  );
  const dialOff = (draft: AiDraft) => {
    const last = sorted.find((row) => row.threadId === draft.threadId);
    return dials.of(last ? dialOf(last) : 'support') === 'off';
  };
  const items = [
    ...decisions.map((row) => sortRow(row, facts)),
    ...decisions
      .filter(
        (row) =>
          row.needsReply &&
          !answered.has(row.itemId) &&
          row.at.getTime() <= waited &&
          // On Off no draft was due, so none went missing.
          dials.of(dialOf(row)) !== 'off',
      )
      .map((row) => missingRow(row, facts)),
    ...drafts.map((row) => draftRow(row, facts, dialOff(row))),
  ]
    .sort(newestFirst)
    .slice(0, limit);
  const switched = await switchOf(ctx);
  const { handled, ...week } = await weekOf(ctx, accountId, query.weekFrom);
  return {
    ...(!switched.on && switched.at
      ? { off: { by: switched.by, at: switched.at.toISOString() } }
      : {}),
    week,
    handled,
    earlier: Math.max(0, (await totalOf(ctx, accountId)) - items.length),
    items,
  };
}

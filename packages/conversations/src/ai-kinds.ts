import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { AiDecisionEntity, AiDraftEntity } from './ai-entity.ts';
import type { listKinds } from './ai-record-contract.ts';
import { type DialKind, dialOf, SURE_PERCENT } from './ai-vocabulary.ts';
import { ThreadEntity } from './entity.ts';
import { namesOf } from './previews.ts';

type Shape = z.infer<typeof listKinds.response>;

/** Who a kind's mails were from at most. */
const PEOPLE = 3;

/**
 * What fell into each kind this week (C-075), from the rows the record lists. A sort counts under its
 * dial (a flag's when it has one) once it was sure; a draft's cost goes to the dial of the mail its thread
 * was last sorted as, as the record's held-back drafts are. People are named as the record names them.
 */
export async function kindsOf(ctx: Ctx, accountId: string, weekFrom: string): Promise<Shape> {
  const from = new Date(weekFrom);
  const sorts = await ctx.em.find(
    AiDecisionEntity,
    { accountId, at: { $gte: from } },
    { orderBy: { at: 'desc', id: 'desc' } },
  );
  const drafts = await ctx.em.find(AiDraftEntity, { accountId, at: { $gte: from } });
  // A draft belongs to the dial its thread was last sorted as: the newest sort, this week or before.
  const sortedBefore = await ctx.em.find(
    AiDecisionEntity,
    { accountId, threadId: { $in: drafts.map((draft) => draft.threadId) } },
    { orderBy: { at: 'desc', id: 'desc' } },
  );
  const dialOfThread = (threadId: string): DialKind => {
    const last = sortedBefore.find((row) => row.threadId === threadId);
    return last ? dialOf(last) : 'support';
  };
  const sure = sorts.filter((row) => row.confidence >= SURE_PERCENT);
  const threads = await ctx.em.find(ThreadEntity, {
    accountId,
    id: { $in: sure.map((row) => row.threadId) },
  });
  const names = await namesOf(ctx, threads);
  // Who a mail was from: their name, or their address when `contacts` has none.
  const fromWho = new Map(
    threads.map((thread) => [thread.id, names.get(thread.personId ?? '') || thread.peer]),
  );
  const items = new Map<DialKind, Shape['items'][number]>();
  const kind = (id: DialKind) => {
    const found = items.get(id) ?? { kind: id, count: 0, costMicros: 0, people: [] };
    items.set(id, found);
    return found;
  };
  for (const row of drafts) kind(dialOfThread(row.threadId)).costMicros += row.costMicros;
  for (const row of sure) {
    const entry = kind(dialOf(row));
    entry.count += 1;
    entry.costMicros += row.costMicros;
    // Every sure sort has its thread here, so there is always someone to name.
    const who = fromWho.get(row.threadId) as string;
    if (!entry.people.includes(who) && entry.people.length < PEOPLE) entry.people.push(who);
  }
  return {
    items: [...items.values()].filter((entry) => entry.count > 0),
    remembered: await ctx.em.count(AiDraftEntity, { accountId, rememberedAt: { $gte: from } }),
  };
}

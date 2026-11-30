import { zId } from '@buffcore/contracts';
import type { Ctx } from '@buffcore/server';
import { brainOf } from './ai-brain.ts';
import { SORTS_ASKED_MAX } from './ai-contract.ts';
import { AiDecisionEntity, AiSuggestionEntity } from './ai-entity.ts';
import { sureOf } from './ai-vocabulary.ts';
import { HolderEntity } from './entity.ts';
import type { Caller } from './roles.ts';

/**
 * What the AI sorted each of these conversations as (C-022), for the rows of a list: its newest sort, how
 * sure, whether it filed it, and whether it thinks the mail is the caller's. Only the caller's own
 * workspace's conversations are answered, and none while the AI is off.
 */
export async function sortsOf(ctx: Ctx, caller: Caller, asked: string) {
  const ids = [...new Set(asked.split(',').map((id) => id.trim()))]
    .filter((id) => zId.safeParse(id).success)
    .slice(0, SORTS_ASKED_MAX);
  if (!ids.length || !(await brainOf(ctx)).on) return { items: [] };
  const where = { accountId: caller.accountId, threadId: { $in: ids } };
  const decisions = await ctx.em.find(AiDecisionEntity, where, { orderBy: { at: 'desc' } });
  const held = new Set(
    (await ctx.em.find(HolderEntity, { threadId: { $in: ids } })).map((h) => h.threadId),
  );
  const mine = new Set(
    (
      await ctx.em.find(AiSuggestionEntity, { ...where, answer: 'open', memberId: caller.userId })
    ).map((s) => s.threadId),
  );
  const newest = new Map<string, (typeof decisions)[number]>();
  for (const row of decisions) if (!newest.has(row.threadId)) newest.set(row.threadId, row);
  return {
    items: [...newest.values()].map((row) => ({
      id: row.threadId,
      kind: row.chosen,
      sure: sureOf(row.confidence),
      filed: row.filed,
      forYou: mine.has(row.threadId) && !held.has(row.threadId),
    })),
  };
}

import { uuidv7 } from '@buffcore/db';
import type { Ctx } from '@buffcore/server';
import { WeeklyLimitEntity } from './entity.ts';
import { DEFAULT_LIMIT } from './vocabulary.ts';

/** Existing callers can ask for a stricter limit. Before a workspace saves one, their choice stands. */
export async function weeklyLimitOf(ctx: Ctx, accountId: string, requested?: number) {
  const saved = (await ctx.em.findOne(WeeklyLimitEntity, { accountId }))?.weeklyLimit;
  if (saved === undefined) return requested ?? DEFAULT_LIMIT;
  return requested === undefined ? saved : Math.min(saved, requested);
}

export async function writeWeeklyLimit(ctx: Ctx, accountId: string, limit: number) {
  await ctx.em.upsert(
    WeeklyLimitEntity,
    { id: uuidv7(), accountId, weeklyLimit: limit, updatedAt: new Date() },
    { onConflictFields: ['accountId'], onConflictMergeFields: ['weeklyLimit', 'updatedAt'] },
  );
}

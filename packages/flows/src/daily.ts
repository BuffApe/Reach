import type { Ctx } from '@buffcore/server';
import { SENT } from './cost.ts';
import { GateDecisionEntity } from './entity.ts';
import { pauseOf } from './pause.ts';
import { type Step, step } from './steps.ts';
import { CLEAN_EMAILS, DAY_MS, NEW_DAILY_LIMIT } from './vocabulary.ts';

/** What a new workspace may still send: how many, how many went in the last 24 hours, and when room opens. */
export interface Room {
  room: number;
  count: number;
  /** When the next email leaves the last 24 hours, so a held send is asked again then. */
  until: Date;
}

/**
 * A new workspace's daily limit (C-096). A workspace is new until it has sent `CLEAN_EMAILS` emails since its
 * pause on bounces was last resumed (or ever, if it never was paused): its sends are `flows.gate_settle`'s rows.
 * While it is new, no more than `NEW_DAILY_LIMIT` emails go in any 24 hours; every email counts, but only
 * marketing waits (the gate asks about nothing else). Answers null once it is no longer new.
 *
 * What went to the `people` being checked under this message's `ref` is not counted against them again.
 */
export async function roomToday(
  ctx: Ctx,
  accountId: string,
  people: readonly string[],
  ref: string,
  at: Date,
): Promise<Room | null> {
  const resumed = (await pauseOf(ctx, accountId))?.resumedAt ?? null;
  const sent = { accountId, checkName: 'cost' as const, reason: { $in: [...SENT] } };
  const clean = await ctx.em.count(GateDecisionEntity, {
    ...sent,
    ...(resumed ? { at: { $gt: resumed } } : {}),
  });
  if (clean >= CLEAN_EMAILS) return null;
  const rows = await ctx.em.find(
    GateDecisionEntity,
    { ...sent, at: { $gt: new Date(at.getTime() - DAY_MS) } },
    { orderBy: { at: 'asc' } },
  );
  const counted = rows.filter(
    (row) =>
      row.detail.channel === 'email' && !(row.messageRef === ref && people.includes(row.contactId)),
  );
  // Room opens when enough of the oldest leave the 24 hours to get back under the limit.
  const opens =
    counted[Math.min(Math.max(counted.length - NEW_DAILY_LIMIT, 0), counted.length - 1)];
  return {
    room: Math.max(0, NEW_DAILY_LIMIT - counted.length),
    count: counted.length,
    until: new Date((opens?.at ?? at).getTime() + DAY_MS),
  };
}

/** An email over the limit waits until there is room, and says how many went out and what the limit is. */
export const dailyStep = ({ count, until }: Room): Step => ({
  ...step('daily', 'hold', 'dailyAtLimit', {
    count: String(count),
    limit: String(NEW_DAILY_LIMIT),
  }),
  until,
});

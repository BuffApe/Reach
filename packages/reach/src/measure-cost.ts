import type { Ctx } from '@buffcore/server';
import type { What } from './balance-words.ts';
import { announce, costOf, MEASURES } from './measure-events.ts';

/**
 * Say what a draw or a reversal cost, in the write that made it (C-041): what the workspace was
 * charged, what it cost us (the 20% taken back off, C-122), the month (UTC, as 202611) and what it
 * was for. A reversal says it with a minus sign, so a month's real cost is the sum of what was said
 * for it. A business's real cost per month is read from these, never kept in a table of its own.
 */
export function recordCost(
  ctx: Ctx,
  accountId: string,
  row: { what: What; amountCents: number; createdAt: Date },
) {
  const chargedCents = -row.amountCents;
  const month = row.createdAt.getUTCFullYear() * 100 + row.createdAt.getUTCMonth() + 1;
  return announce(
    ctx,
    accountId,
    MEASURES.cost,
    { month, what: row.what, chargedCents, costCents: costOf(chargedCents) },
    { at: row.createdAt },
  );
}

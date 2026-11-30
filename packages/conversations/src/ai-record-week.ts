import type { Ctx } from '@buffcore/server';

/** A cent is this many millionths of a dollar. */
const CENT = 10_000;

/** What this week came to, and what a cent each time the running total reached one drew. */
export interface Week {
  sorted: number;
  drafts: number;
  sent: number;
  costMicros: number;
  drawnCents: number;
}

/**
 * This week's counts and cost from the rows the list shows (C-032), and the whole cents that left the
 * balance this week: `reach` draws one each time the running total of every cost reaches a cent
 * (C-022), so the cents drawn are those the total gained between the start of the week and now.
 */
export async function weekOf(
  ctx: Ctx,
  accountId: string,
  since: string,
): Promise<Week & { handled: number }> {
  const ask = [accountId, since];
  const [row] = await ctx.em.execute<[Record<string, unknown>]>(
    `select
       (select count(*) from conversations_ai_decision where account_id = ? and at >= ?::timestamptz) as sorted,
       (select count(*) from conversations_ai_draft where account_id = ? and at >= ?::timestamptz and body <> '') as drafts,
       (select count(*) from conversations_ai_draft where account_id = ? and at >= ?::timestamptz and sent_at is not null) as sent,
       (select count(*) from (
          select thread_id from conversations_ai_decision where account_id = ? and at >= ?::timestamptz
          union
          select thread_id from conversations_ai_draft where account_id = ? and at >= ?::timestamptz
            and sent_at is not null
        ) as threads) as handled,
       (select coalesce(sum(cost_micros), 0) from conversations_ai_decision where account_id = ? and at >= ?::timestamptz)
         + (select coalesce(sum(cost_micros), 0) from conversations_ai_draft where account_id = ? and at >= ?::timestamptz) as week,
       (select coalesce(sum(cost_micros), 0) from conversations_ai_decision where account_id = ? and at < ?::timestamptz)
         + (select coalesce(sum(cost_micros), 0) from conversations_ai_draft where account_id = ? and at < ?::timestamptz) as before`,
    [...ask, ...ask, ...ask, ...ask, ...ask, ...ask, ...ask, ...ask, ...ask],
  );
  // The driver gives a count, and a sum of integers, as text; a sum over no rows is 0 by the query.
  const week = Number(row.week);
  const before = Number(row.before);
  return {
    sorted: Number(row.sorted),
    drafts: Number(row.drafts),
    sent: Number(row.sent),
    handled: Number(row.handled),
    costMicros: week,
    drawnCents: Math.floor((before + week) / CENT) - Math.floor(before / CENT),
  };
}

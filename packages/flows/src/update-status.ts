import type { Ctx } from '@buffcore/server';
import type { UpdateRow } from './update-entity.ts';
import type { DeliveryStatus, UpdateStatus } from './update-vocabulary.ts';

/** How many of an update's copies are in each place. */
export type Progress = Record<DeliveryStatus, number>;

const none = (): Progress => ({
  scheduled: 0,
  retrying: 0,
  sent: 0,
  skipped: 0,
  failed: 0,
  undone: 0,
});

/** The copies of an update, counted by where they stand. */
export async function progressOf(ctx: Ctx, update: Pick<UpdateRow, 'id' | 'accountId'>) {
  const rows = await ctx.em.execute<{ status: DeliveryStatus; n: number }[]>(
    `select status, count(*)::int as n from flows_update_delivery where update_id = ? and account_id = ? group by status`,
    [update.id, update.accountId],
  );
  const counts = none();
  // The table only holds these statuses (a check says so), so each row is one of the counts.
  for (const row of rows) counts[row.status] = row.n;
  return counts;
}

/**
 * Where an update stands now. Draft, undone, held and sent are kept; scheduled is kept too, but while it goes out
 * it is told from its copies, never written: trying again while any copy waits on a provider that is down,
 * sending once some have gone and some have not, else scheduled.
 */
export function statusOf(update: Pick<UpdateRow, 'status'>, progress: Progress): UpdateStatus {
  if (update.status !== 'scheduled') return update.status;
  if (progress.retrying > 0) return 'retrying';
  const done = progress.sent + progress.skipped + progress.failed;
  return done > 0 && progress.scheduled > 0 ? 'sending' : 'scheduled';
}

/** What it took from her balance once it was settled, in cents; none while nothing was. */
export async function chargedOf(
  ctx: Ctx,
  update: Pick<UpdateRow, 'accountId' | 'holdRef'>,
): Promise<number> {
  // An aggregate always answers one row.
  const [row] = await ctx.em.execute<{ cents: number }[]>(
    `select coalesce(sum((detail->>'taken')::int), 0)::int as cents from flows_gate_decision
     where account_id = ? and message_ref = ? and reason = 'costTaken'`,
    [update.accountId, update.holdRef],
  );
  return (row as { cents: number }).cents;
}

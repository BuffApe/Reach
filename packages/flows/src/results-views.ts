import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { atMostCents, PRICE } from './cost.ts';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { pauseOf, ruleOf, stoppedCount, waitingFlows } from './pause.ts';
import type { pausedView } from './results-contract.ts';
import { resultsOf } from './results-read.ts';
import { supportOf } from './support.ts';
import { UpdateEntity, type UpdateRow } from './update-entity.ts';
import { chargedOf } from './update-status.ts';
import { GAVE_UP_DAYS, RESULTS_DAYS, RESULTS_WATCHED } from './update-vocabulary.ts';

type Paused = z.infer<typeof pausedView>;

const DAY = 24 * 60 * 60 * 1000;

/** Why sending is paused, with the numbers, the threshold, who it stopped and what waits; nothing when it is not. */
export async function pausedViewOf(ctx: Ctx, accountId: string): Promise<Paused | null> {
  const kept = await pauseOf(ctx, accountId);
  if (!kept?.pausedAt) return null;
  // Reach's team holds it (C-130): who and why are Reach's own, so the workspace is told where to write, not why.
  if (kept.heldBy === 'reach') {
    return {
      by: 'reach',
      since: kept.pausedAt.toISOString(),
      flows: await waitingFlows(ctx, accountId),
      support: await supportOf(ctx),
    };
  }
  if (!kept.pausedBy || !kept.reason) return null;
  return {
    by: 'rule',
    since: kept.pausedAt.toISOString(),
    updateId: kept.pausedBy,
    sent: kept.reason.sent,
    bounced: kept.reason.bounced,
    complained: kept.reason.complained,
    rule: ruleOf(kept),
    stopped: await stoppedCount(ctx, accountId),
    flows: await waitingFlows(ctx, accountId),
    waiting: await waitingSends(ctx, accountId),
  };
}

interface WaitingRow {
  subject: string;
  people: number;
}

/**
 * What Resume lets go first (SEND-02): the copies of approved updates that have not gone, less the addresses Reach
 * has stopped (they are skipped when their turn comes), soonest first. The most they take is what they hold.
 */
async function waitingSends(
  ctx: Ctx,
  accountId: string,
): Promise<Extract<Paused, { by: 'rule' }>['waiting']> {
  const rows = await ctx.em.execute<WaitingRow[]>(
    `select u.subject, count(*)::int as people
       from flows_update_delivery d
       join flows_update u on u.id = d.update_id and u.account_id = d.account_id
      where d.account_id = ? and u.status = 'scheduled' and d.status in ('scheduled', 'retrying')
        and not exists (
          select 1 from flows_update_delivery s
           where s.account_id = d.account_id and s.contact_id = d.contact_id
             and s.outcome in ('bounced', 'complained'))
      group by u.id, u.subject
      order by min(d.scheduled_at) asc, u.id asc`,
    [accountId],
  );
  const first = rows[0];
  if (!first) return null;
  const people = rows.reduce((sum, row) => sum + Number(row.people), 0);
  return {
    subject: first.subject,
    updates: rows.length,
    people,
    atMostCents: atMostCents(people, PRICE.email as number),
  };
}

/** When the first copy of an update went, and what it took from her balance, once settled. */
export async function sentFacts(
  ctx: Ctx,
  update: Pick<UpdateRow, 'id' | 'accountId' | 'holdRef' | 'status'>,
) {
  const sent = await ctx.em.find(
    UpdateDeliveryEntity,
    { accountId: update.accountId, updateId: update.id, status: 'sent' },
    { orderBy: { scheduledAt: 'asc' }, limit: 1 },
  );
  return {
    sentAt: sent[0]?.scheduledAt.toISOString() ?? null,
    spentCents: update.holdRef && update.status === 'sent' ? await chargedOf(ctx, update) : 0,
  };
}

/**
 * What Home says about sending. The recent updates' numbers are read again first (when a few minutes old), so the
 * pause rule has looked at them; then the pause, or an update that could not go out because the provider stayed down
 * for a day, or nothing.
 */
export async function tileOf(ctx: Ctx, accountId: string, now = new Date()) {
  const recent = await ctx.em.find(
    UpdateEntity,
    {
      accountId,
      investor: null,
      status: { $in: ['scheduled', 'sent'] },
      createdAt: { $gte: new Date(now.getTime() - RESULTS_DAYS * DAY) },
    },
    { orderBy: { createdAt: 'desc', id: 'desc' }, limit: RESULTS_WATCHED },
  );
  for (const update of recent) await resultsOf(ctx, update, now);
  const paused = await pauseOf(ctx, accountId);
  if (paused?.pausedAt && paused.heldBy === 'reach') return { kind: 'paused-by-reach' as const };
  if (paused?.pausedAt && paused.pausedBy) {
    return { kind: 'paused' as const, updateId: paused.pausedBy };
  }
  const [one] = await ctx.em.execute<{ updateId: string }[]>(
    `select d.update_id as "updateId"
       from flows_update_delivery d
       join flows_update u on u.id = d.update_id and u.account_id = d.account_id
      where d.account_id = ? and u.investor is null and d.status = 'failed'
        and d.first_failed_at >= ?
      order by d.first_failed_at desc limit 1`,
    [accountId, new Date(now.getTime() - GAVE_UP_DAYS * DAY)],
  );
  return one ? { kind: 'gaveUp' as const, updateId: one.updateId } : null;
}

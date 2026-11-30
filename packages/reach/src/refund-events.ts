import { type Ctx, flushOrConflict } from '@buffcore/server';
import { RefundEntity } from './entity.ts';
import { alone, put } from './ledger.ts';
import { creditOf, LINE, take } from './refund.ts';

/** One of Stripe's `payments.line_refunded` events, as Reach reads it: signed net cents of a line. */
export interface LineRefunded {
  /** The event's own id, so the same event told twice is one refund. */
  eventId: string;
  lineId: string;
  amount: number;
  currency: string;
}

/**
 * A refund made anywhere arrives as Stripe's event. Reach's own press, when it matches, is settled
 * (once: if the press already wrote its entry, nothing is written twice). One made in Stripe's
 * Dashboard takes the balance down by what went back and stops at $0.00, as one entry of what the
 * balance held. A negative amount is a refund that failed after it went: what it took comes back as a
 * credit, and the top-up can be refunded again.
 */
export async function settleLineRefund(
  ctx: Ctx,
  line: LineRefunded,
): Promise<'settled' | 'outside' | 'failed' | 'ignored'> {
  const credit =
    line.currency === 'usd' && line.amount !== 0 ? await creditOf(ctx, line.lineId) : null;
  if (!credit) return 'ignored';
  const topup = credit.reference.startsWith(LINE)
    ? credit.reference.slice(LINE.length)
    : credit.reference;
  return alone(ctx, credit.accountId, async (own) =>
    line.amount > 0
      ? applyRefund(own, credit.accountId, topup, line)
      : applyFailure(own, credit.accountId, topup, -line.amount),
  );
}

async function applyRefund(ctx: Ctx, accountId: string, topup: string, line: LineRefunded) {
  const rows = await ctx.em.find(
    RefundEntity,
    { accountId, topup, source: 'reach', confirmed: false, state: { $in: ['waiting', 'went'] } },
    { orderBy: { createdAt: 'asc', id: 'asc' } },
  );
  // Reach's own press for this much: settle it, never a second entry.
  const own = rows.find((row) => row.cents === line.amount);
  if (own) {
    if (own.state === 'waiting') await take(ctx, own, `refund:${own.pressKey}`, own.cents);
    own.confirmed = true;
    await flushOrConflict(ctx.em);
    return 'settled' as const;
  }
  const key = `event:${line.eventId}`;
  if (await ctx.em.findOne(RefundEntity, { accountId, topup, pressKey: key }))
    return 'outside' as const;
  const row = ctx.em.create(RefundEntity, {
    accountId,
    topup,
    pressKey: key,
    cents: line.amount,
    source: 'stripe',
    state: 'waiting',
    byName: null,
    confirmed: true,
  });
  await take(ctx, row, `refund:${key}`, line.amount);
  return 'outside' as const;
}

async function applyFailure(ctx: Ctx, accountId: string, topup: string, cents: number) {
  const rows = await ctx.em.find(
    RefundEntity,
    { accountId, topup, state: 'went', cents },
    { orderBy: { settledAt: 'desc', id: 'desc' } },
  );
  const row = rows[0];
  if (!row) return 'ignored' as const;
  row.state = 'failed';
  row.failedAt = new Date();
  if (row.takenCents > 0) {
    // The money it took is back in the balance, as a credit of its own.
    await put(ctx, accountId, {
      kind: 'credit',
      what: 'topup',
      amountCents: row.takenCents,
      reference: `refund-failed:${row.id}`,
    });
  }
  await flushOrConflict(ctx.em);
  return 'failed' as const;
}

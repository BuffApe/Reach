import type { InferEntity } from '@buffcore/db';
import { useAction as askPackage, type Ctx } from '@buffcore/server';
import { z } from 'zod';
import { BalanceEntryEntity, RefundEntity } from './entity.ts';
import { costOf } from './measure-events.ts';
import type { listTopups, topupRow } from './money-contract.ts';
import { LINE } from './refund.ts';
import { balancesOf, describeWorkspaces } from './workspaces.ts';
import { OPERATIONS_ZONE, periodRange } from './zone.ts';

type Row = z.infer<typeof topupRow>;
type Refund = InferEntity<typeof RefundEntity>;

/** What `topup` says of the payments that failed (`topup.list_failed_checkouts`): an id, whose and when. */
const failedAnswer = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      accountId: z.string(),
      amountCents: z.number().int(),
      createdAt: z.string(),
    }),
  ),
});

/** Stripe's standard US fee on a card payment, 2.9% and 30¢, which it keeps when a payment is refunded. */
export const feeOf = (cents: number) => Math.round(cents * 0.029) + 30;

const sum = (rows: readonly { cents: number }[]) =>
  rows.reduce((total, row) => total + row.cents, 0);
const newest = <T>(rows: readonly T[], at: (row: T) => Date | null | undefined) =>
  [...rows].sort((a, b) => (at(b)?.getTime() ?? 0) - (at(a)?.getTime() ?? 0))[0];

/** What the refunds of one top-up say on its row: what went back, by whom, what waits, what failed. */
function refundsOn(mine: readonly Refund[], heldInAccount: number) {
  const went = mine.filter((row) => row.state === 'went');
  const last = newest(went, (row) => row.settledAt);
  const waiting = newest(
    mine.filter((row) => row.state === 'waiting'),
    (row) => row.createdAt,
  );
  const failed = newest(
    mine.filter((row) => row.state === 'failed'),
    (row) => row.failedAt,
  );
  // What went back from outside Reach beyond what the balance held: the rest, which Reach paid.
  const beyond = went.reduce((total, row) => total + row.cents - row.takenCents, 0);
  return {
    refundedCents: sum(went),
    ...(last?.settledAt
      ? { refundedAt: last.settledAt.toISOString(), refundedBy: last.byName }
      : {}),
    ...(beyond > 0 ? { beyondCents: beyond } : {}),
    ...(waiting
      ? {
          waiting: {
            key: waiting.pressKey,
            cents: waiting.cents,
            at: waiting.createdAt.toISOString(),
            by: waiting.byName ?? '',
          },
        }
      : {}),
    ...(failed?.failedAt
      ? {
          refundFailed: {
            cents: failed.cents,
            at: failed.failedAt.toISOString(),
            by: failed.byName ?? '',
          },
        }
      : {}),
    // Its own press doesn't hold against itself: only what the workspace's others hold.
    heldCents: heldInAccount - (waiting?.cents ?? 0),
  };
}

/** The payments that failed, from `topup` (none when it isn't there). */
async function failedPayments(ctx: Ctx) {
  const answered = await askPackage(ctx, 'topup.list_failed_checkouts');
  return 'done' in answered ? failedAnswer.parse(answered.done).items : [];
}

/** What workspaces were charged in the period: every draw, less what was taken back. */
async function chargedIn(ctx: Ctx, range: { from: string; to: string }, accountId?: string) {
  const [row] = await ctx.em.execute<{ total: number }[]>(
    `select coalesce(-sum(amount_cents), 0)::int as total from reach_balance_entry
      where kind in ('draw', 'reversal') and created_at >= ? and created_at < ? ${accountId ? 'and account_id = ?' : ''}`,
    [range.from, range.to, ...(accountId ? [accountId] : [])],
  );
  return Number(row?.total ?? 0);
}

/**
 * The staff's money: every top-up across workspaces (or one workspace's own, from the first), newest
 * first, each with what went back and what waits on Stripe, and a period's three totals, its days
 * counted in the one named zone. A paid top-up is a payments line, kept in the ledger as its credit;
 * a failed one is `topup`'s; Stripe's receipt and decline code aren't kept anywhere Reach can read.
 */
export async function pageOfTopups(ctx: Ctx, query: z.infer<typeof listTopups.query>) {
  const now = new Date();
  const range = periodRange(query.period, now);
  const { accountId } = query;
  const inRange = (at: Date) => at.toISOString() >= range.from && at.toISOString() < range.to;
  const credits = (
    await ctx.em.find(
      BalanceEntryEntity,
      { kind: 'credit', what: 'topup', ...(accountId ? { accountId } : {}) },
      { orderBy: { createdAt: 'desc', id: 'desc' } },
    )
  ).filter((entry) => !entry.reference.startsWith('refund-failed:'));
  const failed = (await failedPayments(ctx)).filter(
    (item) => !accountId || item.accountId === accountId,
  );
  const accounts = [...new Set([...credits, ...failed].map((item) => item.accountId))];
  const [refunds, balances, described, charged] = await Promise.all([
    ctx.em.find(RefundEntity, accountId ? { accountId } : {}),
    balancesOf(ctx),
    describeWorkspaces(ctx, accounts),
    chargedIn(ctx, range, accountId),
  ]);
  const who = new Map(described.map((workspace) => [workspace.id, workspace]));
  const held = (account: string) =>
    sum(refunds.filter((refund) => refund.accountId === account && refund.state === 'waiting'));
  const base = (account: string) => ({
    workspaceId: account,
    workspace: who.get(account)?.name ?? '',
    owner: who.get(account)?.owner.name ?? '',
    balanceCents: balances.get(account) ?? 0,
  });
  const paid: Row[] = credits.map((credit) => {
    const id = credit.reference.startsWith(LINE)
      ? credit.reference.slice(LINE.length)
      : credit.reference;
    const mine = refunds.filter(
      (refund) => refund.accountId === credit.accountId && refund.topup === id,
    );
    return {
      id,
      ...base(credit.accountId),
      amountCents: credit.amountCents,
      status: 'paid' as const,
      at: credit.createdAt.toISOString(),
      feeCents: feeOf(credit.amountCents),
      ...refundsOn(mine, held(credit.accountId)),
    };
  });
  const declined: Row[] = failed.map((item) => ({
    id: item.id,
    ...base(item.accountId),
    amountCents: item.amountCents,
    status: 'failed' as const,
    at: new Date(item.createdAt).toISOString(),
    feeCents: 0,
    refundedCents: 0,
    heldCents: 0,
  }));
  const rows = [...paid, ...declined].sort(
    (a, b) => b.at.localeCompare(a.at) || (a.id < b.id ? 1 : -1),
  );
  const inPeriod = credits.filter((credit) => inRange(credit.createdAt));
  const costCents = Math.round(costOf(charged));
  return {
    timeZone: OPERATIONS_ZONE,
    range,
    readAt: now.toISOString(),
    totals: {
      paid: inPeriod.length,
      paidCents: inPeriod.reduce((total, credit) => total + credit.amountCents, 0),
      refundedCents: sum(
        refunds.filter(
          (refund) => refund.state === 'went' && refund.settledAt && inRange(refund.settledAt),
        ),
      ),
      chargedCents: charged,
      costCents,
      markupCents: charged - costCents,
    },
    items: accountId ? rows : rows.filter((row) => row.at >= range.from && row.at < range.to),
  };
}

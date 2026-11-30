import type { InferEntity } from '@buffcore/db';
import { findPeople } from '@buffcore/modules/identity';
import {
  AppError,
  useAction as askPackage,
  type Ctx,
  flushOrConflict,
  forbidden,
  notFound,
} from '@buffcore/server';
import { z } from 'zod';
import { BalanceEntryEntity, RefundEntity } from './entity.ts';
import { alone, balanceOf, put } from './ledger.ts';

/**
 * Money given back (C-129). A top-up is a payments line, kept in the ledger as its credit
 * (`line:<lineId>`); a refund is one entry that takes its amount from the balance, never below zero.
 * Each press is a row of its own, keyed by the press, so a retry can't give it twice; while Stripe
 * hasn't answered, the press holds its amount, so no two refunds together can take the balance
 * below zero. Everything that reads the balance and writes against it runs under the workspace's
 * lock (`alone`), the way a hold on a send does.
 */

/** What a payments line's credit is kept by in the ledger: `line:<lineId>`. */
export const LINE = 'line:';

/** What Stripe, through `payments.refund_line`, says of one press. Anything else is "didn't answer". */
const answered = z.discriminatedUnion('status', [
  z.object({ status: z.literal('refunded') }),
  z.object({ status: z.literal('refused'), why: z.enum(['already_refunded', 'disputed']) }),
]);

/** How Stripe took one press: it went, it refused (and why), or it didn't answer. */
export type Stripe = 'went' | 'already-refunded' | 'disputed' | 'unavailable';

/** Ask Stripe, through BuffCore's payments, to refund a line: one idempotency key for the press. */
async function askStripe(ctx: Ctx, lineId: string, cents: number, key: string): Promise<Stripe> {
  try {
    const answer = await askPackage(ctx, 'payments.refund_line', {
      body: { lineId, amount: cents, idempotencyKey: key },
    });
    const read = 'done' in answer ? answered.safeParse(answer.done) : null;
    if (!read?.success) return 'unavailable';
    if (read.data.status === 'refunded') return 'went';
    return read.data.why === 'disputed' ? 'disputed' : 'already-refunded';
  } catch {
    // It may have gone or not: the press stays, waiting, and only that same press can be retried.
    return 'unavailable';
  }
}

/** A top-up's credit in the ledger, by the id the console knows it by (a payments line, or a checkout). */
export async function creditOf(ctx: Ctx, topupId: string) {
  return ctx.em.findOne(BalanceEntryEntity, {
    kind: 'credit',
    what: 'topup',
    reference: { $in: [`${LINE}${topupId}`, topupId] },
  });
}

const sum = (rows: readonly { cents: number }[]) =>
  rows.reduce((total, row) => total + row.cents, 0);

/**
 * The most a press can give back: what is left of the top-up (paid, less what went back and what
 * waits on it) and no more than the balance less what other presses of the workspace hold. Never
 * below zero. `own` is the press asking again, whose own amount is not counted against itself.
 */
export async function mostBack(
  ctx: Ctx,
  accountId: string,
  topup: string,
  paidCents: number,
  own?: string,
): Promise<number> {
  const rows = (
    await ctx.em.find(RefundEntity, { accountId, state: { $in: ['waiting', 'went'] } })
  ).filter((row) => row.pressKey !== own);
  const left = paidCents - sum(rows.filter((row) => row.topup === topup));
  const held = sum(rows.filter((row) => row.state === 'waiting'));
  return Math.max(0, Math.min(left, (await balanceOf(ctx, accountId)) - held));
}

/** What a refund did, for the console: the money that went, what Stripe said, or what can go. */
export type Refunded =
  | { status: 'refunded'; refundedCents: number; balanceCents: number }
  | { status: 'refused'; why: 'already-refunded' | 'disputed'; balanceCents: number }
  | { status: 'unavailable'; canRetry: boolean; balanceCents: number }
  | { status: 'too-much'; mostCents: number; balanceCents: number };

export interface Press {
  /** The press's own key: a retry sends the same one. */
  key: string;
  cents: number;
  reason: string;
}

/** A new press with no reason: nothing is held and Stripe isn't asked. */
const noReason = () =>
  new AppError({ code: 'bad_request', status: 400, messageKey: 'reach.refund.noReason' });

/** The signed-in staff member's name, kept with the press for the audit. */
async function staffName(ctx: Ctx): Promise<string> {
  if (!ctx.actor) throw forbidden();
  const [person] = await findPeople(ctx.em, [ctx.actor.id]);
  return person?.name ?? '';
}

/**
 * Take the press in: a new one is held if it fits, and a retry is the press already held, giving the
 * amount it had and fitting the same rule. Answers what to ask Stripe, or what to say instead.
 */
type Held =
  | { done: Refunded }
  | { done?: undefined; accountId: string; cents: number; line: string };

async function hold(
  ctx: Ctx,
  topup: string,
  line: string | null,
  press: Press,
  by: string,
): Promise<Held> {
  const credit = await creditOf(ctx, topup);
  if (!credit) throw notFound();
  const { accountId } = credit;
  const mine = await ctx.em.findOne(RefundEntity, { accountId, topup, pressKey: press.key });
  // A refund can't be undone, so a new press says why (CONSOLE-03); a retry is the press held, with its own.
  if (!mine && !press.reason) throw noReason();
  const balanceCents = await balanceOf(ctx, accountId);
  if (mine?.state === 'went') {
    return {
      done: { status: 'refunded', refundedCents: mine.takenCents, balanceCents } as Refunded,
    };
  }
  const most = await mostBack(ctx, accountId, topup, credit.amountCents, press.key);
  const cents = mine?.cents ?? press.cents;
  if (!line) return { done: { status: 'unavailable', canRetry: false, balanceCents } as Refunded };
  if (cents > most) {
    // A retry that no longer fits offers no retry; a new press asks for less.
    return {
      done: (mine
        ? { status: 'unavailable', canRetry: false, balanceCents }
        : { status: 'too-much', mostCents: most, balanceCents }) as Refunded,
    };
  }
  if (!mine) {
    ctx.em.create(RefundEntity, {
      accountId,
      topup,
      pressKey: press.key,
      cents,
      source: 'reach',
      state: 'waiting',
      byName: by,
      reason: press.reason,
    });
    await flushOrConflict(ctx.em);
  }
  return { accountId, cents, line };
}

/** Write what Stripe answered: the money leaves the balance as one entry, or the press is let go. */
async function settle(
  ctx: Ctx,
  accountId: string,
  topup: string,
  press: Press,
  cents: number,
  stripe: Stripe,
): Promise<Refunded> {
  // The press was held a moment ago, so its row is there.
  const row = await ctx.em.findOneOrFail(RefundEntity, { accountId, topup, pressKey: press.key });
  if (stripe === 'unavailable') {
    return { status: 'unavailable', canRetry: true, balanceCents: await balanceOf(ctx, accountId) };
  }
  if (stripe !== 'went') {
    // A refusal changes nothing: the press is let go and holds nothing.
    ctx.em.remove(row);
    await flushOrConflict(ctx.em);
    return { status: 'refused', why: stripe, balanceCents: await balanceOf(ctx, accountId) };
  }
  // Stripe's own event may have settled the press while it was being asked: then it is already one entry.
  if (row.state === 'waiting') await take(ctx, row, `refund:${press.key}`, cents);
  return {
    status: 'refunded',
    refundedCents: row.takenCents,
    balanceCents: await balanceOf(ctx, accountId),
  };
}

/** Take what went back from the balance, once, never more than it holds, and mark the row went. */
export async function take(
  ctx: Ctx,
  row: InferEntity<typeof RefundEntity>,
  reference: string,
  cents: number,
) {
  const taken = Math.min(cents, await balanceOf(ctx, row.accountId));
  if (taken > 0) {
    await put(ctx, row.accountId, {
      kind: 'refund',
      what: 'refund',
      amountCents: -taken,
      reference,
    });
  }
  row.takenCents = taken;
  row.state = 'went';
  row.settledAt = new Date();
  await flushOrConflict(ctx.em);
}

/**
 * Give back part or all of a top-up, once per press. The press is held first (so nothing else can
 * spend what it will take), Stripe is asked outside the lock, and the answer is written under it.
 */
export async function refundTopup(ctx: Ctx, topup: string, press: Press): Promise<Refunded> {
  const credit = await creditOf(ctx, topup);
  if (!credit) throw notFound();
  const by = await staffName(ctx);
  const line = credit.reference.startsWith(LINE) ? credit.reference.slice(LINE.length) : null;
  const held = await alone(ctx, credit.accountId, (own) => hold(own, topup, line, press, by));
  if (held.done) return held.done;
  const stripe = await askStripe(ctx, held.line, held.cents, press.key);
  return alone(ctx, held.accountId, (own) =>
    settle(own, held.accountId, topup, press, held.cents, stripe),
  );
}

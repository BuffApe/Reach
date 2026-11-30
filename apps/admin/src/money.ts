/**
 * Money in the console (C-129): a top-up as the console reads it, and the few rules a refund keeps.
 * Amounts are whole cents in US dollars; times are ISO. Never a card or a key.
 */

/** Why Stripe declined a card, in Reach's words (`admin.reach.money.declined.<why>`). */
export type Declined = 'card-declined' | 'insufficient-funds' | 'expired-card';

/** Why Stripe refused a refund, each with Reach's sentence and next step. */
export type Refused = 'already-refunded' | 'disputed' | 'unavailable';

/** One top-up: a paid or failed payment, who paid, what went back of it, and the balance now. */
export interface TopupRow {
  id: string;
  workspaceId: string;
  workspace: string;
  /** The owner who paid, by name: whose card a refund goes back to. */
  owner: string;
  amountCents: number;
  status: 'paid' | 'failed';
  /** Why a failed one failed. */
  declined?: Declined;
  at: string;
  /** Stripe's fee on the payment, which it keeps when the payment is refunded. */
  feeCents: number;
  refundedCents: number;
  refundedAt?: string;
  /** Who gave it back, by name; null when it was given back in Stripe's Dashboard, outside Reach. */
  refundedBy?: string | null;
  /** Given back because the owner's bank won a dispute: Stripe took it, nobody gave it. */
  lostDispute?: boolean;
  /** A lost dispute's fee, which Stripe charges and Reach pays. */
  disputeFeeCents?: number;
  /**
   * What went back from outside Reach beyond what was left of the balance: the balance stops at
   * zero, and the row says the rest, which Reach paid.
   */
  beyondCents?: number;
  /**
   * A press Stripe hasn't answered: its amount, when and who. Until Stripe answers, the row offers
   * only that same press again, never a new refund, so it can't go twice.
   */
  waiting?: { cents: number; at: string; by: string; key?: string };
  /** A refund that went, then failed (Stripe's correction): the money is back in the balance. */
  refundFailed?: { cents: number; at: string; by: string };
  /** Stripe's receipt page for a paid one. */
  receipt?: string;
  /** What is left of the workspace's balance: a refund never takes it below zero. */
  balanceCents: number;
  /**
   * What the workspace's other refunds, waiting on Stripe, hold from that balance until Stripe
   * answers: none when nothing else waits. A refund can't take what another is about to.
   */
  heldCents?: number;
}

/** How a top-up stands: failed, paid, waiting on Stripe, given back in part, or in full. */
export type TopupState = 'failed' | 'paid' | 'waiting' | 'part' | 'refunded';

export const stateOf = (t: TopupRow): TopupState =>
  t.status === 'failed'
    ? 'failed'
    : t.waiting
      ? 'waiting'
      : t.refundedCents >= t.amountCents
        ? 'refunded'
        : t.refundedCents > 0
          ? 'part'
          : 'paid';

/**
 * The most a refund can give back: what is left of the top-up, and no more than the balance less
 * what other refunds waiting on Stripe hold (the server's rule, so the button never offers more).
 */
export const refundable = (t: TopupRow): number =>
  t.status === 'paid'
    ? Math.max(0, Math.min(t.amountCents - t.refundedCents, t.balanceCents - (t.heldCents ?? 0)))
    : 0;

/**
 * What a row waiting on Stripe may try again: its own press, and only while that still fits what can
 * go back, as in the sheet. Null when it no longer fits; the row then only waits, with no button.
 */
export const retryOf = (t: TopupRow): number | null =>
  t.waiting ? giveOf(typedOf(t.waiting.cents), refundable(t)) : null;

/**
 * What a press gives back: the amount typed, when it can go, or null. A retry gives the same, never
 * the most by default, so staff only ever give what they saw on the button.
 */
export function giveOf(typed: string, max: number): number | null {
  const cents = centsOf(typed);
  return cents !== null && cents > 0 && cents <= max ? cents : null;
}

/** Dollars as typed ("5.8", "5.80", "14") in whole cents, or null when it isn't an amount. */
export function centsOf(typed: string): number | null {
  const m = /^\s*(\d{1,6})(?:[.,](\d{1,2}))?\s*$/.exec(typed);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '0').padEnd(2, '0'));
}

/** Cents as typed in the amount field: "14.20". */
export const typedOf = (cents: number): string => (cents / 100).toFixed(2);

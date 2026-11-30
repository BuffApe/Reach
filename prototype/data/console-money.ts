/**
 * Money in the console (C-129): every top-up across the workspaces staff see (C-128's few, and
 * Juniper Coffee from the many), who paid it, Stripe's fee on it, what was given back, by whom and
 * whether in Reach, in Stripe's Dashboard or by a lost dispute, a press Stripe hasn't answered, a
 * refund that failed, and the draws a period's totals are made of. Each
 * balance adds up: starter credit and top-ups, less refunds and draws. Periods are days in New
 * York, the zone every time on the page is in. Made up; cents; never a card or a key.
 * `ape prototype data` reads this.
 */
import { type Entry, markupPercent, siteEntry } from './balance.ts';
import { HARBOR_TOPUP, harborEntries, kettleEntries } from './console-ledgers.ts';
import { type ConsoleWorkspace, many } from './console-workspaces.ts';
import { NOW, sendEntries } from './ledger.ts';

/** One top-up, as the console lists it: a paid or failed payment, and what went back of it. */
export interface TopupRec {
  id: string;
  workspaceId: string;
  workspace: string;
  /** The owner who paid: whose card a refund goes back to. */
  owner: string;
  amountCents: number;
  status: 'paid' | 'failed';
  /** Why a failed one failed, from Stripe's decline code. */
  declined?: 'card-declined' | 'insufficient-funds' | 'expired-card';
  at: string;
  /** Stripe's fee on a paid one (2.9% and 30¢), which it keeps when the payment is refunded. */
  feeCents: number;
  /** What has gone back so far (0 until a refund), when it last did and who gave it back. */
  refundedCents: number;
  refundedAt?: string;
  /** Staff by name; null when it was given back in Stripe's Dashboard, outside Reach. */
  refundedBy?: string | null;
  /** Given back because the owner's bank won a dispute, and the dispute fee Reach paid Stripe. */
  lostDispute?: boolean;
  disputeFeeCents?: number;
  /** What went back from outside Reach beyond the balance, which Reach paid. */
  beyondCents?: number;
  /** A press Stripe hasn't answered: the row offers only that press again until it does. */
  waiting?: { cents: number; at: string; by: string };
  /** A refund that went, then failed (Stripe's correction): the money is back in the balance. */
  refundFailed?: { cents: number; at: string; by: string };
  /** Stripe's receipt page for a paid one. */
  receipt?: string;
  /** What is left of the workspace's balance now: the most a refund can give back. */
  balanceCents: number;
  /** What the workspace's other refunds, waiting on Stripe, hold of that balance. */
  heldCents?: number;
}

/** A period's numbers: what was paid and given back, what the draws cost Reach, and the markup. */
export interface MoneyTotals {
  paid: number;
  paidCents: number;
  refundedCents: number;
  chargedCents: number;
  costCents: number;
  markupCents: number;
  /** Stripe's fees kept on refunds, a lost dispute's fee, and refunds beyond a balance (CONSOLE-10). */
  reachPaidCents?: number;
}

/** The Owner on Reach's staff who gives money back in these samples. */
export const STAFF = 'Rosa Medina';

const ws = (name: string): ConsoleWorkspace => {
  const w = many.find((x) => x.name === name);
  if (!w) throw new Error(`No workspace ${name}`);
  return w;
};
const kettle = ws('Kettle & Crumb');
const fernwood = ws('Fernwood Yoga');
const harbor = ws('Harbor Bikes');
const quill = ws('Quill Studio');
const juniper = ws('Juniper Coffee');

/** Stripe's standard US fee on a card payment: 2.9% and 30¢. */
const feeOf = (cents: number) => Math.round(cents * 0.029) + 30;
const receipt = (id: string) => `https://pay.stripe.com/receipts/sample-${id}`;
const paid = (id: string, w: ConsoleWorkspace, cents: number, at: string): TopupRec => ({
  id,
  workspaceId: w.id,
  workspace: w.name,
  owner: w.owner.name,
  amountCents: cents,
  status: 'paid',
  at,
  feeCents: feeOf(cents),
  refundedCents: 0,
  receipt: receipt(id),
  balanceCents: w.balanceCents,
});

/** Quill Studio's card was declined: nothing was taken, so no fee and no receipt. */
const { receipt: _none, ...quillTried } = paid('t-quill', quill, 5000, '2026-11-17T18:40:00Z');

/** Every top-up, newest first. Fernwood paid twice by mistake; Rosa gave the second back. */
export const topups: readonly TopupRec[] = [
  { ...quillTried, status: 'failed', declined: 'card-declined', feeCents: 0 },
  paid('t-juniper-2', juniper, 2000, '2026-11-16T14:10:00Z'),
  paid('t-kettle', kettle, 2000, '2026-11-12T10:15:00Z'),
  paid('t-harbor', harbor, HARBOR_TOPUP, '2026-11-05T09:30:00Z'),
  {
    ...paid('t-fernwood-2', fernwood, 1000, '2026-11-02T19:04:00Z'),
    refundedCents: 1000,
    refundedAt: '2026-11-03T14:12:00Z',
    refundedBy: STAFF,
  },
  paid('t-fernwood-1', fernwood, 1000, '2026-11-02T19:02:00Z'),
  paid('t-juniper-1', juniper, 2000, '2026-11-01T11:00:00Z'),
];

/**
 * A ledger entry as the console reads it: the founder's own kinds, and a refund (C-129), which
 * takes money back out of the balance without being spent. The app's ledger draws it later.
 */
export type ConsoleEntry = Omit<Entry, 'kind' | 'what'> & {
  kind: Entry['kind'] | 'refund';
  what: Entry['what'] | 'refund';
};

/**
 * A refund as the workspace's ledger keeps it: an entry that takes it from the balance. One given
 * back in Stripe's Dashboard says all it gave (`stripeCents`); Reach paid what the balance didn't hold.
 */
export const refundEntry = (
  id: string,
  cents: number,
  at: string,
  stripeCents?: number,
): ConsoleEntry & { stripeCents?: number } => ({
  id,
  kind: 'refund',
  what: 'refund',
  cents,
  at,
  ...(stripeCents !== undefined ? { stripeCents } : {}),
});

/** Draws of so many cents on these days, each a send, for a ledger kept only as its draws. */
const drawn = (prefix: string, list: readonly (readonly [number, string])[]): Entry[] =>
  list.map(([cents, at], i) => ({ id: `${prefix}-${i}`, kind: 'draw', what: 'sends', cents, at }));

/** Fernwood: $2.00 and $20.00 in, $10.00 back, $0.64 left, so its draws come to $11.36. */
const fernwoodDraws = drawn('fernwood', [
  [1, '2026-11-01T09:30:00Z'],
  [412, '2026-11-04T18:00:00Z'],
  [398, '2026-11-10T18:00:00Z'],
  [325, '2026-11-17T19:02:00Z'],
]);
/** Juniper: $2.00 and $40.00 in, $39.19 left, so its draws come to $2.81. */
const juniperDraws = drawn('juniper', [
  [1, '2026-11-01T10:40:00Z'],
  [130, '2026-11-08T08:00:00Z'],
  [150, '2026-11-15T08:00:00Z'],
]);

/** Every draw the totals add, each workspace's: the website read, emails and drafts. */
export const draws: readonly Entry[] = [
  siteEntry,
  ...sendEntries,
  ...kettleEntries,
  ...harborEntries,
  ...fernwoodDraws,
  ...juniperDraws,
].filter((e) => e.kind === 'draw');

/**
 * The periods staff can pick, as days in New York: this month from November 1, the last 7 days
 * from November 12 (today the 18th is the seventh), and October. Each ends at the prototype's now.
 */
export const PERIODS = {
  month: { from: '2026-11-01T04:00:00Z', to: NOW },
  week: { from: '2026-11-12T05:00:00Z', to: NOW },
  'last-month': { from: '2026-10-01T04:00:00Z', to: '2026-11-01T04:00:00Z' },
} as const;
export type Period = keyof typeof PERIODS;

const within = (at: string | undefined, p: Period) =>
  at !== undefined && at >= PERIODS[p].from && at < PERIODS[p].to;

/** A period's totals: top-ups paid in it and refunds made in it; its draws, less the markup. */
export function totalsOf(p: Period, list: readonly TopupRec[] = topups): MoneyTotals {
  const inPaid = list.filter((t) => t.status === 'paid' && within(t.at, p));
  const chargedCents = draws.filter((e) => within(e.at, p)).reduce((s, e) => s + e.cents, 0);
  const costCents = Math.round((chargedCents * 100) / (100 + markupPercent));
  // What left Reach's own pocket: Stripe keeps its fee on a refunded payment, a lost dispute costs
  // its fee, and money given back in Stripe beyond a balance is Reach's (CONSOLE-10).
  const reachPaidCents = list
    .filter((t) => t.refundedCents > 0 && within(t.refundedAt, p))
    .reduce((s, t) => s + t.feeCents + (t.disputeFeeCents ?? 0) + (t.beyondCents ?? 0), 0);
  return {
    paid: inPaid.length,
    paidCents: inPaid.reduce((s, t) => s + t.amountCents, 0),
    refundedCents: list
      .filter((t) => within(t.refundedAt, p))
      .reduce((s, t) => s + t.refundedCents, 0),
    chargedCents,
    costCents,
    markupCents: chargedCents - costCents,
    ...(reachPaidCents > 0 ? { reachPaidCents } : {}),
  };
}

/** The top-ups made in a period. */
export const topupsIn = (p: Period, list: readonly TopupRec[] = topups) =>
  list.filter((t) => within(t.at, p));

/** Kettle & Crumb is closing: Priya asks for what is left, $14.20 of her $20.00. */
export const kettleTopup = topups.find((t) => t.id === 't-kettle') as TopupRec;
/** Juniper Coffee's newest $20.00, nothing of it spent yet: it can all go back. */
export const juniperTopup = topups.find((t) => t.id === 't-juniper-2') as TopupRec;

/** A workspace's own top-ups, newest first: its Money tab. */
export const topupsOf = (workspace: string) => topups.filter((t) => t.workspace === workspace);

/** Kettle & Crumb once Rosa gave what was left back: nothing is left, so it can't send. */
export const kettleRefunded: TopupRec = {
  ...kettleTopup,
  refundedCents: kettleTopup.balanceCents,
  refundedAt: NOW,
  refundedBy: STAFF,
  balanceCents: 0,
};
/** Kettle & Crumb's ledger after: the refund on top, so its Balance tab reads $0.00. */
export const kettleAfterEntries: ConsoleEntry[] = [
  refundEntry('e-refund-kettle', kettleTopup.balanceCents, NOW),
  ...kettleEntries,
];

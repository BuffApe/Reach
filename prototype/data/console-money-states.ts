/**
 * Money in the console (C-129) given back outside Reach or still on its way: refunds made in
 * Stripe's Dashboard, a press Stripe hasn't answered, a dispute lost and a refund that failed. Each
 * is one top-up of `console-money.ts` changed, with the workspace's other rows kept in step. Made
 * up; cents; never a card or a key. `ape prototype data` reads this.
 */
import { kettleEntries } from './console-ledgers.ts';
import {
  type ConsoleEntry,
  juniperTopup,
  kettleTopup,
  refundEntry,
  STAFF,
  type TopupRec,
  topups,
} from './console-money.ts';

/**
 * Juniper's newest $20.00, given back in Stripe's Dashboard this morning, outside Reach: Reach
 * read Stripe's event (`payments.line_refunded`), so the row says so and the balance fell by it.
 */
export const juniperOutside: TopupRec = {
  ...juniperTopup,
  refundedCents: juniperTopup.amountCents,
  refundedAt: '2026-11-18T08:50:00Z',
  refundedBy: null,
  balanceCents: juniperTopup.balanceCents - juniperTopup.amountCents,
};
/** Every top-up once Juniper's refund in Stripe reached Reach: its other top-up has less left too. */
export const topupsOutside = topups.map((t) =>
  t.id === juniperOutside.id
    ? juniperOutside
    : t.workspace === juniperOutside.workspace
      ? { ...t, balanceCents: juniperOutside.balanceCents }
      : t,
);

/**
 * Kettle & Crumb's $20.00 given back in full in Stripe's Dashboard, with only $14.20 left: the
 * balance stops at $0.00, never below, and the row says the $5.80 Reach paid beyond it.
 */
export const kettleOutsideMore = {
  ...kettleTopup,
  refundedCents: kettleTopup.amountCents,
  refundedAt: '2026-11-18T08:50:00Z',
  refundedBy: null,
  beyondCents: kettleTopup.amountCents - kettleTopup.balanceCents,
  balanceCents: 0,
} satisfies TopupRec;
/** Every top-up once that refund in Stripe reached Reach. */
export const topupsOutsideMore = topups.map((t) =>
  t.id === kettleOutsideMore.id ? kettleOutsideMore : t,
);
/** Kettle & Crumb's ledger after it: one refund entry of what the balance held, so it reads $0.00. */
export const kettleOutsideMoreEntries: ConsoleEntry[] = [
  refundEntry(
    'e-refund-kettle-stripe',
    kettleTopup.balanceCents,
    '2026-11-18T08:50:00Z',
    kettleTopup.amountCents,
  ),
  ...kettleEntries,
];

/** Every top-up with one changed, and the same balance on the workspace's other rows. */
const withRow = (row: TopupRec) =>
  topups.map((t) =>
    t.id === row.id
      ? row
      : t.workspace === row.workspace
        ? { ...t, balanceCents: row.balanceCents }
        : t,
  );

/**
 * Rosa pressed Refund on Juniper's newest $20.00 and Stripe didn't answer. Until it does, the row
 * waits, and offers only that same press again: a new one could give it twice.
 */
export const juniperWaiting: TopupRec = {
  ...juniperTopup,
  waiting: { cents: juniperTopup.amountCents, at: '2026-11-18T09:18:00Z', by: STAFF },
};
/** Its Nov 1 top-up can't give back what that press holds: "Refund up to $19.19" (CONSOLE-09). */
export const topupsWaiting = withRow(juniperWaiting).map((t) =>
  t.id === 't-juniper-1' ? { ...t, heldCents: juniperWaiting.waiting?.cents ?? 0 } : t,
);

/** Juniper's bank won a dispute on its November 1 top-up: Stripe took the $20.00 back. */
const juniperFirst = topups.find((t) => t.id === 't-juniper-1') as TopupRec;
export const juniperDisputeLost: TopupRec = {
  ...juniperFirst,
  refundedCents: juniperFirst.amountCents,
  refundedAt: '2026-11-17T21:30:00Z',
  refundedBy: null,
  lostDispute: true,
  // Stripe's dispute fee in the US, which Reach pays.
  disputeFeeCents: 1500,
  balanceCents: juniperFirst.balanceCents - juniperFirst.amountCents,
};
export const topupsDisputeLost = withRow(juniperDisputeLost);

/**
 * Rosa's $10.00 refund of Fernwood's second payment went on November 3, then failed on November 6
 * (Stripe's correction): the money came back as a credit entry, so $10.64 is in the balance again.
 */
const fernwoodSecond = topups.find((t) => t.id === 't-fernwood-2') as TopupRec;
const { refundedAt: _at, refundedBy: _by, ...fernwoodPaid } = fernwoodSecond;
export const fernwoodRefundFailed: TopupRec = {
  ...fernwoodPaid,
  refundedCents: 0,
  refundFailed: { cents: fernwoodSecond.refundedCents, at: '2026-11-06T16:40:00Z', by: STAFF },
  balanceCents: fernwoodSecond.balanceCents + fernwoodSecond.refundedCents,
};
export const topupsRefundFailed = withRow(fernwoodRefundFailed);

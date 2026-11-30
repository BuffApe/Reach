import { expect, it } from 'vitest';
import {
  harborEntries,
  kettleEntries,
  QUILL_JOINED,
  quillEntries,
  totalOf,
} from '../../../prototype/data/console-ledgers.ts';
import { harborLines, lumenLines } from '../../../prototype/data/console-lines.ts';
import { kettleAfterEntries, kettleTopup, topups } from '../../../prototype/data/console-money.ts';
import {
  fernwoodRefundFailed,
  juniperDisputeLost,
  kettleOutsideMore,
  kettleOutsideMoreEntries,
  topupsDisputeLost,
  topupsOutside,
  topupsOutsideMore,
  topupsRefundFailed,
  topupsWaiting,
} from '../../../prototype/data/console-money-states.ts';
import { activityOf, few, many } from '../../../prototype/data/console-workspaces.ts';
import en from './i18n/en.ts';
import { refundable } from './money.ts';

// The console's sample data keeps the rules its screens say (C-128 round 2's P1s).

it('gives every sample line one of Reach’s own purposes, in the console’s words', () => {
  const words = new Set(
    Object.entries(en)
      .filter(([key]) => key.startsWith('admin.reach.workspace.lines.purpose.'))
      .map(([, word]) => word),
  );
  expect(words.size).toBe(4);
  for (const line of [...harborLines, ...lumenLines('ready')])
    expect(words.has(line.purpose), `${line.address}: ${line.purpose}`).toBe(true);
});

it('lists the workspaces newest activity or sign-up first, as the page says', () => {
  for (const rows of [few, many]) {
    const at = rows.map(activityOf);
    expect(at.every(Boolean)).toBe(true);
    expect(at).toEqual([...at].sort().reverse());
  }
  // Quill signed up on its own day, with nothing since: that is where it sits.
  const quill = few.find((w) => w.name === 'Quill Studio');
  expect(quill?.joinedAt).toBe(QUILL_JOINED);
  expect(quill?.lastSent ?? quill?.lastReceived).toBeUndefined();
  expect(quillEntries.map((e) => e.at)).toEqual([QUILL_JOINED]);
});

it('never cuts a newsletter to fit the money left: only receipts and codes go one at a time', () => {
  // A ledger that ran out: every newsletter in it went whole (J6: held whole, never part-sent).
  const ranOut = [harborEntries, kettleEntries].filter((l) => totalOf(l) === 0);
  expect(ranOut).toEqual([harborEntries]);
  const small = ['Receipt for every paid order', 'Login code'];
  for (const e of ranOut.flat().filter((x) => x.sends)) {
    if (!small.includes(e.sends?.name ?? '')) expect((e.sends?.sent ?? 0) % 1000).toBe(0);
  }
  // Harbor Bikes' last cents went to its sale's receipts and login codes, and nothing is left.
  expect(harborEntries.slice(0, 2).map((e) => e.sends?.name)).toEqual(small.reverse());
  expect(totalOf(harborEntries)).toBe(0);
});

it('never takes a balance below zero, nor gives back more than was paid (C-129)', () => {
  const lists = [
    topups,
    topupsOutside,
    topupsOutsideMore,
    topupsWaiting,
    topupsDisputeLost,
    topupsRefundFailed,
  ];
  for (const list of lists)
    for (const t of list) {
      expect(t.balanceCents).toBeGreaterThanOrEqual(0);
      expect(t.refundedCents).toBeLessThanOrEqual(t.amountCents);
      expect(refundable(t)).toBeLessThanOrEqual(t.balanceCents);
    }
  // More given back in Stripe than was left: the balance stops at zero, and the row says the rest.
  expect(kettleOutsideMore.balanceCents).toBe(0);
  expect(kettleOutsideMore.beyondCents).toBe(kettleTopup.amountCents - kettleTopup.balanceCents);
  // Reach's own refund is one entry, and the Balance tab after it adds up to nothing left.
  const refunds = kettleAfterEntries.filter((e) => e.kind === 'refund');
  expect(refunds.map((e) => e.cents)).toEqual([kettleTopup.balanceCents]);
  expect(totalOf(kettleEntries) - kettleTopup.balanceCents).toBe(0);
  // A refund in Stripe beyond the balance is one entry of what the balance held; Reach paid the rest.
  const outside = kettleOutsideMoreEntries.filter((e) => e.kind === 'refund');
  expect(outside.map((e) => e.cents)).toEqual([kettleTopup.balanceCents]);
  // A lost dispute and a failed refund keep every row of the workspace on one balance.
  for (const [list, row] of [
    [topupsDisputeLost, juniperDisputeLost],
    [topupsRefundFailed, fernwoodRefundFailed],
  ] as const)
    for (const t of list.filter((x) => x.workspace === row.workspace))
      expect(t.balanceCents).toBe(row.balanceCents);
  // A failed refund gives the money back to the balance: nothing of it stays given back.
  expect(fernwoodRefundFailed.refundedCents).toBe(0);
});

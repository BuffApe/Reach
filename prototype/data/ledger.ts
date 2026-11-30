/**
 * Her balance history, computed from the sends (C-012): one running total for all her emails, a
 * cent taken each time it reaches one, on the line where it does. The balance is the history's
 * total. The balance screen, its states, the store and every screen that says what was spent read
 * this. Made up, never real.
 */
import type { Entry } from './balance.ts';
import { siteReadCostCents, starterBalanceCents } from './maya.ts';
import { type SendRec, sendsSoFar, updateSend } from './sends.ts';
import { DRAFT_CENTS, MILLI_PER_EMAIL, takenCents } from './update.ts';

/** Now, in the prototype: Nov 18, 2026, the morning before the update goes. */
export const NOW = '2026-11-18T09:20:00Z';
/** A month on, when her receipts and codes have used most of her balance. */
export const MONTH_ON = '2026-12-18T09:20:00Z';

export interface Ledger {
  /** Each send's line, oldest first: its emails and the cents the running total reached on it. */
  entries: Entry[];
  /** The running total after them, in thousandths of a cent, and the whole cents taken. */
  milli: number;
  taken: number;
}

/** A send's line, given where the running total stood before it. */
export const lineOf = (s: SendRec, milli: number): Entry => ({
  id: `e-sends-${s.id}`,
  kind: 'draw',
  what: 'sends',
  cents: takenCents(milli, s.to.length),
  at: s.at,
  sends: { name: s.name, sent: s.to.length },
});

/** The lines for some sends, in the order they went, from a running total of `milli`. */
export function ledgerOf(sends: readonly SendRec[], milli = 0): Ledger {
  let m = milli;
  let taken = 0;
  const entries = [...sends]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((s) => {
      const e = lineOf(s, m);
      m += s.to.length * MILLI_PER_EMAIL;
      taken += e.cents;
      return e;
    });
  return { entries, milli: m, taken };
}

/** Everything sent so far, before the update is drafted. */
const soFar = ledgerOf(sendsSoFar);
export const sendEntries: Entry[] = soFar.entries;
export const SENDS_CENTS = soFar.taken;
export const SENDS_MILLI = soFar.milli;

/** The balance before she drafts: the starter credit, less the site read and her emails so far. */
const BEFORE = starterBalanceCents - siteReadCostCents - SENDS_CENTS;

/** What the update takes when it goes, from where her running total stands then. */
export const UPDATE_TAKEN = takenCents(SENDS_MILLI, updateSend.to.length);

/** Drafting the update with the AI: metered on its own, not an email. */
export const draftEntry: Entry = {
  id: 'e-draft',
  kind: 'draw',
  what: 'draft',
  cents: DRAFT_CENTS,
  at: NOW,
};

/** How many emails take exactly `cents` from a running total of `milli`. */
export const emailsTaking = (milli: number, cents: number): number =>
  Math.ceil(((Math.floor(milli / 1000) + cents) * 1000 - milli) / MILLI_PER_EMAIL);

/** `n` more of a receipt or code send, over the same people, as a send of its own. */
function again(kind: 'receipt' | 'code', id: string, n: number, at: string): SendRec[] {
  const s = sendsSoFar.find((x) => x.id === kind);
  if (!s) return [];
  const to = Array.from({ length: n }, (_, i) => s.to[i % s.to.length] ?? '');
  return [{ ...s, id, to, at }];
}

/** A month of receipts and codes, `n` emails in all, about a third of them receipts, by `day`. */
const month = (key: string, n: number, day: string): SendRec[] => {
  const receipts = Math.round(n / 3);
  return [
    ...again('receipt', `receipt-${key}`, receipts, `${day}T09:40:00Z`),
    ...again('code', `code-${key}`, n - receipts, `${day}T10:05:00Z`),
  ];
};

/**
 * A month on, with her update still to write: the receipts and codes that leave `left` cents before
 * she drafts it, as sends, and where her running total stands after them.
 */
export function busyMonth(left: number): { sends: SendRec[]; milli: number } {
  const n = emailsTaking(SENDS_MILLI, BEFORE - left);
  const sends = [...sendsSoFar, ...month('busy', n, '2026-12-17')];
  return { sends, milli: ledgerOf(sends).milli };
}

/**
 * When money runs short for the update, in cents left before she drafts it: too little to send it
 * at all, or enough to schedule it until codes overnight use some of it.
 */
export const SHORT_LEFT = { short: 3, held: 6 } as const;

/** Sign-in codes overnight, before a scheduled send: as many as take `cents` from `milli`. */
export const overnight = (milli: number, cents: number, at: string): SendRec[] =>
  again('code', 'code-overnight', emailsTaking(milli, cents), at);

/** The month after the update: receipts and codes until $0.40 is left, then until nothing is. */
export const lowMonth = month('low', 12480, '2026-12-18');
export const zeroMonth = month('zero', 3330, '2026-12-18');

/**
 * A month on, her flows and codes have kept sending: the sends after the update, and the history
 * with the cents they reached. Low leaves $0.40; empty leaves nothing, and sending waits.
 */
export function monthOn(level: 'low' | 'zero'): {
  sends: SendRec[];
  extra: Entry[];
  taken: number;
  milli: number;
} {
  const later = level === 'low' ? lowMonth : [...lowMonth, ...zeroMonth];
  const sends = [...sendsSoFar, { ...updateSend, went: true }, ...later];
  const all = ledgerOf(sends);
  const extra = [...all.entries, draftEntry].sort((a, b) => a.at.localeCompare(b.at));
  return { sends, extra, taken: all.taken + DRAFT_CENTS, milli: all.milli };
}

/**
 * Two more workspaces' ledgers for the console (C-128), priced like Maya's: emails at the same
 * cost per email (`MILLI_PER_EMAIL`), drawn from one running total. Kettle & Crumb added money;
 * Harbor Bikes added money and spent it all, so it can't send; Quill Studio only signed up. A send
 * is always whole (J6): what empties a balance is the small sends that go one email at a time,
 * receipts and login codes, never a newsletter cut to fit. Made up; cents.
 */
import { type Entry, firstEmailEntry, siteEntry, starterEntry } from './balance.ts';
import { MILLI_PER_EMAIL, takenCents } from './update.ts';

/** Its first entries, as every workspace's: the starter credit, the site read, the free email. */
const opening = (day: string): Entry[] => [
  { ...starterEntry, at: `${day}T13:50:00Z` },
  { ...siteEntry, at: `${day}T13:58:00Z` },
  { ...firstEmailEntry, at: `${day}T14:02:00Z` },
];

/** Sends in order, each drawing what it adds to the running total, as Maya's ledger does. */
function sends(list: readonly (readonly [string, number, string])[]): Entry[] {
  let milli = 0;
  return list.map(([name, sent, at], i) => {
    const cents = takenCents(milli, sent);
    milli += sent * MILLI_PER_EMAIL;
    return { id: `e-send-${i}`, kind: 'draw', what: 'sends', cents, at, sends: { name, sent } };
  });
}

/** The balance a ledger leaves: credits less draws. */
export const totalOf = (entries: readonly Entry[]): number =>
  entries.reduce(
    (s, e) => s + (e.kind === 'credit' ? e.cents : e.kind === 'draw' ? -e.cents : 0),
    0,
  );

/** How many emails spend exactly `cents` from nothing. */
const emailsFor = (cents: number) => Math.ceil((cents * 1000) / MILLI_PER_EMAIL);

const topup = (cents: number, at: string): Entry => ({
  id: 'e-topup',
  kind: 'credit',
  what: 'topup',
  cents,
  at,
});

/** Kettle & Crumb: $20 added, and two sends since; $14.20 left. Newest first. */
const KETTLE_SPENT = 779;
export const kettleEntries: Entry[] = [
  ...opening('2026-11-10'),
  topup(2000, '2026-11-12T10:15:00Z'),
  ...sends([
    ['Fresh bread this weekend', 30_000, '2026-11-14T08:00:00Z'],
    ['Holiday pre-orders open', emailsFor(KETTLE_SPENT) - 30_000, '2026-11-18T07:55:00Z'],
  ]),
].reverse();

/** What Harbor Bikes added: the $10 minimum. */
export const HARBOR_TOPUP = 1000;
const HARBOR_SPENT = 200 - 1 + HARBOR_TOPUP;
/** Its four newsletters, each sent whole: 99,000 of the 99,917 emails its money covered. */
const HARBOR_NEWS = 99_000;
/** The rest went one email at a time after the rain-gear sale: receipts, then login codes. */
const HARBOR_RECEIPTS = 702;

/**
 * Harbor Bikes: $10 added, four whole newsletters, then the sale's receipts and login codes took
 * the last cents; sending stopped. Newest first.
 */
export const harborEntries: Entry[] = [
  ...opening('2026-11-03'),
  topup(HARBOR_TOPUP, '2026-11-05T09:30:00Z'),
  ...sends([
    ['Tune-up week', 30_000, '2026-11-08T16:00:00Z'],
    ['Group rides are back', 30_000, '2026-11-11T16:00:00Z'],
    ['Last call: tune-up week', 30_000, '2026-11-13T16:00:00Z'],
    ['Rain gear in stock', 9_000, '2026-11-15T16:00:00Z'],
    ['Receipt for every paid order', HARBOR_RECEIPTS, '2026-11-15T16:25:00Z'],
    ['Login code', emailsFor(HARBOR_SPENT) - HARBOR_NEWS - HARBOR_RECEIPTS, '2026-11-15T16:40:00Z'],
  ]),
].reverse();

/** When Quill Studio signed up, two days ago: nothing sent or received since. */
export const QUILL_JOINED = '2026-11-16T10:00:00Z';
/** Quill Studio: only its starter credit, from its own sign-up. */
export const quillEntries: Entry[] = [{ ...starterEntry, at: QUILL_JOINED }];

/**
 * The balance slice of the prototype's store (C-012): the draws after her first email, and adding
 * money (choose an amount, pay, failed, done). `Page.balance` stays the cents left; this slice
 * moves it. Pure like the rest: a journey is these actions applied at once.
 */
import { type Entry, firstEmailEntry, lowCents, siteEntry, starterEntry } from './data/balance.ts';
import { draftEntry, NOW } from './data/ledger.ts';
import { DRAFT_CENTS, MILLI_PER_EMAIL, takenCents } from './data/update.ts';
import type { Page, Screen } from './store.ts';

/** Where adding money stands: choosing, at the provider's own sheet, it failed, or it went through. */
export type AddStatus = 'choose' | 'paying' | 'failed' | 'done';

export interface Funds {
  /** Draws and credits after the first ones (a send, a top-up), oldest first. */
  extra: readonly Entry[];
  /** The amount chosen to add, in cents. */
  amount: number | null;
  status: AddStatus;
  /** The running total of all her emails, in thousandths of a cent: a cent leaves at each whole one. */
  milli: number;
}

export const noFunds: Funds = { extra: [], amount: null, status: 'choose', milli: 0 };

export type FundsAction =
  | { type: 'funds-add' }
  | { type: 'funds-amount'; cents: number }
  | { type: 'funds-pay' }
  | { type: 'funds-paid' }
  | { type: 'funds-fail' }
  | { type: 'funds-done' }
  /**
   * Emails went (a send from `sends.ts`): their line, and each cent the running total reaches. The
   * store's `emails-went` is the one way in, so a line never exists without its send.
   */
  | { type: 'funds-emails'; id: string; name: string; sent: number; at: string }
  /** Drafting with the AI: metered on its own. */
  | { type: 'funds-draft'; at: string };

/** How the balance is: fine, low (a heads-up), or zero (a clear stop). */
export type BalanceLevel = 'ok' | 'low' | 'zero';

export const levelOf = (cents: number): BalanceLevel =>
  cents <= 0 ? 'zero' : cents < lowCents ? 'low' : 'ok';

/** Every entry, newest first: her first ones (what exists so far), then what came after. */
export function entriesOf(f: Funds, siteRead: boolean, emailSent: boolean): Entry[] {
  const first = [
    starterEntry,
    ...(siteRead ? [siteEntry] : []),
    ...(emailSent ? [firstEmailEntry] : []),
  ];
  return [...first, ...f.extra].reverse();
}

/**
 * A page's history, newest first: the site read only when her website was read (not when she
 * answered the questions), the free first email once it went, then everything after.
 */
export const historyOf = (page: Pick<Page, 'funds' | 'profile' | 'firstEmail'>): Entry[] =>
  entriesOf(
    page.funds,
    page.profile?.source === 'website',
    page.firstEmail.status === 'sent' || page.firstEmail.status === 'delivered',
  );

/** The total of a history: credits less draws. The balance is always this. */
export const totalOf = (entries: readonly Entry[]): number =>
  entries.reduce(
    (sum, e) => sum + (e.kind === 'credit' ? e.cents : e.kind === 'draw' ? -e.cents : 0),
    0,
  );

/** The reducer returns the slice and the cents left, since money moves with it. */
export function reduceFunds(
  f: Funds,
  a: FundsAction,
  cents: number,
  offline: boolean,
  now = NOW,
): { funds: Funds; cents: number } {
  switch (a.type) {
    case 'funds-add':
      return { funds: { ...f, status: 'choose' }, cents };
    case 'funds-amount':
      return { funds: { ...f, amount: a.cents, status: 'choose' }, cents };
    case 'funds-pay':
      // The provider's own sheet takes the payment; with no connection it can't, and nothing is charged.
      return f.amount === null
        ? { funds: f, cents }
        : offline
          ? { funds: { ...f, status: 'failed' }, cents }
          : reduceFunds(f, { type: 'funds-paid' }, cents, false, now);
    case 'funds-paid': {
      if (f.amount === null) return { funds: f, cents };
      const entry: Entry = {
        id: `e-topup-${f.extra.length + 1}`,
        kind: 'credit',
        what: 'topup',
        cents: f.amount,
        at: now,
      };
      return {
        funds: { ...f, extra: [...f.extra, entry], status: 'done' },
        cents: cents + f.amount,
      };
    }
    case 'funds-fail':
      return { funds: { ...f, status: 'failed' }, cents };
    case 'funds-done':
      return { funds: { ...f, amount: null, status: 'choose' }, cents };
    case 'funds-emails': {
      const taken = Math.min(cents, takenCents(f.milli, a.sent));
      const entry: Entry = {
        id: `e-sends-${a.id}`,
        kind: 'draw',
        what: 'sends',
        cents: taken,
        at: a.at,
        sends: { name: a.name, sent: a.sent },
      };
      const milli = f.milli + a.sent * MILLI_PER_EMAIL;
      return { funds: { ...f, extra: [...f.extra, entry], milli }, cents: cents - taken };
    }
    case 'funds-draft': {
      const spent = Math.min(cents, DRAFT_CENTS);
      const entry: Entry = {
        ...draftEntry,
        id: `e-draft-${f.extra.length + 1}`,
        cents: spent,
        at: a.at,
      };
      return { funds: { ...f, extra: [...f.extra, entry] }, cents: cents - spent };
    }
  }
}

/** The screen an action lands on: adding opens the add screen; done goes back to the balance. */
export function fundsScreen(a: FundsAction): Screen | undefined {
  if (a.type === 'funds-add') return 'balance-add';
  if (a.type === 'funds-done') return 'balance';
  return undefined;
}

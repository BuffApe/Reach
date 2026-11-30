/**
 * The balance's named states (C-012): running low, zero, choosing an amount, and a failed payment.
 * Low and zero are a month on: her update went and her flows and codes kept sending, so the page's
 * sends are the ledger's (`data/ledger.ts`) and the balance is its history's total. The rest play
 * real store actions.
 */
import { historyOf, totalOf } from './balance-store.ts';
import { CHOSEN, type Entry } from './data/balance.ts';
import { draftEntry, ledgerOf, MONTH_ON, monthOn } from './data/ledger.ts';
import type { SendRec } from './data/sends.ts';
import { type Action, type Page, reduce } from './store.ts';

export type BalanceState = 'balance-low' | 'balance-zero' | 'balance-add' | 'balance-failed';

const B = 'prototype.group.balance';

/** The panel's words for each state. */
export const balanceStates = [
  { key: 'balance-low', label: 'prototype.state.balanceLow', group: B },
  { key: 'balance-zero', label: 'prototype.state.balanceZero', group: B },
  { key: 'balance-add', label: 'prototype.state.balanceAdd', group: B },
  { key: 'balance-failed', label: 'prototype.state.balanceFailed', group: B },
] as const;

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/**
 * The page with these sends as everything that went, at `now`: their lines (and any `more`, like the
 * draft) are the history, and the balance is its total.
 */
export function withSends(page: Page, sends: SendRec[], now: string, more: Entry[] = []): Page {
  const l = ledgerOf(sends);
  const extra = [...l.entries, ...more].sort((a, b) => a.at.localeCompare(b.at));
  const funds = { ...page.funds, extra, milli: l.milli };
  const balance = totalOf(historyOf({ ...page, funds }));
  return { ...page, sent: sends, funds, balance, now };
}

/** A month on: the history after her update and a month of codes and receipts. */
const later = (base: Page, level: 'low' | 'zero'): Page => ({
  ...withSends(base, monthOn(level).sends, MONTH_ON, [draftEntry]),
  screen: 'balance',
});

/** A page for one balance state; `base` is the workspace with everyone in, on Home. */
export function seedBalance(state: BalanceState, base: Page): Page {
  switch (state) {
    case 'balance-low':
      return later(base, 'low');
    case 'balance-zero':
      return later(base, 'zero');
    case 'balance-add':
      return play(base, { type: 'funds-add' });
    case 'balance-failed':
      return play(
        base,
        { type: 'funds-add' },
        { type: 'funds-amount', cents: CHOSEN },
        { type: 'funds-fail' },
      );
  }
}

/**
 * Emails going out (C-012 to C-069): the one way a send joins the page. The send is a record from
 * the model (`data/sends.ts`, `data/ledger.ts`); it goes on the page's list of sends, its line goes
 * in her history with each cent her running total reaches, and the balance follows the history.
 * What her product sent with one call (C-137) is in the inbox's Sent too.
 */
import { reduceFunds } from './balance-store.ts';
import type { SendRec } from './data/sends.ts';
import { productConvs } from './send-one-inbox.ts';
import type { Page } from './store.ts';

/** The later of two moments. */
const later = (a: string, b: string): string => (a > b ? a : b);

export function went(page: Page, s: SendRec): Page {
  const line = {
    type: 'funds-emails',
    id: s.id,
    name: s.name,
    sent: s.to.length,
    at: s.at,
  } as const;
  const moved = reduceFunds(page.funds, line, page.balance, false, page.now);
  return {
    ...page,
    sent: [...page.sent, { ...s, went: true }],
    funds: moved.funds,
    balance: moved.cents,
    now: later(page.now, s.at),
    // Her product's emails (C-137) are in Sent, one conversation each.
    inbox:
      s.from === 'product'
        ? { ...page.inbox, convs: [...page.inbox.convs, ...productConvs(s, page.reaches.tpl)] }
        : page.inbox,
  };
}

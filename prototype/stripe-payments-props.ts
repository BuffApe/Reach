/**
 * Payments start her flows (C-136), as the Stripe page says it: what Reach listens for in plain
 * words, the flows each starts now (by name), the last payment read with its amount in its own
 * currency and how long ago, through `Intl`; or a connection that can't read payments, with
 * Reconnect. No view is imported here.
 */
import type { StripePaymentsProps } from '../apps/app/src/screens/StripeView.tsx';
import { lastPayment, STARTS } from './data/start-flows.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { flowStart } from './start-props.ts';
import type { Page } from './store.ts';
import { stripeStatus } from './stripe-props.ts';

/** "3 minutes ago", from the page's own clock: minutes under an hour, then hours. */
export function agoText(at: string, now: string, c: Common): string {
  const minutes = Math.max(0, Math.round((Date.parse(now) - Date.parse(at)) / 60_000));
  const f = new Intl.RelativeTimeFormat(c.locale, { numeric: 'auto' });
  return minutes < 60 ? f.format(-minutes, 'minute') : f.format(-Math.round(minutes / 60), 'hour');
}

/** An amount in its own currency, from its smallest unit ("$24.00"). */
export const amountText = (amount: number, currency: string, locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount / 100);

/** "Pro · $24.00 from Tomas Rivera": the last payment Reach read, its plan first so it stays whole. */
export const paymentText = (c: Common) =>
  c.t('app.stripe.pay.lastText', {
    amount: amountText(lastPayment.amount, lastPayment.currency, c.locale),
    who: lastPayment.who,
    plan: lastPayment.plan,
  });

/** Each start from Stripe in plain words, and her flows that are on that it starts. */
function listensOf(page: Page, c: Common): StripePaymentsProps['listens'] {
  const on = page.reaches.flows.list.filter((f) => f.status !== 'off');
  return STARTS.filter((s) => s.from === 'stripe').map((s) => {
    const names = on
      .filter((f) => flowStart(f) === s.id)
      .map((f) => c.t('app.flows.quoted', { name: f.name }));
    const list = new Intl.ListFormat(c.locale, { style: 'long', type: 'conjunction' }).format(
      names,
    );
    return {
      id: s.id,
      label: c.t(`app.stripe.pay.listen.${s.event}`),
      starts:
        names.length > 0
          ? c.t('app.stripe.pay.starts', { flows: list })
          : c.t('app.stripe.pay.startsNone'),
    };
  });
}

/**
 * The Stripe page's "Payments start your flows", once she is connected; before, "What Reach reads"
 * says once that it reads payments every 5 minutes, and after she disconnects nothing is read.
 */
export function stripePayments(
  page: Page,
  c: Common,
  dispatch: Dispatch,
): StripePaymentsProps | undefined {
  const s = page.stripe;
  if (s.status !== 'connected') return undefined;
  const listens = listensOf(page, c);
  if (s.unreadable) {
    return {
      state: 'unreadable',
      listens,
      onReconnect: () => dispatch({ type: 'stripe-connect' }),
    };
  }
  return {
    state: 'reading',
    listens,
    last: { text: paymentText(c), when: agoText(lastPayment.at, page.now, c) },
  };
}

/** Shown on the page once connected, not just back from Stripe (the review comes first). */
export const paymentsShown = (page: Page, c: Common, dispatch: Dispatch) =>
  stripeStatus(page.stripe) === 'connected' ? stripePayments(page, c, dispatch) : undefined;

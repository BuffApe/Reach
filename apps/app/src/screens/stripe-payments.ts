/**
 * Payments start her flows (C-136), as the Stripe page says it, from what Reach really has: what it
 * listens for in plain words, her flows that are on that each starts (by name), and the last payment
 * read, its amount in its own currency and how long ago, through `Intl`; or a connection Stripe won't
 * list payments for, with Reconnect. Plain functions, so the screen and its tests agree.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getStripe } from 'contacts-extension/contract';
import type { listFlows } from 'flows-extension/contract';
import type { StripePaymentsProps } from './StripePayments.tsx';

type Payments = NonNullable<RouteOutput<typeof getStripe>['payments']>;
type Flow = RouteOutput<typeof listFlows>['items'][number];

/** What Stripe starts, in the picker's order. */
export const STRIPE_STARTS = ['order_paid', 'trial_ended', 'subscription_ended'] as const;

/** An amount in its own currency, from its smallest unit ("$24.00"). */
export function amountText(amount: number, currency: string, locale: string): string {
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(amount / 10 ** digits);
}

/** "3 minutes ago": minutes under an hour, then hours, then days. */
export function agoText(at: string, now: number, locale: string): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(at)) / 60_000));
  const f = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (minutes < 60) return f.format(-minutes, 'minute');
  if (minutes < 60 * 24) return f.format(-Math.round(minutes / 60), 'hour');
  return f.format(-Math.round(minutes / (60 * 24)), 'day');
}

/** Whether a flow starts on what Stripe says: its event, from Stripe. */
export const startsOnStripe = (flow: Flow, event: string) =>
  flow.trigger.kind === 'event' && flow.trigger.from === 'stripe' && flow.trigger.event === event;

/** The Stripe page's "Payments start your flows", once she is connected. */
export function paymentsOf(
  w: { t: T; locale: string; now: number },
  payments: Payments,
  flows: readonly Flow[],
  onReconnect: () => void,
): StripePaymentsProps {
  const { t, locale } = w;
  const on = flows.filter((f) => f.state === 'on');
  const listens = STRIPE_STARTS.map((event) => {
    const names = on
      .filter((f) => startsOnStripe(f, event))
      .map((f) => t('app.flows.quoted', { name: f.name }));
    const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names);
    return {
      id: `stripe:${event}`,
      label: t(`app.stripe.pay.listen.${event}`),
      starts:
        names.length > 0
          ? t('app.stripe.pay.starts', { flows: list })
          : t('app.stripe.pay.startsNone'),
    };
  });
  if (payments.state === 'unreadable') return { state: 'unreadable', listens, onReconnect };
  const last = payments.last;
  return {
    state: 'reading',
    listens,
    ...(last
      ? {
          last: {
            text: t('app.stripe.pay.lastText', {
              amount: amountText(last.amount, last.currency, locale),
              who: last.who,
              plan: last.plan,
            }),
            when: agoText(last.at, w.now, locale),
          },
        }
      : {}),
  };
}

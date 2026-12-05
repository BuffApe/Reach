/**
 * What each of her Stripe account's events becomes (C-136), as plain functions: a payment is `order_paid`,
 * a trial that ends is `trial_ended`, a subscription that ends is `subscription_ended`; anything else is
 * nothing. A payment is known by its invoice's ID when it has one, else by its PaymentIntent's, so the
 * `checkout.session.completed` and `invoice.paid` a subscription's Checkout sends are one `order_paid`.
 */

type Json = Record<string, unknown>;

export const STRIPE_EVENT_TYPES = [
  'checkout.session.completed',
  'invoice.paid',
  'customer.subscription.updated',
  'customer.subscription.deleted',
] as const;

export type StartName = 'order_paid' | 'trial_ended' | 'subscription_ended';

/** A price as Stripe gives it: its nickname, and its product (an ID, or the product itself). */
export interface Price {
  nickname: string | null;
  product: string | { name?: unknown } | null;
}

/** One event, as Reach records it: what it starts, what makes it one, whose it is and what it carries. */
export interface Mapped {
  name: StartName;
  ref: string;
  /** Stripe's customer ID, when the event names one. */
  customer: string | null;
  email: string | null;
  who: string | null;
  /** A payment's amount in its currency's smallest unit, and the currency (lower case, as Stripe says it). */
  amount?: number;
  currency?: string;
  /** The price paid for, or the Checkout whose line items say it. */
  price: Price | null;
  session?: string;
  at: Date;
}

const text = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null;
const object = (value: unknown): Json =>
  value && typeof value === 'object' ? (value as Json) : {};
const list = (value: unknown): Json[] =>
  Array.isArray(object(value).data) ? (object(value).data as unknown[]).map(object) : [];
const idOf = (value: unknown) => text(value) ?? text(object(value).id);

/** The first price on a list of lines or items, as Stripe nests it. */
export function priceOf(lines: unknown): Price | null {
  const price = object(list(lines)[0]?.price);
  if (!price.product && !price.nickname) return null;
  return {
    nickname: text(price.nickname),
    product: (text(price.product) ??
      (price.product ? object(price.product) : null)) as Price['product'],
  };
}

function paid(event: Json, at: Date): Mapped | null {
  const type = event.type;
  const o = object(object(event.data).object);
  if (type === 'checkout.session.completed') {
    if (o.payment_status !== 'paid') return null;
    const key = idOf(o.invoice) ?? idOf(o.payment_intent) ?? text(o.id);
    const details = object(o.customer_details);
    if (!key || typeof o.amount_total !== 'number' || o.amount_total <= 0) return null;
    return {
      name: 'order_paid',
      ref: `payment:${key}`,
      customer: idOf(o.customer),
      email: text(details.email),
      who: text(details.name),
      amount: o.amount_total,
      currency: text(o.currency) ?? 'usd',
      price: null,
      ...(text(o.id) ? { session: text(o.id) as string } : {}),
      at,
    };
  }
  // A trial's first invoice is for nothing: it is not a payment.
  if (typeof o.amount_paid !== 'number' || o.amount_paid <= 0 || !text(o.id)) return null;
  return {
    name: 'order_paid',
    ref: `payment:${text(o.id)}`,
    customer: idOf(o.customer),
    email: text(o.customer_email),
    who: text(o.customer_name),
    amount: o.amount_paid,
    currency: text(o.currency) ?? 'usd',
    price: priceOf(o.lines),
    at,
  };
}

/** What one event becomes, or null when it starts nothing. */
export function mapEvent(event: Json): Mapped | null {
  const id = text(event.id);
  if (!id || typeof event.created !== 'number') return null;
  const at = new Date(event.created * 1000);
  const type = event.type;
  if (type === 'checkout.session.completed' || type === 'invoice.paid') return paid(event, at);
  const data = object(event.data);
  const o = object(data.object);
  const ended =
    type === 'customer.subscription.deleted'
      ? 'subscription_ended'
      : type === 'customer.subscription.updated' &&
          object(data.previous_attributes).status === 'trialing' &&
          o.status !== 'trialing'
        ? 'trial_ended'
        : null;
  if (!ended) return null;
  return {
    name: ended,
    ref: `event:${id}`,
    customer: idOf(o.customer),
    email: null,
    who: null,
    price: priceOf(o.items),
    at,
  };
}

/** An amount in its own currency, from its smallest unit ("$24.00", "¥500"), through `Intl`. */
export function amountText(amount: number, currency: string, locale = 'en-US'): string {
  const format = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency.toUpperCase(),
  });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(amount / 10 ** digits);
}

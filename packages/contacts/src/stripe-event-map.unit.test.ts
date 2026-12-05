import { describe, expect, it } from 'vitest';
import { amountText, mapEvent, priceOf } from './stripe-event-map.ts';
import { simRead } from './stripe-sim-events.ts';

const at = 1_764_000_000;
const event = (type: string, object: object, extra: object = {}) => ({
  id: 'evt_1',
  type,
  created: at,
  data: { object, ...extra },
});

describe('what each Stripe event becomes', () => {
  it('knows a payment by its invoice, else its PaymentIntent, so a Checkout and its invoice are one', () => {
    const checkout = (o: object) =>
      mapEvent(
        event('checkout.session.completed', {
          id: 'cs_1',
          payment_status: 'paid',
          amount_total: 900,
          currency: 'eur',
          customer: 'cus_1',
          customer_details: { email: 'a@example.com', name: 'Ana' },
          ...o,
        }),
      );
    expect(checkout({ invoice: 'in_1' })).toMatchObject({
      name: 'order_paid',
      ref: 'payment:in_1',
      email: 'a@example.com',
      who: 'Ana',
      amount: 900,
      currency: 'eur',
      session: 'cs_1',
      price: null,
    });
    expect(checkout({ invoice: null, payment_intent: 'pi_1' })?.ref).toBe('payment:pi_1');
    expect(checkout({ invoice: { id: 'in_2' } })?.ref).toBe('payment:in_2');
    // Not paid yet, or for nothing: not a payment.
    expect(checkout({ payment_status: 'unpaid' })).toBeNull();
    expect(checkout({ amount_total: 0 })).toBeNull();
    const invoice = mapEvent(
      event('invoice.paid', {
        id: 'in_1',
        amount_paid: 900,
        currency: 'eur',
        customer: 'cus_1',
        lines: { data: [{ price: { nickname: 'Pro', product: 'prod_1' } }] },
      }),
    );
    expect(invoice).toMatchObject({
      ref: 'payment:in_1',
      price: { nickname: 'Pro', product: 'prod_1' },
    });
    // A trial's first invoice is for nothing.
    expect(mapEvent(event('invoice.paid', { id: 'in_3', amount_paid: 0 }))).toBeNull();
  });

  it('makes a trial that ends trial_ended, a subscription that ends subscription_ended, and nothing else', () => {
    const sub = { id: 'sub_1', customer: 'cus_1', status: 'active', items: { data: [] } };
    expect(
      mapEvent(
        event('customer.subscription.updated', sub, {
          previous_attributes: { status: 'trialing' },
        }),
      ),
    ).toMatchObject({ name: 'trial_ended', ref: 'event:evt_1', customer: 'cus_1', email: null });
    // Any other change to a subscription starts nothing.
    expect(
      mapEvent(
        event('customer.subscription.updated', sub, { previous_attributes: { quantity: 1 } }),
      ),
    ).toBeNull();
    expect(mapEvent(event('customer.subscription.deleted', sub))?.name).toBe('subscription_ended');
    expect(mapEvent(event('charge.refunded', {}))).toBeNull();
    expect(mapEvent({ type: 'invoice.paid' })).toBeNull();
    expect(mapEvent(event('customer.subscription.deleted', sub))?.at).toEqual(new Date(at * 1000));
  });

  it('keys a Checkout with neither by its own ID, and takes dollars when Stripe names no currency', () => {
    const paidOnly = { payment_status: 'paid', amount_total: 100 };
    expect(
      mapEvent(event('checkout.session.completed', { id: 'cs_9', ...paidOnly })),
    ).toMatchObject({
      ref: 'payment:cs_9',
      currency: 'usd',
      customer: null,
      email: null,
      session: 'cs_9',
    });
    expect(mapEvent(event('checkout.session.completed', paidOnly))).toBeNull();
    expect(mapEvent(event('invoice.paid', { id: 'in_9', amount_paid: 1 }))).toMatchObject({
      currency: 'usd',
      price: null,
    });
    expect(mapEvent(event('invoice.paid', { amount_paid: 1 }))).toBeNull();
    // Still in a trial after the change: nothing ended.
    expect(
      mapEvent(
        event(
          'customer.subscription.updated',
          { status: 'trialing' },
          { previous_attributes: { status: 'trialing' } },
        ),
      ),
    ).toBeNull();
    expect(mapEvent({ id: 'evt_1', type: 'invoice.paid' })).toBeNull();
  });

  it('is what the simulator’s account answers, and nothing else', () => {
    expect(simRead('/v1/checkout/sessions/cs_test_sim_pro/line_items').status).toBe(200);
    expect(simRead('/v1/customers/cus_test_sim_dana').body).toMatchObject({ name: 'Dana Kim' });
    expect(simRead('/v1/customers/cus_unknown').status).toBe(404);
    expect(simRead('/v1/products/prod_test_sim_pro').body).toMatchObject({ name: 'Lumen Pro' });
    expect(simRead('/v1/charges').status).toBe(404);
    const listed = simRead('/v1/events?limit=100').body.data as { id: string }[];
    expect(listed.map((e) => e.id)).toEqual([
      'evt_test_sim_04',
      'evt_test_sim_03',
      'evt_test_sim_02',
      'evt_test_sim_01',
    ]);
  });

  it('reads a price nested as Stripe gives it, and an amount in its own currency', () => {
    expect(priceOf({ data: [{ price: { product: { name: 'Pro' } } }] })).toEqual({
      nickname: null,
      product: { name: 'Pro' },
    });
    expect(priceOf({ data: [] })).toBeNull();
    expect(priceOf(null)).toBeNull();
    expect(amountText(2400, 'usd')).toBe('$24.00');
    expect(amountText(500, 'jpy')).toBe('¥500');
  });
});

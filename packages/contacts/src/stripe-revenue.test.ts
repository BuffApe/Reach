// @vitest-environment node
import type { Ctx } from '@buffcore/server';
import { describe, expect, it, vi } from 'vitest';
import { monthlyRevenue } from './stripe-revenue.ts';
import { simulator } from './stripe-simulator.ts';

const ctx = {} as Ctx;
const charge = (id: string, fields: object = {}) => ({
  id,
  status: 'succeeded',
  paid: true,
  amount_captured: 2000,
  amount_refunded: 0,
  currency: 'usd',
  customer: 'cus_fake',
  ...fields,
});
const page = (data: object[], has_more = false) => ({ status: 200, body: { data, has_more } });

describe('Stripe figures for the investor update', () => {
  it('paginates the UTC month and counts paying customers once, net of refunds', async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce(page([charge('a'), charge('b', { amount_refunded: 500 })], true))
      .mockResolvedValueOnce(
        page([
          charge('c', { customer: 'cus_other' }),
          charge('d', { amount_refunded: 2000 }),
          charge('e', { status: 'failed' }),
          charge('f', { paid: false }),
        ]),
      );
    expect(await monthlyRevenue(ctx, 'fixture-token', '2026-11', read)).toEqual({
      paying: 2,
      revenueCents: 5500,
    });
    const first = new URL(read.mock.calls[0]?.[1].url);
    expect(first.searchParams.get('created[gte]')).toBe(String(Date.UTC(2026, 10, 1) / 1000));
    expect(first.searchParams.get('created[lt]')).toBe(String(Date.UTC(2026, 11, 1) / 1000));
    expect(new URL(read.mock.calls[1]?.[1].url).searchParams.get('starting_after')).toBe('b');
  });

  it('refuses incomplete, malformed and mixed-currency results', async () => {
    for (const response of [
      null,
      { status: 200, body: {} },
      page([charge('a', { amount_captured: null })]),
      page([charge('b', { amount_refunded: null })]),
      page([charge('c', { currency: 'eur' })]),
      page([], true),
      page([charge('same')], true),
    ]) {
      expect(
        await monthlyRevenue(ctx, 'fixture-token', '2026-11', async () => response),
      ).toBeNull();
    }
  });

  it('the simulator answers only for its own account', async () => {
    expect(await simulator.numbers(ctx, 'not-the-simulator', '2026-11')).toBeNull();
  });
});

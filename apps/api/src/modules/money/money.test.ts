// @vitest-environment node
import type { EventDelivery } from '@buffcore/modules/events';
import type { Ctx } from '@buffcore/server';
import { creditPaidLine, settleLineRefund } from 'reach-extension';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import money, { CREDIT_JOB, creditLine, REFUND_JOB, settleRefund } from './manifest.ts';

vi.mock('reach-extension', () => ({ creditPaidLine: vi.fn(), settleLineRefund: vi.fn() }));

const ctx = {} as Ctx;
const delivery = (props: Record<string, unknown>, id = 'delivery-1') =>
  ({ id, props }) as unknown as EventDelivery;

beforeEach(() => vi.mocked(creditPaidLine).mockClear());
beforeEach(() => vi.mocked(settleLineRefund).mockClear());

describe('money: Stripe money reaching a balance', () => {
  it('runs both jobs on the worker, each on its payments event', () => {
    expect(money.key).toBe('money');
    expect(money.jobs?.map((job) => [job.name, job.on])).toEqual([
      [CREDIT_JOB, 'payments.line_paid'],
      [REFUND_JOB, 'payments.line_refunded'],
    ]);
  });

  it('credits a paid line to its account, by the line', async () => {
    await creditLine.run(
      delivery({
        accountId: 'acct-1',
        lineId: 'line-1',
        lineType: 'topup',
        amount: 2500,
        currency: 'usd',
      }),
      ctx,
    );
    expect(creditPaidLine).toHaveBeenCalledExactlyOnceWith(ctx, 'acct-1', {
      lineId: 'line-1',
      lineType: 'topup',
      amount: 2500,
      currency: 'usd',
    });
  });

  it('settles a refund once, by the delivery, with a signed amount', async () => {
    await settleRefund.run(
      delivery({ lineId: 'line-1', amount: -700, currency: 'usd' }, 'delivery-9'),
      ctx,
    );
    expect(settleLineRefund).toHaveBeenCalledExactlyOnceWith(ctx, {
      eventId: 'delivery-9',
      lineId: 'line-1',
      amount: -700,
      currency: 'usd',
    });
  });

  it('passes empty words and no money for missing or mistyped properties', async () => {
    await creditLine.run(delivery({ accountId: 7, amount: '2500' }), ctx);
    expect(creditPaidLine).toHaveBeenCalledExactlyOnceWith(ctx, '', {
      lineId: '',
      lineType: '',
      amount: 0,
      currency: '',
    });
    await settleRefund.run(delivery({}), ctx);
    expect(settleLineRefund).toHaveBeenCalledExactlyOnceWith(ctx, {
      eventId: 'delivery-1',
      lineId: '',
      amount: 0,
      currency: '',
    });
  });
});

import type { EventDelivery } from '@buffcore/modules/events';
import { defineModule, type JobDef } from '@buffcore/server';
import { creditPaidLine, settleLineRefund } from 'reach-extension';

/**
 * Money from Stripe reaching a workspace's balance (C-094, C-129). BuffCore's `payments` says a line
 * was paid (`payments.line_paid`, with its account) and that one was given back (`payments.line_refunded`,
 * a signed amount: a refund, or, negative, one that failed after it went). Reach credits and settles;
 * both are safe to run twice. A paid line credits once, by the line's own id; a refund is counted once
 * by the delivery's id, so a delivery told again changes nothing.
 */
export const CREDIT_JOB = 'money.credit_paid_line';
export const REFUND_JOB = 'money.settle_line_refund';

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const cents = (value: unknown) => (typeof value === 'number' ? value : 0);

export const creditLine: JobDef = {
  name: CREDIT_JOB,
  on: 'payments.line_paid',
  run: async (given, ctx) => {
    const { props } = given as EventDelivery;
    await creditPaidLine(ctx, text(props.accountId), {
      lineId: text(props.lineId),
      lineType: text(props.lineType),
      amount: cents(props.amount),
      currency: text(props.currency),
    });
  },
};

export const settleRefund: JobDef = {
  name: REFUND_JOB,
  on: 'payments.line_refunded',
  run: async (given, ctx) => {
    const { id, props } = given as EventDelivery;
    await settleLineRefund(ctx, {
      eventId: id,
      lineId: text(props.lineId),
      amount: cents(props.amount),
      currency: text(props.currency),
    });
  },
};

export default defineModule({
  key: 'money',
  description:
    "Takes what Stripe tells BuffCore's payments about a top-up into the workspace's balance: a paid top-up line credits its balance once (by the line's id), and a line given back takes the balance down, never below zero, settling Reach's own refund of it or recording one made in Stripe's Dashboard, or putting the money back when a refund failed. Each runs on the worker and is safe to run twice: a delivery told again changes nothing.",
  scope: 'app',
  jobs: [creditLine, settleRefund],
});

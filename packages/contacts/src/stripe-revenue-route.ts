import { route } from '@buffcore/contracts';
import { handle } from '@buffcore/server';
import { z } from 'zod';
import { callerOf } from './roles.ts';
import { providerOf } from './stripe.ts';
import { connectionOf } from './stripe-connect.ts';

export const getStripeNumbers = route({
  method: 'GET',
  path: '/v1/ext/contacts/stripe/numbers',
  name: 'get_stripe_numbers',
  query: z.object({ month: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/) }),
  response: z.object({
    numbers: z
      .object({
        paying: z.number().int().nonnegative(),
        revenueCents: z.number().int().nonnegative(),
      })
      .nullable(),
  }),
  description:
    'Read only monthly totals from the workspace’s connected Stripe account for its investor update.',
  carries: ['contact'],
  audit: 'sensitive-read',
  closedBecause: 'Financial totals are read by workspace members.',
});

export const stripeNumbersRoute = handle(getStripeNumbers, async ({ query }, ctx) => {
  const { accountId } = await callerOf(ctx);
  const connection = await connectionOf(ctx, accountId);
  const provider = providerOf(ctx);
  return {
    numbers:
      connection && provider
        ? await provider.numbers(ctx, connection.stripeToken, query.month)
        : null,
  };
});

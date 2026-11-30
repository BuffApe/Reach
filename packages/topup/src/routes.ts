import { handle } from '@buffcore/server';
import { createCheckout as openCheckout, refresh, simulate } from './checkout.ts';
import {
  checkCheckout,
  createCheckout,
  listFailedCheckouts,
  simulateCheckout,
} from './contract.ts';
import { CheckoutEntity, toCheckout } from './entity.ts';
import { may } from './rights.ts';

// Every payment adds money, which is the Owner's alone (C-125).
export const routes = [
  handle(createCheckout, async ({ body }, ctx) =>
    openCheckout(ctx, await may(ctx, 'topup.create_checkout'), body),
  ),

  handle(checkCheckout, async ({ params }, ctx) => ({
    checkout: toCheckout(await refresh(ctx, await may(ctx, 'topup.check_checkout'), params.id)),
  })),

  // The staff's (C-129): failed payments across workspaces, for Reach's money page.
  handle(listFailedCheckouts, async (_req, ctx) => ({
    items: (
      await ctx.em.find(
        CheckoutEntity,
        { status: 'failed' },
        { orderBy: { createdAt: 'desc', id: 'desc' }, limit: 500 },
      )
    ).map(({ id, accountId, amountCents, createdAt }) => ({
      id,
      accountId,
      amountCents,
      createdAt: createdAt.toISOString(),
    })),
  })),

  handle(simulateCheckout, async ({ params, body }, ctx) => {
    const { simulated, row } = await simulate(
      ctx,
      await may(ctx, 'topup.simulate_checkout'),
      params.id,
      body.outcome,
    );
    return { simulated, checkout: toCheckout(row) };
  }),
];

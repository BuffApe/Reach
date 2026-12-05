import { route, zId } from '@buffcore/contracts';
import { defaultRules } from '@buffcore/modules/rules';
import { defineExtension, handle } from '@buffcore/server';
import { z } from 'zod';

export const wallet = { cents: 200 };

export const welcomeWallet = defineExtension({
  key: 'reach',
  description:
    'An in-memory wallet for checking whether a welcome email waits and resumes after a top-up.',
  requires: { buffcore: '0.8.16' },
  reads: [],
  hosts: [],
  offers: ['reach.get_balance', 'reach.reserve_balance', 'reach.settle_balance'],
  // As `reach` does (C-135): a flow her product started may meter its sends.
  contributes: [
    defaultRules.add(
      ...['reach.reserve_balance', 'reach.settle_balance'].map((action) => ({
        action,
        who: ['machines' as const],
        do: 'run' as const,
      })),
    ),
  ],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/reach/balance',
        response: z.object({ balanceCents: z.number(), freeLeft: z.number() }),
        name: 'get_balance',
        flow: true,
        description: 'Return the balance of the test wallet in cents.',
        closedBecause: 'Test wallet.',
      }),
      async () => ({ balanceCents: wallet.cents, freeLeft: 0 }),
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/reach/balance/reserve',
        body: z.object({
          cents: z.number(),
          reference: z.string(),
          what: z.string(),
          toSelf: z.boolean(),
        }),
        response: z.discriminatedUnion('status', [
          z.object({
            status: z.literal('reserved'),
            reservationId: zId,
            heldCents: z.number(),
            balanceCents: z.number(),
          }),
          z.object({
            status: z.literal('short'),
            balanceCents: z.number(),
            neededCents: z.number(),
          }),
        ]),
        name: 'reserve_balance',
        flow: true,
        description: 'Reserve the cost in the test wallet or report a shortfall.',
        action: { risk: 'low' },
        closedBecause: 'Test wallet.',
      }),
      async ({ body }) =>
        wallet.cents >= body.cents
          ? {
              status: 'reserved' as const,
              reservationId: '01928c6e-0000-7000-8000-0000000000b1',
              heldCents: body.cents,
              balanceCents: wallet.cents,
            }
          : {
              status: 'short' as const,
              balanceCents: wallet.cents,
              neededCents: body.cents - wallet.cents,
            },
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/reach/balance/settle',
        body: z.record(z.string(), z.unknown()),
        response: z.object({ drawnCents: z.number(), balanceCents: z.number() }),
        name: 'settle_balance',
        flow: true,
        description: 'Acknowledge the settlement of a held send in the test wallet.',
        action: { risk: 'low' },
        closedBecause: 'Test wallet.',
      }),
      async () => ({ drawnCents: 0, balanceCents: wallet.cents }),
    ),
  ],
});

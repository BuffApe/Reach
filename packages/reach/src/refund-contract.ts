import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

/**
 * Give money back to the card a top-up was paid with (C-129). Staff only: Reach's operators, in the
 * console, and only the Owner role. Each press carries its own key, and a retry sends the same one.
 */
export const refundTopup = route({
  method: 'POST',
  path: '/v1/ext/reach/admin/topups/:topupId/refund',
  params: z.object({ topupId: zId }),
  body: z.object({
    /** This press's own key: a retry after Stripe didn't answer sends the same one, so it can't go twice. */
    key: z.string().trim().min(8).max(100),
    /** What to give back, in cents: at most what is left of the top-up and of the workspace's balance. */
    cents: z.number().int().min(1).max(10_000_000),
    /**
     * What staff say it is for; the audit keeps it with who and when. A new press needs one, since a refund can't be
     * undone (400 without); a retry is the press already held, with its own reason, so it may send none.
     */
    reason: z.string().trim().max(500).default(''),
  }),
  response: z.discriminatedUnion('status', [
    z.object({
      status: z.literal('refunded'),
      refundedCents: z.number().int(),
      balanceCents: z.number().int(),
    }),
    z.object({
      status: z.literal('refused'),
      why: z.enum(['already-refunded', 'disputed']),
      balanceCents: z.number().int(),
    }),
    z.object({
      status: z.literal('unavailable'),
      /** Stripe didn't answer: the same press may be tried again, unless it no longer fits. */
      canRetry: z.boolean(),
      balanceCents: z.number().int(),
    }),
    z.object({
      status: z.literal('too-much'),
      mostCents: z.number().int(),
      balanceCents: z.number().int(),
    }),
  ]),
  roles: ['owner'],
  action: { risk: 'high' },
  name: 'refund_topup',
  description:
    "Give back part or all of a paid top-up to the card it was paid with, through Stripe, once for each press (the press's own key; asking again with it never gives it twice). The most it gives back is what is left of the top-up and of the workspace's balance, less what other refunds waiting on Stripe already hold, so a balance never goes below zero. Answers refunded (what left the balance), refused (already refunded, or disputed: nothing changed), unavailable (Stripe didn't answer: it may have gone, so only the same press can be tried again, while it still fits) or too-much (with the most that can go back). For Reach's operators with the Owner role.",
  closedBecause: "Reach's operators' console only; machines and the AI never give money back",
});

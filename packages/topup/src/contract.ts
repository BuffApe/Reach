import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { REFERENCE, RETURN_PATH, STATUSES } from './vocabulary.ts';

/** A payment as the asking package reads it. */
export const checkout = z.object({
  id: zId,
  status: z.enum(STATUSES),
  /** In cents, US dollars. */
  amountCents: z.number().int(),
  /** What it is for: the asking package's own key. */
  reference: z.string(),
  createdAt: z.iso.datetime(),
});

export const createCheckout = route({
  method: 'POST',
  path: '/v1/ext/topup/checkouts',
  body: z.object({
    amountCents: z.number().int().min(50).max(1_000_000),
    /** What it is for, in the asking package's own key (`reach.topup`). */
    reference: z.string().regex(REFERENCE),
    /** Where the provider sends the person back: a path in the app, never another site. */
    returnPath: z.string().regex(RETURN_PATH).max(200),
  }),
  response: z.discriminatedUnion('status', [
    z.object({ status: z.literal('created'), checkout, url: z.string() }),
    z.object({ status: z.literal('unavailable') }),
  ]),
  name: 'create_checkout',
  action: { risk: 'high' },
  description:
    "Open a payment for an amount in cents and what it is for, to be made on the payment provider's own page. Answers the checkout and the address of that page to send the person to, or unavailable, with nothing charged, when payments are off here.",
  closedBecause:
    'Other packages open a payment by key for a signed-in member; the AI and machines never do',
});

export const checkCheckout = route({
  method: 'POST',
  path: '/v1/ext/topup/checkouts/:id/check',
  params: z.object({ id: zId }),
  body: z.object({}),
  response: z.object({ checkout }),
  name: 'check_checkout',
  action: { risk: 'low' },
  description:
    "Ask the payment provider how one of the workspace's payments stands and keep what it says: open while it waits, paid, or failed. Safe to ask again and again. Answers 404 for a payment that is not the workspace's.",
  closedBecause: 'Other packages ask how a payment went by key; the AI and machines never do',
});

/**
 * The payments that failed, across workspaces, for the staff's money page (C-129). Only an id, whose
 * it is, how much and when: never a card, and no reason (the provider's decline code isn't kept here).
 */
export const listFailedCheckouts = route({
  method: 'GET',
  path: '/v1/ext/topup/admin/checkouts/failed',
  response: z.object({
    items: z.array(
      z.object({
        id: zId,
        accountId: zId,
        amountCents: z.number().int(),
        createdAt: z.iso.datetime(),
      }),
    ),
  }),
  roles: ['owner'],
  name: 'list_failed_checkouts',
  description:
    "List the payments that failed, newest first, up to 500, across workspaces: its id, the workspace's id, the amount in cents and when it was opened. For Reach's operators, to show failed top-ups beside the paid ones; only reads.",
  closedBecause: "Reach's operators' console only; machines and the AI do not reach it",
});

export const simulateCheckout = route({
  method: 'POST',
  path: '/v1/ext/topup/checkouts/:id/simulate',
  params: z.object({ id: zId }),
  body: z.object({ outcome: z.enum(['paid', 'failed']) }),
  response: z.object({ simulated: z.boolean(), checkout }),
  name: 'simulate_checkout',
  description:
    "Decide how a simulated payment goes, in development and tests: paid or failed, before the app asks. Answers whether it was told (simulated); a real provider's payment, or one already settled, is never changed.",
  closedBecause: 'A development tool for the simulator; the AI and machines never use it',
});

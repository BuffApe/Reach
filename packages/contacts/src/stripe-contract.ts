import { route } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';

/** Her Stripe account as the screen shows it: its name, when Reach connected it and when it last read it. Never the token. */
export const stripeConnection = z.object({
  account: z.string(),
  connectedAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
});

/**
 * How her payments start flows (C-136), once she is connected: read every 5 minutes, or a connection
 * Stripe won't list events for; the last payment read (its amount in its currency's smallest unit) and
 * when Reach last read her events.
 */
export const stripePayments = z.object({
  state: z.enum(['reading', 'unreadable']),
  last: z
    .object({
      plan: z.string(),
      amount: z.number().int(),
      currency: z.string(),
      who: z.string(),
      at: z.iso.datetime(),
    })
    .nullable(),
  readAt: z.iso.datetime().nullable(),
});

export const getStripe = route({
  method: 'GET',
  path: '/v1/ext/contacts/stripe',
  response: z.object({
    /** Whether Stripe can be connected here at all. */
    available: z.boolean(),
    connection: stripeConnection.nullable(),
    payments: stripePayments.nullable(),
  }),
  name: 'get_stripe',
  audit: 'sensitive-read',
  carries: ['contact'],
  description:
    "Read where her Stripe account stands: whether Stripe can be connected here, and, once it is, her account's name and when Reach connected it and last read her customers, and how her payments start flows (C-136): read every 5 minutes or unreadable (she connects again), the last payment read with its plan, amount, currency and who paid, and when Reach last read her events. Never the token. Use it for the Stripe screen.",
  closedBecause: CLOSED,
});

export const beginStripe = route({
  method: 'POST',
  path: '/v1/ext/contacts/stripe/begin',
  body: z.object({}),
  response: z.object({
    /** `started`: go to Stripe's own page at `url`; `connected`: it already is; `unavailable`: Stripe cannot be connected here. */
    status: z.enum(['started', 'connected', 'unavailable']),
    url: z.string().optional(),
  }),
  name: 'begin_stripe',
  action: { risk: 'low' },
  description:
    "Start connecting her Stripe account, read only: answers Stripe's own page to send her to, where she signs in and picks her account. Reach never sees her Stripe password or any card. Nothing is read until she comes back. Use it when the owner taps Connect Stripe.",
  closedBecause: CLOSED,
});

export const returnStripe = route({
  method: 'POST',
  path: '/v1/ext/contacts/stripe/return',
  body: z.object({
    /** What Stripe sent her back with: the code that gives Reach her account, and the state Reach sent. */
    code: z.string().min(1).max(500).optional(),
    state: z.string().min(1).max(1000).optional(),
    /** Set when she said no on Stripe's page, or Stripe could not go on (`access_denied` is no). */
    error: z.string().min(1).max(200).optional(),
  }),
  response: z.object({
    status: z.enum(['connected', 'declined', 'failed']),
    connection: stripeConnection.nullable(),
  }),
  name: 'return_stripe',
  action: { risk: 'low' },
  description:
    'Take her back from Stripe: the state must be the one Reach sent her from this workspace, and still good, and the code is traded for her account. Connected keeps only her account and its token, sealed. Declined and failed keep nothing. Coming back again once connected changes nothing. Use it when her browser returns from Stripe.',
  closedBecause: CLOSED,
});

export const stopStripe = route({
  method: 'DELETE',
  path: '/v1/ext/contacts/stripe',
  response: z.object({
    /** `disconnected`: Reach's access is gone at Stripe and its token deleted; `failed`: Stripe did not answer, so nothing changed. */
    status: z.enum(['disconnected', 'failed']),
    account: z.string().nullable(),
    /** How many people from Stripe are in her list: they stay. */
    kept: z.number().int().nonnegative(),
  }),
  name: 'stop_stripe',
  action: { risk: 'low' },
  description:
    "Disconnect her Stripe account: Reach's access is removed at Stripe and its token deleted, and nothing more is read. People already brought in stay, with Stripe as their source. If Stripe does not answer, nothing changes and she can try again.",
  closedBecause: CLOSED,
});

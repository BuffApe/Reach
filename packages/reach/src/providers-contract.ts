import { route } from '@buffcore/contracts';
import { STATUS_STATES } from '@buffcore/contracts/ops';
import { z } from 'zod';

/** What Reach depends on: mail out (C-096), mail in (C-098), payments (C-094) and the AI. */
export const PROVIDER_KINDS = ['email-out', 'email-in', 'payments', 'ai'] as const;

/**
 * One service Reach depends on, as its Owners read it (C-131). The state is Status's own word for
 * it (`off` for a service that isn't set up), the service is named as its own, and the times are
 * ISO. There is no field for a key or a token: none is ever read into the answer.
 */
export const providerRow = z.object({
  kind: z.enum(PROVIDER_KINDS),
  /** The service in use, by its own name; none until it is set up. */
  provider: z.string().optional(),
  mode: z.enum(['test', 'live']).optional(),
  status: z.enum(STATUS_STATES),
  /** The last email sent or received, Stripe event read or AI call that worked. */
  lastSuccess: z.iso.datetime().optional(),
  /**
   * What Status heard of it in its 15 minutes (CONSOLE-11): messages, AI calls or mail in, how many
   * failed or were refused, and for mail in when the hook last heard anything. None while quiet.
   */
  heard: z
    .object({
      total: z.number().int(),
      failed: z.number().int(),
      at: z.iso.datetime().optional(),
    })
    .optional(),
});

/**
 * The services Reach depends on, for its Owners: each one's state from BuffCore's own Status answer
 * (email out, the AI and Payments by BuffCore's rule; Email in is Reach's line on that same
 * answer), the service in use, test or live, and when it last worked, and the server's mail settings
 * (C-139). It only reads and sends nothing; no key or token is in the answer.
 */
export const getProviders = route({
  method: 'GET',
  path: '/v1/ext/reach/admin/providers',
  response: z.object({
    rows: z.array(providerRow),
    /** When Status was read, so "1 minute ago" counts from it. */
    checkedAt: z.iso.datetime(),
    /**
     * The server's mail settings, as its host set them (C-139): whether every email carries "Sent
     * with BuffApe Reach", and the shared domain, said as development's own when the host set none.
     */
    mail: z.object({
      footer: z.boolean(),
      sharedDomain: z.string(),
      devDefault: z.boolean().optional(),
    }),
  }),
  roles: ['owner'],
  name: 'get_providers',
  description:
    "Show the services Reach depends on (email out, email in, payments and the AI): each one's state from Operations › Status (healthy, degraded, down, unknown, or off while not set up), the service in use, whether it runs in test or live mode, and when it last worked; and the server's mail settings (the footer on or off, and the shared domain). For Reach's operators, to know a service has failed before founders write in; it only reads, and never returns a key or a token.",
  closedBecause: "Reach's operators' console only; machines and the AI do not reach it",
});

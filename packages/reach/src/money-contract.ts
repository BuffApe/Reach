import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { PERIODS } from './zone.ts';

export { OPERATIONS_ZONE, PERIODS, type Period } from './zone.ts';

const int = z.number().int();
const at = z.iso.datetime();

/**
 * One top-up as Reach's staff read it (C-129): a paid or failed payment, who paid, what went back of
 * it and the balance now. Cents in US dollars; times are ISO. Never a card or a key.
 */
export const topupRow = z.object({
  /** A paid one's id is its payments line; a refund is asked for it by this id. */
  id: z.string(),
  workspaceId: zId,
  workspace: z.string(),
  /** The owner who paid: whose card a refund goes back to. */
  owner: z.string(),
  amountCents: int,
  status: z.enum(['paid', 'failed']),
  at,
  /** Stripe's fee on a paid one at its standard US rate (2.9% and 30¢), which it keeps on a refund. */
  feeCents: int,
  /** What went back so far, when it last did, and by whom: null for Stripe's Dashboard. */
  refundedCents: int,
  refundedAt: at.optional(),
  refundedBy: z.string().nullable().optional(),
  /** What went back from outside Reach beyond what the balance held: the rest, which Reach paid. */
  beyondCents: int.optional(),
  /** A press Stripe hasn't answered: its key (a retry sends the same), amount, when and who. */
  waiting: z.object({ key: z.string(), cents: int, at, by: z.string() }).optional(),
  /** A refund that went, then failed: the money is back in the balance. */
  refundFailed: z.object({ cents: int, at, by: z.string() }).optional(),
  /** What is left of the workspace's balance now. */
  balanceCents: int,
  /** What its other presses, waiting on Stripe, hold from that balance until Stripe answers. */
  heldCents: int,
});

/** A period's numbers: what was paid and given back, what sends cost Reach, and the markup earned. */
export const moneyTotals = z.object({
  paid: int,
  paidCents: int,
  refundedCents: int,
  chargedCents: int,
  costCents: int,
  markupCents: int,
});

/**
 * Every top-up across workspaces (or one workspace's, with `accountId`, for its Money tab) with its
 * state and refunds, and a period's totals, its days counted in the one named zone. Reach's staff
 * only. The owners' names are contact data: the read is audited.
 */
export const listTopups = route({
  method: 'GET',
  path: '/v1/ext/reach/admin/topups',
  query: z.object({
    period: z.enum(PERIODS).default('month'),
    /** One workspace's own top-ups, from the first, whatever the period. */
    accountId: zId.optional(),
  }),
  response: z.object({
    /** The zone every day and time on the page is in, and the period's first moment and its end. */
    timeZone: z.string(),
    range: z.object({ from: at, to: at }),
    /** When the list was read, so "yesterday" counts from it. */
    readAt: at,
    totals: moneyTotals,
    items: z.array(topupRow),
  }),
  roles: ['owner'],
  name: 'list_topups',
  description:
    "List the top-ups of every workspace on Reach, newest first, for a period (this month, the last 7 days or last month, its days counted in Eastern Time): who paid, whether it is paid or failed, what went back of it by whom, a refund Stripe hasn't answered with its key, a refund that failed, the workspace's balance and what its waiting refunds hold of it; and the period's totals (top-ups paid, given back, what sends cost Reach and the markup earned). With accountId it lists that workspace's own top-ups, from the first. For Reach's operators; the read is audited as contact data.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: "Reach's operators' console only; machines and the AI do not reach it",
});

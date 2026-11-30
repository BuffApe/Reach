import type { listTopups } from 'reach-extension/contract';
import type { z } from 'zod';
import type { TopupRow } from './money.ts';

type Item = z.infer<typeof listTopups.response>['items'][number];

/** Stripe's receipt page, in a tab of its own, for a row that has one. */
export const openReceipt = (url: string) => window.open(url, '_blank', 'noopener');

/**
 * A top-up as the route says it, as the views read it. Only what the route knows is set: Stripe's
 * receipt page and its decline reason aren't kept anywhere Reach can read, so a row has neither.
 */
export const toRow = (item: Item): TopupRow => ({
  id: item.id,
  workspaceId: item.workspaceId,
  workspace: item.workspace,
  owner: item.owner,
  amountCents: item.amountCents,
  status: item.status,
  at: item.at,
  feeCents: item.feeCents,
  refundedCents: item.refundedCents,
  balanceCents: item.balanceCents,
  heldCents: item.heldCents,
  ...(item.refundedAt ? { refundedAt: item.refundedAt } : {}),
  ...(item.refundedBy !== undefined ? { refundedBy: item.refundedBy } : {}),
  ...(item.beyondCents ? { beyondCents: item.beyondCents } : {}),
  ...(item.waiting ? { waiting: item.waiting } : {}),
  ...(item.refundFailed ? { refundFailed: item.refundFailed } : {}),
});

import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { PROVIDERS, STATUSES } from './vocabulary.ts';

/**
 * One payment a workspace was asked to make: an amount in cents (US dollars), what it is for (the
 * asking package's own key), who takes it, and how it stands. The card is typed on the provider's
 * own page, so nothing about it is ever here. Rows are never edited but to settle them.
 */
export const CheckoutEntity = defineEntity({
  name: 'TopupCheckout',
  tableName: 'topup_checkout',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    amountCents: p.integer(),
    reference: p.text(),
    provider: p.enum(PROVIDERS),
    /** The provider's own id for it (a session), once it has one. */
    providerId: p.text().nullable(),
    status: p.enum(STATUSES).default('open'),
    createdAt: p.datetime().onCreate(() => new Date()),
    /** When it was paid or given up on; null while it is open. */
    settledAt: p.datetime().nullable(),
  },
});

export type Checkout = InferEntity<typeof CheckoutEntity>;

/** A checkout as the contract shows it. */
export const toCheckout = (row: Checkout) => ({
  id: row.id,
  status: row.status,
  amountCents: row.amountCents,
  reference: row.reference,
  createdAt: row.createdAt.toISOString(),
});

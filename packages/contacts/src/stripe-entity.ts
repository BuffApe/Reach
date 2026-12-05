import {
  defineEntity,
  EncryptedText,
  type InferEntity,
  markSensitive,
  p,
  primaryId,
} from '@buffcore/db';

/**
 * Her Stripe account as Reach keeps it (C-110), one row for each workspace: its id and name at
 * Stripe, the token Reach reads her customers with, and when it was connected and last read. The
 * token is kept sealed with BuffCore's encryption key and marked sensitive: it is never shown, logged
 * or exported, and disconnecting deletes the row.
 */
export const StripeConnectionEntity = defineEntity({
  name: 'ContactsStripeConnection',
  tableName: 'contacts_stripe_connection',
  uniques: [{ name: 'contacts_stripe_connection_account_id_unique', properties: ['accountId'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid(),
    /** Stripe's own id for her account. */
    stripeAccountId: p.text(),
    /** Her account's name at Stripe, as the screen says it. */
    name: p.text().default(''),
    stripeToken: p.type(EncryptedText),
    connectedAt: p.datetime(),
    readAt: p.datetime().nullable(),
    /**
     * Her account's new events, read every 5 minutes (C-136): the last one read, when it happened at
     * Stripe (the next read starts there), and when Reach read it.
     */
    lastEventId: p.text().nullable(),
    lastEventAt: p.datetime().nullable(),
    eventsReadAt: p.datetime().nullable(),
    /** The last payment read, as the screen says it: its plan, amount and currency, and who paid. */
    lastPayment: p.json<LastPayment>().nullable(),
    /** Stripe refused to list her events with this connection: she connects again. */
    paymentsRefused: p.boolean().default(false),
  },
});

/** A payment as the Stripe page says it, its amount in its currency's smallest unit. */
export interface LastPayment {
  plan: string;
  amount: number;
  currency: string;
  who: string;
  at: string;
  /** The person who paid, so forgetting them clears this payment (`forget-delete.ts`); none before C-137. */
  personId?: string;
}
// The token is the key to her customers' names and emails, so it carries the same mark: it is redacted
// by this name in every log and error report (`contact` is the kind the grant already holds).
markSensitive('ContactsStripeConnection', { stripeToken: 'contact' });

export type StripeConnection = InferEntity<typeof StripeConnectionEntity>;

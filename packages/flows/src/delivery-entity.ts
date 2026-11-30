import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { DELIVERY_STATUSES, OUTCOMES } from './update-vocabulary.ts';
import { CHANNELS } from './vocabulary.ts';

/**
 * One person's copy of an update (C-015): one row for each person and update, unique, so a send is never
 * repeated: a retry, a re-run of the worker or a second tap finds the row and sees what already happened.
 * `lineId` is the line it goes from (the update's own), `scheduledAt` when it is to go (their 10 am, or now;
 * it moves to the morning when their quiet hours hold it, or to the next try while the provider is down),
 * `messageId` is `channels`' own record of the email once it has gone, and `cost` is what it cost in thousandths
 * of a cent (the price's own unit), kept when it went.
 */
export const UpdateDeliveryEntity = defineEntity({
  name: 'FlowsUpdateDelivery',
  tableName: 'flows_update_delivery',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    updateId: p.uuid().index(),
    contactId: p.uuid(),
    lineId: p.uuid(),
    channel: p.enum(CHANNELS),
    scheduledAt: p.datetime(),
    status: p.enum(DELIVERY_STATUSES),
    messageId: p.uuid().nullable(),
    cost: p.integer().default(0),
    /** How many times the provider has been tried and was down. */
    attempts: p.integer().default(0),
    /** When the first try failed: it keeps trying for a day from here. */
    firstFailedAt: p.datetime().nullable(),
    /** What became of the email, from `channels`' message status (C-016): none until it is known. */
    outcome: p.enum(OUTCOMES).nullable(),
    /** The person wrote back to the line after it went (C-016). */
    replied: p.boolean().default(false),
    createdAt: p.datetime(),
  },
  uniques: [
    {
      name: 'flows_update_delivery_update_id_contact_id_unique',
      properties: ['updateId', 'contactId'],
    },
  ],
});

export type UpdateDelivery = InferEntity<typeof UpdateDeliveryEntity>;

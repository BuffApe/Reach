import { defineEntity, type InferEntity, markSensitive, p, primaryId } from '@buffcore/db';
import { WAITLIST_REASONS } from './waitlist-rank.ts';

export const WaitlistEntity = defineEntity({
  name: 'FlowsWaitlist',
  tableName: 'flows_waitlist',
  properties: {
    id: primaryId(),
    accountId: p.uuid().unique(),
    slug: p.text().unique(),
    open: p.boolean(),
    opened: p.boolean(),
    business: p.text(),
    product: p.text(),
    pitch: p.text(),
    reward: p.text(),
    moveByFriends: p.boolean(),
    capAt250: p.boolean(),
    milestones: p.json<Record<string, string>>(),
    revision: p.integer(),
  },
});

export const WaitlistEntryEntity = defineEntity({
  name: 'FlowsWaitlistEntry',
  tableName: 'flows_waitlist_entry',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    email: p.text(),
    locale: p.text(),
    joinedAt: p.datetime(),
    reward: p.text(),
    device: p.text().nullable(),
    reason: p.enum(WAITLIST_REASONS).nullable(),
    referrerId: p.uuid().nullable(),
    referral: p.uuid().unique(),
    receipt: p.uuid().unique(),
    confirmation: p.uuid().unique(),
    confirmedAt: p.datetime().nullable(),
    position: p.integer().nullable(),
    friends: p.integer(),
    placesMoved: p.integer(),
    mailVersion: p.integer(),
    mailPending: p.boolean(),
    mailedAt: p.datetime().nullable(),
    inviteBatch: p.uuid().nullable().index(),
    inviteToken: p.uuid().nullable().unique(),
    invitedAt: p.datetime().nullable(),
    /** The person an accepted invite signed up (C-035). */
    contactId: p.uuid().nullable(),
    /** The first name they gave beside their email, empty when they gave none (C-136). */
    firstName: p.text().default(''),
    /** The person their confirmation made or matched in her list (C-136). */
    personId: p.uuid().nullable(),
  },
  uniques: [
    { name: 'flows_waitlist_entry_account_email_unique', properties: ['accountId', 'email'] },
  ],
  indexes: [
    { name: 'flows_waitlist_entry_line_index', properties: ['accountId', 'position'] },
    { name: 'flows_waitlist_entry_joined_index', properties: ['accountId', 'joinedAt'] },
  ],
});

markSensitive('FlowsWaitlistEntry', {
  email: 'contact',
  firstName: 'contact',
  confirmation: 'contact',
  inviteToken: 'contact',
  receipt: 'contact',
});

export type Waitlist = InferEntity<typeof WaitlistEntity>;
export type WaitlistEntry = InferEntity<typeof WaitlistEntryEntity>;

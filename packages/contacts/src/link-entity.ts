import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';

/**
 * The link in an email's footer, or in a double opt-in email (C-064): one for each person and message.
 * Only the token's hash is kept, so the token reaches no query, log or row; it is random, never a
 * person's ID. `message` is the message it came from (data, never a sentence) and `business` the
 * name its sender knew the business by. `confirms` are the topics a double opt-in link says yes to;
 * a footer's link has none. `usedAt` is when the person confirmed with it.
 */
export const PreferenceTokenEntity = defineEntity({
  name: 'ContactsPreferenceToken',
  tableName: 'contacts_preference_token',
  uniques: [{ name: 'contacts_preference_token_token_hash_unique', properties: ['tokenHash'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    contactId: p.uuid().index(),
    tokenHash: p.text(),
    message: p.text().default(''),
    business: p.text().default(''),
    confirms: p.json<string[]>(),
    expiresAt: p.datetime(),
    usedAt: p.datetime().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export type PreferenceToken = InferEntity<typeof PreferenceTokenEntity>;

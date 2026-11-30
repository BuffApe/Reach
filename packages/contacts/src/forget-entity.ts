import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { FORGET_STATES } from './forget-states.ts';

/**
 * One request to forget one person (C-042), kept here until BuffCore's privacy module lets an
 * extension add the `contact` subject (then its own request row replaces this one). `contactId` is
 * the person while they are kept; once the forget has run it is gone, and what is left says that a
 * forget happened and how much it removed, with no name. `removed` is each package's count of what
 * it erased (`Holds`' keys), and `copies` how many ready copies ended with it.
 */
export const ForgetEntity = defineEntity({
  name: 'ContactsForget',
  tableName: 'contacts_forget',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    contactId: p.uuid().nullable().index(),
    /** The member who asked: the team sees who, never whom, once it has run. */
    askedBy: p.uuid(),
    askedAt: p.datetime(),
    holdUntil: p.datetime(),
    status: p.enum(FORGET_STATES).default('waiting'),
    endedAt: p.datetime().nullable(),
    removed: p.json<Record<string, number>>().nullable(),
    copies: p.integer().default(0),
  },
});

/**
 * What stops a forgotten person being messaged again: one one-way code of each address they held
 * and the day it was kept, never the address. It can only match an address it is given, which is how
 * a file, a form or an event that brings the address back is turned away.
 */
export const KeptEntity = defineEntity({
  name: 'ContactsKept',
  tableName: 'contacts_kept',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    code: p.text(),
    keptAt: p.datetime(),
  },
  uniques: [{ name: 'contacts_kept_account_id_code_unique', properties: ['accountId', 'code'] }],
});

export type Forget = InferEntity<typeof ForgetEntity>;

import { defineEntity, type InferEntity, markSensitive, p, primaryId } from '@buffcore/db';
import { DEVICES } from './vocabulary.ts';

/** Someone an email goes to: the address, and the person in `contacts` it is, when it is one. */
export interface Recipient {
  address: string;
  personId: string | null;
  /** Their name as she saw it when she chose them (display only). */
  name: string | null;
}

/** A file on a draft: its name, kind of type and size. Its bytes stay where the app put them. */
export interface DraftFile {
  id: string;
  name: string;
  bytes: number;
}

/**
 * An email being written (C-111): one row for each, kept as the member types so a draft started on
 * the phone is finished on the computer. `threadId` is the conversation it answers (none for a new
 * email) and `forwardOf` the one it sends on. It is the author's alone, until it is sent. `sendAt`
 * is "Send later" and `remindAt` the reminder, each a moment (UTC).
 */
export const DraftEntity = defineEntity({
  name: 'ConversationsDraft',
  tableName: 'conversations_draft',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    authorId: p.uuid().index(),
    threadId: p.uuid().nullable(),
    forwardOf: p.uuid().nullable(),
    lineId: p.uuid().nullable(),
    to: p.json<Recipient[]>(),
    cc: p.json<Recipient[]>(),
    bcc: p.json<Recipient[]>(),
    subject: p.text().default(''),
    body: p.text().default(''),
    files: p.json<DraftFile[]>(),
    startedOn: p.enum(DEVICES).default('computer'),
    sendAt: p.datetime().nullable(),
    remindAt: p.datetime().nullable(),
    updatedAt: p.datetime(),
  },
});
markSensitive('ConversationsDraft', {
  to: 'contact',
  cc: 'contact',
  bcc: 'contact',
  subject: 'content',
  body: 'content',
});

export type Draft = InferEntity<typeof DraftEntity>;

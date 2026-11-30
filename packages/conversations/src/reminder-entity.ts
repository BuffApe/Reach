import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { REMINDER_STATUSES } from './vocabulary.ts';

/**
 * "Remind me if no reply" (C-116): one row for each conversation an email she sent went to. It
 * watches that email (`itemId`) for its writer (`memberId`); the rows of one send share a `groupId`,
 * so a reply from anyone on the To line ends all of them. `dueAt` is when the worker looks (a moment,
 * UTC); `doneAt` is when it stopped waiting: it came back, someone replied, or she cancelled it.
 */
export const ReminderEntity = defineEntity({
  name: 'ConversationsReminder',
  tableName: 'conversations_reminder',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    threadId: p.uuid().index(),
    memberId: p.uuid().index(),
    itemId: p.uuid(),
    groupId: p.uuid().index(),
    dueAt: p.datetime(),
    status: p.enum(REMINDER_STATUSES).default('waiting'),
    doneAt: p.datetime().nullable(),
  },
});

export type Reminder = InferEntity<typeof ReminderEntity>;

import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import type { RunData } from './run-data.ts';
import { SEND_STATUSES } from './send-vocabulary.ts';

export { SEND_STATUSES, type SendStatus } from './send-vocabulary.ts';

/**
 * One email her product asked Reach to send with its key (C-137): the workspace, the key (its source in
 * `contacts`) and who made it, its own key for retries, the template and the version in use then, the
 * person, the data, what came of it (the message `channels` sent, or why not) and when. Kept 30 days,
 * then deleted; exported and deleted with the account, and gone with the person when they are forgotten.
 */
export const SendRequestEntity = defineEntity({
  name: 'FlowsSendRequest',
  tableName: 'flows_send_request',
  // The same key for retries is looked up in its workspace (24 hours count; the row is kept 30 days).
  indexes: [
    { name: 'flows_send_request_idempotency_index', properties: ['accountId', 'idempotencyKey'] },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    sourceId: p.uuid(),
    /** Who made the key; none for a key made before C-137. */
    keyBy: p.uuid().nullable(),
    idempotencyKey: p.text(),
    templateId: p.uuid().index(),
    version: p.integer(),
    personId: p.uuid().index(),
    data: p.json<RunData>(),
    status: p.enum(SEND_STATUSES),
    /** Why it is held or skipped, as a run's step says it: a reason and the few words of its sentence. */
    reason: p.text().nullable(),
    detail: p.json<Record<string, string>>().nullable(),
    messageId: p.uuid().nullable(),
    /** When the worker tries it next; none once it is sent, skipped or given up. */
    nextAt: p.datetime().nullable().index(),
    createdAt: p.datetime().index(),
    sentAt: p.datetime().nullable(),
  },
});

export type SendRequest = InferEntity<typeof SendRequestEntity>;

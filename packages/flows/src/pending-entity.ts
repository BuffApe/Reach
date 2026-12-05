import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';

/** What waits for the worker: an event her product sent, or a run to wake. */
export const PENDING_KINDS = ['event', 'wake'] as const;

/**
 * Work a request hands the worker (C-135). A request, and the jobs it queues, can't start a flow her
 * product owns, so the events route only records the event here (`event`), and a run of such a flow
 * woken from a request or a member's job is put here too (`wake`). The worker's own job takes them
 * within seconds and starts or wakes the runs, as the product. A row is gone once taken. `person_id`
 * is whom an event is about, so forgetting a person takes theirs.
 */
export const PendingEntity = defineEntity({
  name: 'FlowsPending',
  tableName: 'flows_pending',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    kind: p.enum(PENDING_KINDS),
    personId: p.uuid().nullable().index(),
    payload: p.json<Record<string, unknown>>(),
    createdAt: p.datetime(),
  },
});

export type Pending = InferEntity<typeof PendingEntity>;

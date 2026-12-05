// For tests: a flow that was never turned on, and the worker's own job taking what requests recorded
// (C-135), as the worker does every minute.
import { drainJobs } from '@buffcore/modules/testing';
import { type App, enqueue } from '@buffcore/server';
import { RunEntity } from '../flow-entity.ts';
import type { Wake } from '../flow-queue.ts';
import { PendingEntity } from '../pending-entity.ts';
import { TAKE_NOW } from '../take-pending.ts';

/** A flow's activation before it was ever turned on. */
export const NOT_ACTIVATED = {
  activationId: null,
  activatedBy: null,
  activatedAt: null,
  allowedKeys: null,
  editedAt: null,
} as const;

/**
 * Run the worker's own job now, queued by the system as the worker's schedule queues it, then every
 * job it queues: the events her product sent start their runs, and handed-on runs go on.
 */
export async function takeNow(app: App, options: { timeoutMs?: number } = {}) {
  await drainJobs(app, options);
  // The one-off take: the scheduled one, under a test's frozen clock, would always be due again.
  await enqueue(app.ctx(), TAKE_NOW, {}, { key: `now-${Date.now()}-${Math.random()}` });
  await drainJobs(app, options);
}

/**
 * A run's next go, now, on the worker as the system queues it (a product-started run goes on only
 * there), then every job it queues and what requests recorded.
 */
export async function wakeNow(app: App, wake: Wake) {
  // Handed on as a request hands it on, so the worker's take queues it as `flows`'s own job.
  const em = app.orm.em.fork();
  const run = await em.findOneOrFail(RunEntity, { id: wake.run });
  em.create(PendingEntity, {
    accountId: run.accountId,
    kind: 'wake',
    personId: null,
    payload: { ...wake },
    createdAt: new Date(),
  });
  await em.flush();
  await takeNow(app);
}

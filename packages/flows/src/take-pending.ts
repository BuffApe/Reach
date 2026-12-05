import type { Ctx, JobDef } from '@buffcore/server';
import { RunEntity } from './flow-entity.ts';
import { queueRun, wakePayload } from './flow-queue.ts';
import type { PENDING_KINDS } from './pending-entity.ts';
import { sendDue } from './send-job.ts';
import { startFromEvent } from './trigger-event.ts';

/** The worker's own job that takes what requests recorded (C-135), every minute. */
export const TAKE_JOB = 'flows.take_pending';

/** How many it takes in one go; the next tick takes the rest. */
const AT_ONCE = 200;

interface Row {
  id: string;
  account_id: string;
  kind: (typeof PENDING_KINDS)[number];
  person_id: string | null;
  payload: Record<string, unknown>;
  created_at: Date;
}

/** An event as it was recorded, back as `startFromEvent` takes it. */
function eventOf(row: Row) {
  const p = row.payload;
  return {
    accountId: row.account_id,
    personId: row.person_id ?? '',
    name: String(p.name),
    eventId: String(p.eventId),
    created: p.created === true,
    at: new Date(String(p.at)),
    properties: (p.properties ?? {}) as Record<string, string | number | boolean>,
    received: new Date(row.created_at),
    origin: typeof p.origin === 'string' ? p.origin : 'product',
  };
}

/**
 * Take what waits, oldest first, as the worker's own job (queued by the system, never by a request):
 * start the runs each event starts, with its properties, and wake each run handed on. What it takes is
 * gone in the same write, so a failure leaves it for the next try and nothing is taken twice.
 */
export async function takePending(ctx: Ctx) {
  const rows = await ctx.em.execute<Row[]>(
    `delete from "flows_pending" where "id" in (
       select "id" from "flows_pending" order by "created_at", "id" limit ? for update skip locked)
     returning "id", "account_id", "kind", "person_id", "payload", "created_at"`,
    [AT_ONCE],
  );
  // `returning` gives them in no order: oldest first, as they were recorded (IDs are time-ordered).
  for (const row of [...rows].sort((a, b) => a.id.localeCompare(b.id))) {
    if (row.kind === 'event') {
      await startFromEvent(ctx, eventOf(row));
      continue;
    }
    const wake = wakePayload.safeParse(row.payload);
    if (!wake.success) continue;
    const run = await ctx.em.findOne(RunEntity, { id: wake.data.run });
    if (!run || run.position !== wake.data.position) continue;
    await queueRun(ctx, run, wake.data.why, undefined, `system-${row.id}`);
  }
  // And the emails her product asked for (C-137): only this job may queue them, each in a job of its own
  // that sends as the product (C-142).
  await sendDue(ctx);
}

/**
 * On the worker, every minute, as the system. BuffCore's `every` is a five-field cron in UTC (minute,
 * hour, day, month, weekday), so a minute is the shortest it runs; a six-field pattern with seconds
 * was never run, which `take-pending.test.ts` refuses.
 */
export const TAKE_EVERY = '* * * * *';
export const takePendingJob: JobDef = {
  name: TAKE_JOB,
  every: TAKE_EVERY,
  run: async (_payload, ctx) => takePending(ctx),
};

/** The same take, once, when the system queues it (a test's worker, or an operator's). */
export const TAKE_NOW = 'flows.take_now';
export const takeNowJob: JobDef = {
  name: TAKE_NOW,
  run: async (_payload, ctx) => takePending(ctx),
};

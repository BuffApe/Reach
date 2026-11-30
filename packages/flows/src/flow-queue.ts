import { type Ctx, enqueue } from '@buffcore/server';
import { z } from 'zod';
import type { Run } from './flow-entity.ts';
import { RUN_JOB } from './flow-vocabulary.ts';

/**
 * Why a run job runs: its first step (`start`), a time that came for a wait (`time`), an event that
 * happened (`event`), or the time a run was put on for a flow that starts at a time (`scheduled`).
 */
export const wakePayload = z.object({
  run: z.string(),
  position: z.number().int().nonnegative(),
  why: z.enum(['start', 'time', 'event', 'scheduled']),
});
export type Wake = z.infer<typeof wakePayload>;

/** Queue the run's next go on the worker. One job for each run, step and reason, so asking twice queues once. */
export async function queueRun(ctx: Ctx, run: Run, why: Wake['why'], at?: Date, retry?: string) {
  const delay = at ? Math.max(0, at.getTime() - Date.now()) : 0;
  const wake: Wake = { run: run.id, position: run.position, why };
  await enqueue(ctx, RUN_JOB, wake, {
    key: `${run.id}:${run.position}:${why}${retry ? `:${retry}` : ''}`,
    ...(delay > 0 ? { delay } : {}),
  });
}

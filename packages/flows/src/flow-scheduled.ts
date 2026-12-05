import type { Ctx } from '@buffcore/server';
import { FlowEntity, type Run } from './flow-entity.ts';
import { startRun } from './flow-start.ts';
import { wordsOf } from './run-data.ts';
import type { TimeSettings } from './trigger-settings.ts';
import { nextTime, type Occurrence } from './trigger-time.ts';

/** The ref of the run a flow that starts at a time makes for a person on a day (a flow's refs are its own). */
export const timeRef = (person: string, day: string) => `time:${person}:${day}`;

/**
 * A run put on a flow's time wakes. It goes on only if the flow is still on and still starts at a time:
 * a flow turned off, paused or changed since ends the run before its first step, and nothing comes after
 * it. A flow that starts every week queues the run for the week after here, in the same write, so it
 * comes whatever the steps do, and asking twice makes one (the ref is the person and the day). Answers
 * whether to go on.
 */
export async function beginScheduled(ctx: Ctx, run: Run, now: Date): Promise<boolean> {
  // The run was put on its flow's time, so the flow was there and on; it may have been turned off since.
  const flow = await ctx.em.findOne(FlowEntity, { id: run.flowId });
  if (flow?.state !== 'on' || flow.trigger !== 'time') {
    Object.assign(run, { state: 'ended', endedAt: now, nextAt: null, waitEvent: null });
    return false;
  }
  const settings = flow.triggerSettings as TimeSettings;
  if (settings.when.kind !== 'weekly') return true;
  // A weekly run always has its zone (put there when the person was put on) and the time it came for.
  const next = nextTime(settings, run.data.zone as string, run.nextAt as Date, wordsOf(run.data));
  // A week always has a next: the same day next week.
  await startRun(ctx, flow, {
    subject: { kind: run.subjectKind, id: run.subjectId },
    ref: timeRef(run.subjectId, (next as Occurrence).day),
    data: run.data,
    at: (next as Occurrence).at,
  });
  return true;
}

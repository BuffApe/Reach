import type { Ctx } from '@buffcore/server';
import { type Run, type RunStep, RunStepEntity } from './flow-entity.ts';
import { UNSUBSCRIBED } from './stop-rules.ts';

/**
 * Why a run stopped before its last step (C-138): they replied, her product said they did one of its
 * stop events, they unsubscribed, or a Decide ended it because they did what its wait waited for.
 */
export const END_WHYS = ['replied', 'event', 'unsubscribed', 'waited'] as const;
export type EndWhy = (typeof END_WHYS)[number];

export interface Ended {
  why: EndWhy;
  /** The event it names, for `event` and `waited`. */
  event: string | null;
  at: Date;
}

/** The step that ended a run, read as why; nothing for an end no stop rule made (an unopened email). */
function whyOf(step: RunStep): Omit<Ended, 'at'> | undefined {
  const { reason, detail } = step;
  if (reason === 'stopReply') return { why: 'replied', event: null };
  if (reason === 'stopEvent') return { why: 'event', event: detail.event ?? null };
  if (reason === 'gateSkipped' && UNSUBSCRIBED.includes(detail.why ?? ''))
    return { why: 'unsubscribed', event: null };
  if (reason === 'decideEnd' && detail.waited) return { why: 'waited', event: detail.waited };
}

/** How each ended run of these ended, by run, from the step it ended at: those a stop rule ended. */
export async function howEnded(
  ctx: Ctx,
  accountId: string,
  runs: readonly Run[],
): Promise<Map<string, Ended>> {
  const ended = runs.filter((run) => run.state === 'ended');
  const found = new Map<string, Ended>();
  if (ended.length === 0) return found;
  const steps = await ctx.em.find(RunStepEntity, {
    accountId,
    runId: { $in: ended.map((run) => run.id) },
    reason: { $in: ['stopReply', 'stopEvent', 'decideEnd', 'gateSkipped'] },
  });
  for (const run of ended) {
    const last = steps.find((one) => one.runId === run.id && one.position === run.position);
    const why = last && whyOf(last);
    if (last && why) found.set(run.id, { ...why, at: run.endedAt ?? last.at });
  }
  return found;
}

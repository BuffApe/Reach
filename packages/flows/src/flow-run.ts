import type { Ctx, JobDef } from '@buffcore/server';
import { type Run, RunEntity, RunStepEntity } from './flow-entity.ts';
import { runKind } from './flow-kinds.ts';
import { queueRun, type Wake, wakePayload } from './flow-queue.ts';
import { beginScheduled } from './flow-scheduled.ts';
import type { Outcome } from './flow-step.ts';
import { RUN_JOB, type StepKind, type StepReason, type StepResult } from './flow-vocabulary.ts';
import { nudgeContext, nudgeRun, nudgeStop } from './nudge-run.ts';
import { BETA_JOINED } from './once-vocabulary.ts';

import { archivedSteps, stepsFor } from './welcome-recipe.ts';
import { welcomeContext } from './welcome-run.ts';

/** Keep what a step did, once: the run's place and the step's is unique, so a retry finds it. */
function record(
  ctx: Ctx,
  run: Run,
  kind: StepKind,
  result: StepResult,
  reason: StepReason,
  detail: Record<string, string> | undefined,
  at: Date,
  template?: { id: string; version: number },
) {
  ctx.em.create(RunStepEntity, {
    accountId: run.accountId,
    runId: run.id,
    position: run.position,
    kind,
    result,
    reason,
    detail: detail ?? {},
    templateId: template?.id ?? null,
    templateVersion: template?.version ?? null,
    at,
  });
}

/** What a wait step says when it wakes: its time came, it gave up waiting for an event, or the event came. */
const wokenReason = (why: Wake['why'], waitedForEvent: boolean): StepReason =>
  why === 'event' ? 'waitedEvent' : waitedForEvent ? 'waitTimedOut' : 'waitedTime';

/**
 * Run a flow's steps from where the run is, on the worker, until a step waits, holds or ends it, or
 * the steps are done. A wake that is not for the run's place now (a time that came after the event did,
 * a run that already ended) does nothing, and a step already kept is never run again.
 */
export async function advance(ctx: Ctx, given: unknown) {
  const wake = wakePayload.parse(given);
  const run = await ctx.em.findOne(RunEntity, { id: wake.run });
  if (!run || run.position !== wake.position) return;
  if (run.state !== 'running' && !(run.state === 'waiting' && wake.why !== 'start')) return;
  const nudge = nudgeRun(run);
  const acting = nudge ? await nudgeContext(ctx, run) : await welcomeContext(ctx, run);
  const retriesNeedNewJobs =
    nudge ||
    run.data.welcome === 'yes' ||
    run.data.investor === 'yes' ||
    run.ref?.startsWith(`event:${BETA_JOINED}:`) ||
    run.ref?.startsWith('beta:');
  if (!acting) return;
  if (nudge || run.data.welcome === 'yes') {
    await ctx.em.refresh(run);
    if (run.position !== wake.position || !['running', 'waiting'].includes(run.state)) return;
    if (wake.why === 'time' && run.nextAt && run.nextAt.getTime() > Date.now()) return;
  }
  // A run put on a flow's time starts by the flow's say-so now, not as it was when it was put there.
  if (wake.why === 'scheduled' && !(await beginScheduled(ctx, run, new Date()))) return;
  const steps = archivedSteps(run.data.welcomePlan, await stepsFor(ctx, run.flowId));
  // Only a wait step is woken: a run's first go (`start`, or `scheduled` when its time came) is not a wake.
  let waking = wake.why === 'time' || wake.why === 'event';
  for (;;) {
    const step = steps[run.position];
    const now = new Date();
    if (!step) {
      Object.assign(run, { state: 'done', endedAt: now, nextAt: null, waitEvent: null });
      return;
    }
    run.state = 'running';
    const kept = await ctx.em.findOne(RunStepEntity, { runId: run.id, position: run.position });
    let outcome: Outcome;
    if (kept) outcome = { do: 'next', result: 'done', reason: kept.reason };
    else if (waking && step.kind === 'wait') {
      const settings = step.settings as { event?: string };
      outcome = {
        do: 'next',
        result: 'done',
        reason: wokenReason(wake.why, settings.event !== undefined),
      };
    } else {
      const given = { ctx: acting, accountId: run.accountId, run, step, now, steps };
      outcome = (nudge ? await nudgeStop(given) : undefined) ?? (await runKind(given));
    }
    waking = false;
    if (outcome.do === 'wait') {
      Object.assign(run, {
        state: 'waiting',
        nextAt: outcome.until ?? null,
        waitEvent: outcome.event ?? null,
      });
      if (run.data.welcome === 'yes') {
        run.data = { ...run.data, waitWhy: outcome.why ?? '' };
      }
      if (outcome.until) {
        await queueRun(
          ctx,
          run,
          'time',
          outcome.until,
          retriesNeedNewJobs ? outcome.until.toISOString() : undefined,
        );
      }
      return;
    }
    if (!kept) {
      const result =
        outcome.do === 'next' ? outcome.result : outcome.do === 'end' ? 'ended' : 'held';
      const template = outcome.do === 'next' ? outcome.template : undefined;
      const id = step.settings.playbookStep;
      const detail =
        typeof id === 'string' ? { ...outcome.detail, playbookStep: id } : outcome.detail;
      record(ctx, run, step.kind, result, outcome.reason, detail, now, template);
    }
    const deniedUpdates =
      (run.data.welcome === 'yes' || (nudge && step.settings.topic === 'updates')) &&
      outcome.reason === 'gateSkipped' &&
      outcome.detail?.why?.startsWith('consent');
    if (outcome.do === 'end' || deniedUpdates) {
      Object.assign(run, { state: 'ended', endedAt: now, nextAt: null, waitEvent: null });
      return;
    }
    if (outcome.do === 'hold') {
      Object.assign(run, { state: 'held', nextAt: null, waitEvent: null });
      return;
    }
    run.position += 1;
    run.nextAt = null;
    run.waitEvent = null;
  }
}

/** The worker's job for a run's next go. */
export const runJob: JobDef = { name: RUN_JOB, run: async (given, ctx) => advance(ctx, given) };

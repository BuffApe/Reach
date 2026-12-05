import type { Ctx } from '@buffcore/server';
import { type Flow, type Run, RunEntity } from './flow-entity.ts';
import { queueRun } from './flow-queue.ts';
import type { SubjectKind } from './flow-vocabulary.ts';
import { isNudge } from './nudge-vocabulary.ts';
import { WELCOME } from './playbook-welcome.ts';
import type { RunData } from './run-data.ts';

/** What a run is about and what it is called: the caller's own name for it (`ref`) makes starting safe to repeat. */
export interface StartInput {
  subject: { kind: SubjectKind; id: string };
  ref?: string | undefined;
  /** What started it: a member's small values, or the event's properties and its ID (C-135). */
  data: RunData;
  /** A run for a flow that starts at a time waits for it; without one the run goes now. */
  at?: Date | undefined;
}

/**
 * Start a run of a flow that is on, or answer the one already there for the same ref. The steps run on
 * the worker: the run is queued here and goes with the caller's write. Every way of starting a run (a
 * package, an event, a time) comes through this one, so they all repeat safely the same way.
 */
export async function startRun(
  ctx: Ctx,
  flow: Flow,
  { subject, ref, data, at }: StartInput,
): Promise<{ run: Run; created: boolean }> {
  const there = ref ? await ctx.em.findOne(RunEntity, { flowId: flow.id, ref }) : null;
  if (there) return { run: there, created: false };
  const now = new Date();
  const {
    welcome: _welcome,
    nudge: _nudge,
    welcomePlan: _plan,
    waitWhy: _wait,
    ...safeData
  } = data;
  if (isNudge(flow.playbook)) safeData.nudge = flow.playbook;
  const run = ctx.em.create(RunEntity, {
    accountId: flow.accountId,
    flowId: flow.id,
    subjectKind: subject.kind,
    subjectId: subject.id,
    state: at ? 'waiting' : 'running',
    position: 0,
    ref: ref ?? null,
    data: flow.playbook === WELCOME ? { ...safeData, welcome: 'yes' } : safeData,
    startedAt: now,
    nextAt: at ?? null,
  });
  if (at) await queueRun(ctx, run, 'scheduled', at);
  else await queueRun(ctx, run, 'start');
  return { run, created: true };
}

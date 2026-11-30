import { AppError, type Ctx, notFound } from '@buffcore/server';
import type { z } from 'zod';
import type { flowRow } from './flow-contract.ts';
import { type Flow, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { runReasonKey } from './flow-vocabulary.ts';
import { isNudge } from './nudge-vocabulary.ts';
import { WELCOME } from './playbook-welcome.ts';
import { triggerOf } from './trigger-settings.ts';
import { reasonKey } from './vocabulary.ts';

/** A flow with what starts it and its steps in order, as the contract says it. */
export async function flowView(ctx: Ctx, flow: Flow): Promise<z.infer<typeof flowRow>> {
  const steps = await ctx.em.find(
    StepEntity,
    { flowId: flow.id },
    { orderBy: { position: 'asc' } },
  );
  return {
    id: flow.id,
    name: flow.name,
    trigger: triggerOf(flow),
    state: flow.state,
    source: flow.source,
    ...(flow.playbook === WELCOME || isNudge(flow.playbook) ? { managed: flow.playbook } : {}),
    steps: steps.map(({ position, kind, settings }) => ({ position, kind, settings })),
  };
}

/** A run with what each step did and why, in the language of the call. */
export async function runView(ctx: Ctx, id: string, accountId: string) {
  const run = await ctx.em.findOne(RunEntity, { id, accountId });
  if (!run) throw notFound();
  const done = await ctx.em.find(RunStepEntity, { runId: id }, { orderBy: { position: 'asc' } });
  return {
    id: run.id,
    flow: run.flowId,
    subject: { kind: run.subjectKind, id: run.subjectId },
    state: run.state,
    position: run.position,
    startedAt: run.startedAt.toISOString(),
    nextAt: run.nextAt?.toISOString() ?? null,
    waitEvent: run.waitEvent ?? null,
    endedAt: run.endedAt?.toISOString() ?? null,
    steps: done.map((one) => {
      // A gate's reason rides in the detail as a code; its sentence goes inside the step's.
      const why = one.detail.why ? ctx.t(reasonKey(one.detail.why as never), one.detail) : '';
      return {
        position: one.position,
        kind: one.kind,
        result: one.result,
        reason: one.reason,
        text: ctx.t(runReasonKey(one.reason), { ...one.detail, why }),
        at: one.at.toISOString(),
      };
    }),
  };
}

/** A flow that is not on cannot be started. */
export const notOn = () =>
  new AppError({ code: 'conflict', status: 409, messageKey: 'flows.errors.notOn' });

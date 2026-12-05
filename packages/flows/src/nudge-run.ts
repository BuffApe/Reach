import type { Ctx } from '@buffcore/server';
import { FlowEntity, type Run, RunStepEntity } from './flow-entity.ts';
import type { Outcome, StepContext } from './flow-step.ts';
import { isNudge } from './nudge-vocabulary.ts';

export const nudgeRun = (run: Run) =>
  isNudge(typeof run.data.nudge === 'string' ? run.data.nudge : undefined);

export async function lockNudges(ctx: Ctx, accountId: string) {
  await ctx.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
    `nudges:${accountId}`,
  ]);
}

/**
 * Whether a nudge's run may go on when it wakes: only while its playbook is on. It acts as the
 * product (C-135: `flow-system.ts`), no longer as the workspace's Owner. Null when it waits.
 */
export async function nudgeContext(ctx: Ctx, run: Run) {
  await lockNudges(ctx, run.accountId);
  const flow = await ctx.em.findOne(FlowEntity, { id: run.flowId, accountId: run.accountId });
  return flow?.state === 'on' && isNudge(flow.playbook) ? ctx : null;
}

/**
 * A nudge's own check before its alert: the Owner is told only once both emails went. Paying or
 * making a first note, and a reply, stop it through the flow's stop rules (C-138: `run-stop.ts`),
 * which it starts with, asked again on every attempt as before.
 */
export async function nudgeStop({ ctx, run, step }: StepContext): Promise<Outcome | undefined> {
  if (step.kind !== 'alert') return;
  const sent = await ctx.em.find(RunStepEntity, {
    accountId: run.accountId,
    runId: run.id,
    kind: 'send',
    reason: 'sent',
  });
  if (!['mail', 'mail-2'].every((id) => sent.some((one) => one.detail.playbookStep === id)))
    return { do: 'next', result: 'skipped', reason: 'decideGo' };
}

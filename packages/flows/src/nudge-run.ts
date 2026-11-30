import type { Ctx } from '@buffcore/server';
import { FlowEntity, type Run, RunStepEntity } from './flow-entity.ts';
import type { Outcome, StepContext } from './flow-step.ts';
import { eventPeople } from './nudge-facts.ts';
import { FIRST_NOTE, isNudge, PAID, TRIAL_NUDGE } from './nudge-vocabulary.ts';
import { ownerContext } from './waitlist-store.ts';
import { repliesToMessages } from './welcome-message-facts.ts';

export const nudgeRun = (run: Run) => isNudge(run.data.nudge);

export async function lockNudges(ctx: Ctx, accountId: string) {
  await ctx.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
    `nudges:${accountId}`,
  ]);
}

export async function nudgeContext(ctx: Ctx, run: Run) {
  await lockNudges(ctx, run.accountId);
  const flow = await ctx.em.findOne(FlowEntity, { id: run.flowId, accountId: run.accountId });
  return flow?.state === 'on' && isNudge(flow.playbook) ? ownerContext(ctx, run.accountId) : null;
}

/** Recheck on every send attempt, including after quiet hours or a balance hold. */
export async function nudgeStop({
  ctx,
  run,
  step,
  now,
}: StepContext): Promise<Outcome | undefined> {
  if (!['send', 'alert', 'decide'].includes(step.kind)) return;
  const event = run.data.nudge === TRIAL_NUDGE ? PAID : FIRST_NOTE;
  const people = await eventPeople(ctx, event, [run.subjectId]);
  if (!people) return { do: 'wait', until: new Date(now.getTime() + 60_000) };
  if (people.has(run.subjectId)) return { do: 'end', reason: 'decideEnd' };

  const sent = await ctx.em.find(RunStepEntity, {
    accountId: run.accountId,
    runId: run.id,
    kind: 'send',
    reason: 'sent',
  });
  const ids = sent.flatMap((one) => (one.detail.message ? [one.detail.message] : []));
  if ((await repliesToMessages(ctx, ids)).length) return { do: 'end', reason: 'decideEnd' };
  if (
    step.kind === 'alert' &&
    !['mail', 'mail-2'].every((id) => sent.some((one) => one.detail.playbookStep === id))
  )
    return { do: 'next', result: 'skipped', reason: 'decideGo' };
}

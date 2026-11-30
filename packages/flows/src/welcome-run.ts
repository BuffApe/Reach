import { accountMembers, OWNER } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import { FlowEntity, type Run, RunEntity, RunStepEntity } from './flow-entity.ts';
import { queueRun } from './flow-queue.ts';
import type { StepKind } from './flow-step.ts';
import { lockWelcome, WELCOME } from './playbook-welcome.ts';
import { openedMessages } from './welcome-message-facts.ts';

/** Only this event-driven series sends as the workspace owner when a run wakes. */
export async function welcomeContext(ctx: Ctx, run: Run): Promise<Ctx | null> {
  if (run.data.welcome !== 'yes' && !run.ref?.startsWith('event:signed_up:')) return ctx;
  await lockWelcome(ctx, run.accountId);
  const flow = await ctx.em.findOne(FlowEntity, { id: run.flowId, accountId: run.accountId });
  if (flow?.playbook !== WELCOME) {
    return flow?.triggerSettings.welcomeTakenOver && flow.state !== 'on' ? null : ctx;
  }
  if (flow.state !== 'on') return null;
  const owner = (await accountMembers(ctx.em, run.accountId)).find(
    (member) => member.role === OWNER,
  );
  if (!owner) return null;
  return { ...ctx, actor: { kind: 'member', id: owner.userId, accountIds: [run.accountId] } };
}

/** Requeue work whose original wake may have elapsed while the series was paused. */
export async function resumeWelcome(ctx: Ctx, accountId: string, flowId: string) {
  const runs = await ctx.em.find(RunEntity, {
    accountId,
    flowId,
    state: { $in: ['running', 'waiting'] },
  });
  const stamp = new Date().toISOString();
  for (const run of runs) {
    await queueRun(ctx, run, run.nextAt ? 'time' : 'start', run.nextAt ?? undefined, stamp);
  }
}

export const stopIfUnopened: StepKind = async ({ ctx, run, accountId }) => {
  const previous = await ctx.em.findOne(
    RunStepEntity,
    {
      accountId,
      runId: run.id,
      kind: 'send',
      position: { $lt: run.position },
    },
    { orderBy: { position: 'desc' } },
  );
  if (!previous) return { do: 'next', result: 'done', reason: 'decideGo' };
  const id = previous.detail.message;
  const opened = Boolean(id && (await openedMessages(ctx, [id])).has(id));
  return opened
    ? { do: 'next', result: 'done', reason: 'decideGo' }
    : {
        do: 'end',
        reason: 'decideEnd',
        detail: previous.reason === 'sent' ? { unopened: 'yes' } : undefined,
      };
};

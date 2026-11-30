import type { Ctx } from '@buffcore/server';
import { GateDecisionEntity } from './entity.ts';
import { type Flow, RunEntity, RunStepEntity } from './flow-entity.ts';
import { want } from './flow-step.ts';
import { eventPeople } from './nudge-facts.ts';
import { FIRST_NOTE, PAID, TRIAL_NUDGE } from './nudge-vocabulary.ts';
import { repliesToMessages } from './welcome-message-facts.ts';

export async function nudgeSummary(ctx: Ctx, flow: Flow) {
  const [latest] = await ctx.em.execute<{ told: number; at: Date | null }[]>(
    `select count(*)::int as told, max(s.at) as at
       from flows_run_step s join flows_run r on r.id = s.run_id
       where r.account_id = ? and r.flow_id = ? and s.reason in ('alerted', 'alertNoted')`,
    [flow.accountId, flow.id],
  );
  return latest?.at ? { told: latest.told, at: new Date(latest.at).toISOString() } : null;
}

export async function nudgeProgress(ctx: Ctx, flow: Flow) {
  const { accountId } = flow;
  const runs = await ctx.em.find(RunEntity, { accountId, flowId: flow.id });
  if (!runs.length) return null;
  const logs = await ctx.em.find(RunStepEntity, {
    accountId,
    runId: { $in: runs.map((run) => run.id) },
  });
  const messages = new Map(
    logs.flatMap((log) =>
      log.reason === 'sent' && log.detail.message ? [[log.detail.message, log.runId] as const] : [],
    ),
  );
  const sent = logs.filter((log) => log.reason === 'sent');
  const [did, replies, charges] = await Promise.all([
    eventPeople(
      ctx,
      flow.playbook === TRIAL_NUDGE ? PAID : FIRST_NOTE,
      runs.map((run) => run.subjectId),
    ),
    repliesToMessages(ctx, [...messages.keys()]),
    sent.length
      ? ctx.em.find(GateDecisionEntity, {
          accountId,
          reason: 'costTaken',
          messageRef: { $in: sent.map((log) => `flow-run-${log.runId}-${log.position}`) },
        })
      : [],
  ]);
  const alerted = new Set(
    logs.flatMap((log) =>
      log.reason === 'alerted' || log.reason === 'alertNoted' ? [log.runId] : [],
    ),
  );
  const told = await Promise.all(
    runs
      .filter((run) => alerted.has(run.id))
      .map(async (run) => {
        const found = await want<{ name: string | null; email: string | null }>(
          ctx,
          'contacts.find',
          {
            query: { id: run.subjectId },
          },
        );
        const person = 'done' in found ? found.done : null;
        return {
          id: run.subjectId,
          name: person?.name || person?.email || ctx.t('flows.playbook.welcome.unnamed'),
        };
      }),
  );
  return {
    entered: runs.length,
    did: did?.size ?? 0,
    replied: new Set(replies.map((reply) => messages.get(reply.answeredId))).size,
    spentCents: charges.reduce((sum, one) => sum + Number(one.detail.taken ?? 0), 0),
    told,
  };
}

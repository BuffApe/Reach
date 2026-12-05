import { type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import type { z } from 'zod';
import { FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { TemplateEntity } from './template-entity.ts';
import { listWaiting, type waitingRow } from './waiting-contract.ts';

/** How many it lists: the newest. */
const SHOWN = 50;

const ids = <T>(rows: readonly T[], of: (row: T) => string | null | undefined) => [
  ...new Set(rows.flatMap((row) => of(row) ?? [])),
];

/**
 * The emails that wait for a variable (C-135): each run held at a send whose template had a variable
 * with no value and no fallback, with its flow, the event that started it, the template and the name.
 */
export async function waitingRuns(ctx: Ctx, accountId: string) {
  const runs = await ctx.em.find(
    RunEntity,
    { accountId, state: 'held' },
    { orderBy: { startedAt: 'desc', id: 'desc' }, limit: SHOWN },
  );
  if (runs.length === 0) return [];
  const held = await ctx.em.find(RunStepEntity, {
    accountId,
    runId: { $in: runs.map((run) => run.id) },
    reason: 'variableEmpty',
  });
  const flows = await ctx.em.find(FlowEntity, {
    accountId,
    id: { $in: ids(runs, (r) => r.flowId) },
  });
  const steps = await ctx.em.find(StepEntity, {
    accountId,
    flowId: { $in: ids(runs, (r) => r.flowId) },
  });
  const templateOf = (run: (typeof runs)[number]) => {
    const step = steps.find((one) => one.flowId === run.flowId && one.position === run.position);
    return typeof step?.settings.template === 'string' ? step.settings.template : null;
  };
  const templates = await ctx.em.find(TemplateEntity, {
    accountId,
    id: { $in: ids(runs, templateOf) },
  });
  return runs.flatMap((run): z.infer<typeof waitingRow>[] => {
    const step = held.find((one) => one.runId === run.id && one.position === run.position);
    const flow = flows.find((one) => one.id === run.flowId);
    if (!step || !flow || run.subjectKind !== 'contact') return [];
    const template = templates.find((one) => one.id === templateOf(run));
    return [
      {
        run: run.id,
        flow: { id: flow.id, name: flow.name },
        event: typeof run.data.event === 'string' ? run.data.event : null,
        person: run.subjectId,
        template: template ? { id: template.id, name: template.name } : null,
        name: step.detail.name ?? '',
        at: step.at.toISOString(),
      },
    ];
  });
}

export const waitingRoutes = [
  handle(listWaiting, async (_req, ctx) => {
    const accountId = callerAccountId(ctx);
    if (!accountId) throw forbidden();
    return { items: await waitingRuns(ctx, accountId) };
  }),
];

import type { Ctx } from '@buffcore/server';
import { type FlowStep, RunEntity, StepEntity } from './flow-entity.ts';
import { TemplateEntity } from './template-entity.ts';

export function stepsFor(ctx: Ctx, flowId: string) {
  return ctx.em.find(StepEntity, { flowId }, { orderBy: { position: 'asc' } });
}

export function archivedSteps(plan: unknown, current: FlowStep[]): FlowStep[] {
  return typeof plan === 'string' && plan ? (JSON.parse(plan) as FlowStep[]) : current;
}

/** If the recipe changes while paused, each pending run keeps its steps and email versions. */
export async function keepPendingRecipe(ctx: Ctx, accountId: string, flowId: string) {
  const runs = await ctx.em.find(RunEntity, {
    accountId,
    flowId,
    state: { $in: ['running', 'waiting', 'held'] },
  });
  const pending = runs.filter((run) => !run.data.welcomePlan);
  if (!pending.length) return;
  const steps = await stepsFor(ctx, flowId);
  const ids = steps.flatMap((step) =>
    typeof step.settings.template === 'string' ? [step.settings.template] : [],
  );
  const templates = await ctx.em.find(TemplateEntity, { accountId, id: { $in: ids } });
  const versions = new Map(templates.map((template) => [template.id, template.currentVersion]));
  const plan = JSON.stringify(
    steps.map(({ id, accountId: account, flowId: flow, position, kind, settings }) => {
      const version = versions.get(String(settings.template));
      return {
        id,
        accountId: account,
        flowId: flow,
        position,
        kind,
        settings: version ? { ...settings, templateVersion: version } : settings,
      };
    }),
  );
  for (const run of pending) run.data = { ...run.data, welcomePlan: plan };
}

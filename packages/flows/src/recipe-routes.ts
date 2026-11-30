import { type Ctx, callerAccountId, forbidden, handle, notFound } from '@buffcore/server';
import { type Flow, FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { flowView } from './flow-views.ts';
import { isNudge, retiredTrial } from './nudge-vocabulary.ts';
import { notTurnable } from './playbook-flow.ts';
import { WELCOME } from './playbook-welcome.ts';
import { recipeChoices, recipeFromSentence, starterRecipe } from './recipe.ts';
import {
  getFlow,
  getFlowPeople,
  getRecipeChoices,
  listFlows,
  makeRecipe,
  updateFlow,
} from './recipe-contract.ts';
import { flowPeople } from './recipe-people.ts';
import { may } from './rights.ts';
import { partsOf } from './trigger-settings.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

const IN_IT = ['running', 'waiting', 'held'] as const;

/** A flow with how many are in it, how many finished, how many are held and how many it sent: counts only. */
async function withCounts(ctx: Ctx, accountId: string, flow: Flow) {
  const runs = await ctx.em.find(RunEntity, { accountId, flowId: flow.id });
  const sent = runs.length
    ? await ctx.em.count(RunStepEntity, {
        accountId,
        runId: { $in: runs.map((run) => run.id) },
        kind: 'send',
        reason: 'sent',
      })
    : 0;
  const count = (states: readonly string[]) =>
    runs.filter((run) => states.includes(run.state)).length;
  return {
    ...(await flowView(ctx, flow)),
    counts: { inIt: count(IN_IT), finished: count(['done']), held: count(['held']), sent },
  };
}

export const recipeRoutes = [
  handle(listFlows, async (_input, ctx) => {
    const accountId = account(ctx);
    // The flow an update is (C-013) is kept with the update, not listed among the flows she runs.
    const flows = await ctx.em.find(
      FlowEntity,
      { accountId, source: { $ne: 'update' } },
      { orderBy: { createdAt: 'desc' } },
    );
    return { items: await Promise.all(flows.map((flow) => withCounts(ctx, accountId, flow))) };
  }),

  handle(getFlow, async ({ params }, ctx) => {
    const accountId = account(ctx);
    const flow = await ctx.em.findOne(FlowEntity, { id: params.id, accountId });
    if (!flow) throw notFound();
    return { flow: await withCounts(ctx, accountId, flow) };
  }),

  handle(getFlowPeople, async ({ params }, ctx) => {
    const accountId = account(ctx);
    if (!(await ctx.em.findOne(FlowEntity, { id: params.id, accountId }))) throw notFound();
    return flowPeople(ctx, accountId, params.id);
  }),

  handle(updateFlow, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.update_flow');
    const flow = await ctx.em.findOne(FlowEntity, { id: params.id, accountId });
    if (!flow) throw notFound();
    if (flow.playbook === WELCOME || isNudge(flow.playbook) || retiredTrial(flow.playbook))
      throw notTurnable();
    if (body.name) flow.name = body.name;
    if (body.trigger) Object.assign(flow, partsOf(body.trigger));
    if (body.steps) {
      // The list replaces the steps; a run keeps what its steps did, which is kept by place, not by step.
      await ctx.em.nativeDelete(StepEntity, { accountId, flowId: flow.id });
      body.steps.forEach((step, position) => {
        ctx.em.create(StepEntity, {
          accountId,
          flowId: flow.id,
          position,
          kind: step.kind,
          settings: step.settings,
        });
      });
    }
    await ctx.em.flush();
    return { flow: await withCounts(ctx, accountId, flow) };
  }),

  handle(getRecipeChoices, async (_input, ctx) => recipeChoices(ctx.t)),

  handle(makeRecipe, async ({ body }, ctx) => {
    await may(ctx, 'flows.make_recipe');
    // The body has one of the two (the contract says so): a starting point, else her sentence.
    const recipe = body.starter
      ? starterRecipe(ctx.t, body.starter)
      : await recipeFromSentence(ctx, String(body.sentence));
    // A sentence it cannot read makes nothing: the owner chooses a starting point instead.
    return recipe
      ? { understood: true, ...recipe }
      : { understood: false, name: '', trigger: { kind: 'manual' as const }, steps: [] };
  }),
];

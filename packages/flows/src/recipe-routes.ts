import { type Ctx, callerAccountId, forbidden, handle, notFound } from '@buffcore/server';
import { type Flow, FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { refuseForeignStepLines } from './flow-line.ts';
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
  setFlowStops,
  updateFlow,
} from './recipe-contract.ts';
import { flowPeople } from './recipe-people.ts';
import { may } from './rights.ts';
import { howEnded } from './run-ends.ts';
import { keptStops } from './stop-rules.ts';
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
  // Who a stop rule took out (C-138): a reply, and the rest.
  const ends = [...(await howEnded(ctx, accountId, runs)).values()];
  const replied = ends.filter((end) => end.why === 'replied').length;
  return {
    ...(await flowView(ctx, flow)),
    counts: {
      inIt: count(IN_IT),
      finished: count(['done']),
      held: count(['held']),
      sent,
      replied,
      stopped: ends.length - replied,
    },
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
    // A step's Sent from is one of the workspace's own lines (C-144), checked before anything changes.
    if (body.steps) await refuseForeignStepLines(ctx, body.steps);
    // Changed after it was turned on, it asks to be turned on again (C-135).
    flow.editedAt = new Date();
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

  // Stop rules change on any flow, on or off, a playbook's too (C-138): they only ever send less, so
  // the flow is not asked to be turned on again, and its runs read them from their next step.
  handle(setFlowStops, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.set_flow_stops');
    const flow = await ctx.em.findOne(FlowEntity, { id: params.id, accountId });
    if (!flow) throw notFound();
    flow.stops = keptStops(body);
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

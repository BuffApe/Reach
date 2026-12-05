import { type Ctx, callerAccountId, forbidden, handle, notFound } from '@buffcore/server';
import { createFlow, getRun, setFlowState, signal, start } from './flow-contract.ts';
import { FlowEntity, RunEntity, StepEntity } from './flow-entity.ts';
import { refuseForeignStepLines } from './flow-line.ts';
import { queueRun } from './flow-queue.ts';
import { startRun } from './flow-start.ts';
import { activate } from './flow-system.ts';
import { flowView, notOn, runView } from './flow-views.ts';
import { changeNudge } from './nudge-state.ts';
import { isNudge, retiredTrial } from './nudge-vocabulary.ts';
import { PlaybookTemplateEntity } from './playbook-entity.ts';
import { WELCOME } from './playbook-welcome.ts';
import { may } from './rights.ts';
import { keptStops } from './stop-rules.ts';
import { partsOf } from './trigger-settings.ts';
import { changeWelcome } from './welcome-state.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

export const flowRoutes = [
  handle(createFlow, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.create_flow');
    // A step's Sent from is one of the workspace's own lines (C-144).
    await refuseForeignStepLines(ctx, body.steps);
    const flow = ctx.em.create(FlowEntity, {
      accountId,
      name: body.name,
      ...partsOf(body.trigger),
      state: 'draft',
      source: 'owner',
      createdAt: new Date(),
      // The stop rules she set before it was made (C-138); none keeps what it starts with.
      stops: body.stops ? keptStops(body.stops) : null,
    });
    body.steps.forEach((step, position) => {
      ctx.em.create(StepEntity, {
        accountId,
        flowId: flow.id,
        position,
        kind: step.kind,
        settings: step.settings,
      });
    });
    await ctx.em.flush();
    return { flow: await flowView(ctx, flow) };
  }),

  handle(setFlowState, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.set_flow_state');
    const flow = await ctx.em.findOne(FlowEntity, { id: params.id, accountId });
    if (!flow) throw notFound();
    if (flow.playbook === WELCOME) {
      const template = await ctx.em.findOneOrFail(PlaybookTemplateEntity, { key: WELCOME });
      await changeWelcome(ctx, accountId, template, { state: body.state === 'on' ? 'on' : 'off' });
      await ctx.em.refresh(flow);
      return { flow: await flowView(ctx, flow) };
    }
    if (isNudge(flow.playbook)) {
      const template = await ctx.em.findOneOrFail(PlaybookTemplateEntity, { key: flow.playbook });
      await changeNudge(ctx, accountId, template, { state: body.state === 'on' ? 'on' : 'off' });
      await ctx.em.refresh(flow);
      return { flow: await flowView(ctx, flow) };
    }
    if (retiredTrial(flow.playbook) && body.state === 'on') throw notOn();
    // Turned on, it keeps who did it and what its steps may do as the product (C-135).
    if (body.state === 'on' && flow.state !== 'on') activate(ctx, flow);
    flow.state = body.state;
    await ctx.em.flush();
    return { flow: await flowView(ctx, flow) };
  }),

  handle(start, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.start');
    const flow = await ctx.em.findOne(FlowEntity, { id: body.flow, accountId });
    if (!flow) throw notFound();
    if (
      flow.state !== 'on' ||
      flow.playbook === WELCOME ||
      isNudge(flow.playbook) ||
      retiredTrial(flow.playbook)
    )
      throw notOn();
    // Starting the same run again (by its ref) answers the run that is already there.
    const { run, created } = await startRun(ctx, flow, body);
    await ctx.em.flush();
    return { run: await runView(ctx, run.id, accountId), created };
  }),

  handle(signal, async ({ body }, ctx) => {
    const waiting = await ctx.em.find(RunEntity, {
      accountId: await may(ctx, 'flows.signal'),
      state: 'waiting',
      waitEvent: body.event,
      subjectKind: body.subject.kind,
      subjectId: body.subject.id,
    });
    for (const run of waiting) await queueRun(ctx, run, 'event');
    await ctx.em.flush();
    return { woke: waiting.length };
  }),

  handle(getRun, async ({ params }, ctx) => ({ run: await runView(ctx, params.id, account(ctx)) })),
];

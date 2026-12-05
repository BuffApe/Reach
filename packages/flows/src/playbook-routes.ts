import { type Ctx, callerAccountId, forbidden, handle, notFound } from '@buffcore/server';
import { changeNudge } from './nudge-state.ts';
import { isNudge } from './nudge-vocabulary.ts';
import { getPlaybook, listPlaybooks, setPlaybookState } from './playbook-contract.ts';
import { type PlaybookTemplate, PlaybookTemplateEntity } from './playbook-entity.ts';
import { alreadyOn, needsYes, notTurnable, refuseOtherSteps, turnOn } from './playbook-flow.ts';
import {
  businessOf,
  detailView,
  flowsByKey,
  listView,
  needOf,
  stepsView,
} from './playbook-read.ts';
import { type KeptStep, textKey } from './playbook-vocabulary.ts';
import { WELCOME } from './playbook-welcome.ts';
import { may } from './rights.ts';
import { keptStops, type StopRules, startingStops, stopsOf } from './stop-rules.ts';
import { changeWelcome } from './welcome-state.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

async function templateOf(ctx: Ctx, key: string) {
  const found = await ctx.em.findOne(PlaybookTemplateEntity, { key });
  if (!found) throw notFound();
  return found;
}

/** The playbooks that run as a flow with stop rules she can change (C-138): the series and the nudges. */
const hasStops = (key: string) => key === WELCOME || isNudge(key);

/**
 * A playbook as she reads it, with its stop rules (C-138): its flow's, else what it starts with
 * before it was ever turned on; none for a playbook that has no such rules.
 */
async function viewOf(ctx: Ctx, accountId: string, template: PlaybookTemplate) {
  const view = await detailView(ctx, accountId, template);
  if (!hasStops(template.key)) return { ...view, stops: null };
  const flow = (await flowsByKey(ctx, accountId)).get(template.key);
  return { ...view, stops: flow ? stopsOf(flow) : startingStops(template.key) };
}

/**
 * Turning the series or a nudge on with the stop rules she set before it had a flow: the flow it now
 * has keeps them.
 */
async function keepStops(ctx: Ctx, accountId: string, key: string, stops: StopRules) {
  const flow = (await flowsByKey(ctx, accountId)).get(key);
  if (!flow) return;
  flow.stops = keptStops(stops);
  await ctx.em.flush();
}

export const playbookRoutes = [
  handle(listPlaybooks, async (_input, ctx) => listView(ctx, account(ctx))),

  handle(getPlaybook, async ({ params }, ctx) => {
    const accountId = account(ctx);
    return { playbook: await viewOf(ctx, accountId, await templateOf(ctx, params.key)) };
  }),

  handle(setPlaybookState, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.set_playbook_state');
    const template = await templateOf(ctx, params.key);
    // A starter is always on and never sends by itself; the small-business ones come after the first release.
    if (template.starter || template.audience !== 'founders' || !template.settings.trigger)
      throw notTurnable();
    if (template.key === WELCOME || isNudge(template.key)) {
      const change = template.key === WELCOME ? changeWelcome : changeNudge;
      await change(ctx, accountId, template, body);
      if (body.state === 'on' && body.stops)
        await keepStops(ctx, accountId, template.key, body.stops);
      return { playbook: await viewOf(ctx, accountId, template) };
    }
    const flow = (await flowsByKey(ctx, accountId)).get(template.key);
    const done = async () => ({ playbook: await viewOf(ctx, accountId, template) });

    if (body.state === 'off') {
      // Nobody new gets in; the people in it and its numbers stay.
      if (flow?.state === 'on') {
        flow.state = 'paused';
        await ctx.em.flush();
      }
      return done();
    }
    if (flow?.state === 'on') {
      // Its steps only read until she turns it off.
      if (body.steps) throw alreadyOn();
      return done();
    }
    const missing = await needOf(ctx, template);
    if (missing) throw needsYes(missing.topic);
    // Without a recipe from her, what she would have seen: the one she kept before, else the template's.
    const business = await businessOf(ctx);
    const seen: KeptStep[] = stepsView(ctx, template, business, flow).map((one) => ({
      id: one.id,
      title: one.title,
      ...(one.body === undefined ? {} : { body: one.body }),
      ...(one.chosen === undefined ? {} : { chosen: one.chosen }),
    }));
    const kept = body.steps ?? seen;
    refuseOtherSteps(template, kept);
    await turnOn(ctx, accountId, template, ctx.t(textKey(template.key, 'name')), kept);
    return done();
  }),
];

import { type Ctx, flushOrConflict } from '@buffcore/server';
import { type Flow, FlowEntity, RunEntity, StepEntity } from './flow-entity.ts';
import { activate } from './flow-system.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { keptFallbacks, variablesIn } from './template-page.ts';
import { type Waitlist, WaitlistEntryEntity } from './waitlist-entity.ts';
import { WAITLIST_JOINED } from './waitlist-joined.ts';

/** The waitlist's welcome, one for each workspace: what marks its flow (C-136). */
export const WAITLIST_WELCOME = 'waitlist-welcome';

/** The welcome's words before it is made, in the language of the call: the sheet shows them. */
export const welcomeWords = (ctx: Ctx) => ({
  subject: ctx.t('flows.waitlist.welcome.subject'),
  body: ctx.t('flows.waitlist.welcome.body', { business: '{product}' }),
});

/** The waitlist's welcome flow, when it was made. */
export const welcomeFlowOf = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(FlowEntity, { accountId, playbook: WAITLIST_WELCOME });

/**
 * Welcome them when they join (C-136), in one step: her own transactional template, greeting each person
 * by first name (or its fallback) with their place, and a flow that sends it when someone confirms a place
 * on her waitlist, turned on. Made once; turned on again when it was off. Nobody already on the list gets
 * it: a flow starts only for what happens after it is on.
 */
export async function turnOnWelcome(ctx: Ctx, list: Waitlist): Promise<Flow> {
  const { accountId } = list;
  let flow = await welcomeFlowOf(ctx, accountId);
  if (!flow) {
    const words = welcomeWords(ctx);
    const template = ctx.em.create(TemplateEntity, {
      accountId,
      purpose: 'transactional',
      channel: 'email',
      name: ctx.t('flows.waitlist.welcome.template'),
      lineId: null,
      currentVersion: 1,
      createdAt: new Date(),
    });
    ctx.em.create(TemplateVersionEntity, {
      accountId,
      templateId: template.id,
      number: 1,
      ...words,
      variables: variablesIn(words.subject, words.body),
      // Her business as the waitlist names it, until Reach has read it from her site.
      fallbacks: keptFallbacks([words.subject, words.body], {
        'first name': ctx.t('flows.waitlist.welcome.fallbackName'),
        product: list.business,
      }),
      at: new Date(),
    });
    flow = ctx.em.create(FlowEntity, {
      accountId,
      name: ctx.t('flows.waitlist.welcome.name', { product: list.product }),
      trigger: 'event',
      triggerSettings: { event: WAITLIST_JOINED, from: 'waitlist' },
      state: 'draft',
      source: 'owner',
      playbook: WAITLIST_WELCOME,
      playbookRecipe: null,
      createdAt: new Date(),
    });
    ctx.em.create(StepEntity, {
      accountId,
      flowId: flow.id,
      position: 0,
      kind: 'send',
      settings: { channel: 'email', transactional: true, subject: '', template: template.id },
    });
  }
  if (flow.state !== 'on') {
    activate(ctx, flow);
    flow.state = 'on';
  }
  await flushOrConflict(ctx.em);
  return flow;
}

/**
 * The welcome as the waitlist's page says it: whether it is on, how many it welcomed, and the last one
 * welcomed by their first name and place (from what started their run). None before it is made.
 */
export async function welcomeOf(ctx: Ctx, accountId: string) {
  const flow = await welcomeFlowOf(ctx, accountId);
  if (!flow) return null;
  const runs = await ctx.em.find(
    RunEntity,
    { accountId, flowId: flow.id, state: 'done' },
    { orderBy: { id: 'desc' }, limit: 1 },
  );
  const sent = await ctx.em.count(RunEntity, { accountId, flowId: flow.id, state: 'done' });
  const person = runs[0]?.subjectId;
  const entry = person
    ? await ctx.em.findOne(WaitlistEntryEntity, { accountId, personId: person })
    : null;
  return {
    flow: flow.id,
    on: flow.state === 'on',
    sent,
    last:
      entry?.firstName && entry.position ? { name: entry.firstName, place: entry.position } : null,
  };
}

/**
 * What "Turn on" starts (C-033): the recipe on the screen as a flow (C-065). Her steps in her order, her
 * words and her pick, with the template's own settings for what the recipe does not show (a wait's length,
 * what a choice leaves out, what starts it, the topic). The email she reads is a template of her own
 * (C-069), so its `{first name}` and `{product}` fill when it sends and every send passes the gate.
 */
import { AppError, type Ctx, flushOrConflict } from '@buffcore/server';
import type { z } from 'zod';
import type { stepInput } from './flow-contract.ts';
import { type Flow, FlowEntity, StepEntity } from './flow-entity.ts';
import { activate } from './flow-system.ts';
import { isNudge, MONTH_OFF } from './nudge-vocabulary.ts';
import { BETA_FEEDBACK } from './once-vocabulary.ts';
import type { PlaybookTemplate } from './playbook-entity.ts';
import {
  ADDED_STEP,
  type KeptStep,
  type PlaybookSettings,
  type SpecStep,
} from './playbook-vocabulary.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { keptFallbacks, variablesIn } from './template-page.ts';
import { refuseUnknown } from './template-views.ts';
import { partsOf } from './trigger-settings.ts';

type Step = z.infer<typeof stepInput>;

const refusal = (messageKey: string, status: 400 | 409 = 400, details?: Record<string, unknown>) =>
  new AppError({ code: status === 409 ? 'conflict' : 'bad_request', status, messageKey }, details);

/** Turning on a starter, or one after the first release, is refused. */
export const notTurnable = () => refusal('flows.errors.playbookNotOn', 409);

/** A playbook that is on takes no new steps until it is turned off. */
export const alreadyOn = () => refusal('flows.errors.playbookIsOn', 409);

/** Nobody has said yes to its topic. */
export const needsYes = (topic: string) => refusal('flows.errors.playbookNeedsYes', 409, { topic });

/**
 * The recipe she sends back must be this playbook's: its steps (each at most once, what starts it first)
 * and any she added. A pick must be one of its choices.
 */
export function refuseOtherSteps(template: PlaybookTemplate, kept: readonly KeptStep[]): void {
  const specs = new Map(template.steps.map((one) => [one.id, one]));
  const seen = new Set<string>();
  // What starts it is the template's first step: it comes first in her recipe, and so it is never left out.
  const first = template.steps[0]?.id;
  kept.forEach((one, at) => {
    const spec = specs.get(one.id);
    const bad =
      seen.has(one.id) ||
      (!spec && !ADDED_STEP.test(one.id)) ||
      (at === 0) !== (one.id === first) ||
      (one.chosen !== undefined && !spec?.options?.some((option) => option.id === one.chosen));
    if (bad) throw refusal('flows.errors.playbookSteps');
    seen.add(one.id);
  });
}

/** A send step's subject: the words in quotes in its title ("Send "Your first week""), else the title. */
export function subjectOf(title: string): string {
  return /["“](.+?)["”]/.exec(title)?.[1]?.trim() || title.trim();
}

/** The engine's step for one step of her recipe, or nothing when it only reads (it does nothing as a step). */
function engineStep(
  spec: SpecStep,
  kept: KeptStep,
  settings: PlaybookSettings,
  templateId: string | null,
  nudge: boolean,
): Step | null {
  if (spec.act === 'wait' && spec.minutes) {
    return { kind: 'wait', settings: { minutes: spec.minutes } };
  }
  if (spec.unopened) {
    return {
      kind: 'decide',
      settings: { when: { unopened: true }, ifMatch: 'end', otherwise: 'go' },
    };
  }
  if (spec.nudgeCheck) {
    return {
      kind: 'decide',
      settings: { when: { data: 'event', equals: '' }, ifMatch: 'go', otherwise: 'go' },
    };
  }
  if (nudge && spec.act === 'tell') {
    return { kind: 'alert', settings: { text: kept.title } };
  }
  if (spec.kind === 'decide') {
    const rule = spec.options?.find((one) => one.id === (kept.chosen ?? spec.chosen))?.rule;
    return rule
      ? { kind: 'decide', settings: { when: rule, ifMatch: 'end', otherwise: 'go' } }
      : null;
  }
  if (spec.act === 'send' && templateId) {
    return {
      kind: 'send',
      settings: {
        channel: settings.channel,
        ...(settings.topic ? { topic: settings.topic } : {}),
        transactional: false,
        subject: '',
        template: templateId,
      },
    };
  }
  return null;
}

/**
 * Her email, kept as a template of her own: made the first time, a new version each time she changes its
 * words (so a flow that is on again sends what she last read). Answers its ID.
 */
async function saveEmail(
  ctx: Ctx,
  accountId: string,
  formerTemplateId: string | undefined,
  name: string,
  words: { subject: string; body: string },
  fallback: string,
): Promise<string> {
  refuseUnknown(words.subject, words.body);
  const found = formerTemplateId
    ? await ctx.em.findOne(TemplateEntity, { id: formerTemplateId, accountId })
    : null;
  const version = (templateId: string, number: number) =>
    ctx.em.create(TemplateVersionEntity, {
      accountId,
      templateId,
      number,
      ...words,
      variables: variablesIn(words.subject, words.body),
      // Her word for a first name she doesn't have ("there"): `{first name}`'s own fallback (C-135).
      fallbacks: fallback
        ? { ...keptFallbacks([words.subject, words.body], { 'first name': fallback }) }
        : {},
      at: new Date(),
    });
  if (!found) {
    const made = ctx.em.create(TemplateEntity, {
      accountId,
      purpose: 'updates',
      channel: 'email',
      name,
      lineId: null,
      currentVersion: 1,
      createdAt: new Date(),
    });
    version(made.id, 1);
    return made.id;
  }
  const current = await ctx.em.findOneOrFail(TemplateVersionEntity, {
    templateId: found.id,
    number: found.currentVersion,
  });
  if (current.subject !== words.subject || current.body !== words.body) {
    const number = (await ctx.em.count(TemplateVersionEntity, { templateId: found.id })) + 1;
    version(found.id, number);
    found.currentVersion = number;
  }
  return found.id;
}

/**
 * Turn a playbook on: make its flow from the recipe she sees (or put the one she turned off back on, with
 * the steps as they are now), keeping the recipe as she read it. Nobody already there is reached: a flow
 * starts runs only for what happens after it is on.
 */
export async function turnOn(
  ctx: Ctx,
  accountId: string,
  template: PlaybookTemplate,
  name: string,
  kept: readonly KeptStep[],
): Promise<Flow> {
  const { settings } = template;
  const specs = new Map(template.steps.map((one) => [one.id, one]));
  let flow = await ctx.em.findOne(FlowEntity, { accountId, playbook: template.key });
  flow ??= ctx.em.create(FlowEntity, {
    accountId,
    name,
    trigger: 'manual',
    triggerSettings: {},
    state: 'draft',
    source: 'playbook',
    playbook: template.key,
    playbookRecipe: null,
    createdAt: new Date(),
  });
  const previous = await ctx.em.find(StepEntity, { flowId: flow.id, kind: 'send' });
  const nudge = isNudge(template.key);
  const month = kept.some((step) => step.id === 'offer' && step.chosen === MONTH_OFF);
  const templates = {
    ...(flow.triggerSettings.nudgeTemplates as Record<string, string> | undefined),
  };
  const steps: { step: Step; id: string }[] = [];
  for (const one of kept) {
    const spec = specs.get(one.id);
    if (!spec) continue;
    const existing =
      previous.find((step) => step.settings.playbookStep === one.id) ??
      (template.key !== 'welcome' ? previous[0] : undefined);
    const templateKey = month && one.id === 'mail-2' ? 'trial-month-off' : spec.template;
    const saved = nudge && templateKey ? templates[templateKey] : existing?.settings.template;
    const templateId =
      spec.act === 'send' && spec.body
        ? await saveEmail(
            ctx,
            accountId,
            typeof saved === 'string' ? saved : undefined,
            nudge && templateKey
              ? ctx.t(`flows.playbook.nudge.email.${templateKey}`)
              : template.key === 'welcome'
                ? subjectOf(one.title)
                : name,
            { subject: subjectOf(one.title), body: one.body ?? '' },
            nudge
              ? ctx.t('flows.playbook.nudge.fallbackName')
              : template.key === 'welcome'
                ? ctx.t('flows.playbook.welcome.fallbackName')
                : '',
          )
        : null;
    if (nudge && templateKey && templateId) templates[templateKey] = templateId;
    const sendSettings = month && one.id === 'mail-2' ? { ...settings, topic: 'offers' } : settings;
    const step = engineStep(spec, one, sendSettings, templateId, nudge);
    if (step) steps.push({ step, id: one.id });
  }
  if (
    steps.length === 0 ||
    ((template.key === 'welcome' || nudge) && !steps.some(({ step }) => step.kind === 'send'))
  )
    throw refusal('flows.errors.playbookEmpty');
  await ctx.em.nativeDelete(StepEntity, { accountId, flowId: flow.id });
  steps.forEach(({ step, id }, position) => {
    ctx.em.create(StepEntity, {
      accountId,
      flowId: flow.id,
      position,
      kind: step.kind,
      settings:
        template.key === 'welcome' || nudge
          ? { ...step.settings, playbookStep: id }
          : step.settings,
    });
  });
  const trigger = settings.trigger ? partsOf(settings.trigger) : null;
  if (trigger) {
    flow.trigger = trigger.trigger;
    flow.triggerSettings = { ...flow.triggerSettings, ...trigger.triggerSettings };
  }
  if (nudge) flow.triggerSettings = { ...flow.triggerSettings, nudgeTemplates: templates };
  if (template.key === BETA_FEEDBACK && flow.state !== 'on') {
    flow.triggerSettings = { ...flow.triggerSettings, betaStartsAt: new Date().toISOString() };
  }
  if (flow.state !== 'on') activate(ctx, flow);
  Object.assign(flow, {
    state: 'on',
    playbookRecipe: [...kept],
  });
  await flushOrConflict(ctx.em);
  return flow;
}

import { AppError, type Ctx } from '@buffcore/server';
import { type Flow, FlowEntity } from './flow-entity.ts';
import { activate } from './flow-system.ts';
import { firstNoteConnected, monthWords, offerNeed, oldTrial } from './nudge-facts.ts';
import { lockNudges } from './nudge-run.ts';
import { MONTH_OFF, ONBOARDING_NUDGE, TRIAL_NUDGE } from './nudge-vocabulary.ts';
import type { PlaybookTemplate } from './playbook-entity.ts';
import { alreadyOn, refuseOtherSteps, subjectOf, turnOn } from './playbook-flow.ts';
import { businessOf, stepsView } from './playbook-read.ts';
import { type KeptStep, textKey } from './playbook-vocabulary.ts';
import { keepPendingRecipe } from './welcome-recipe.ts';
import { resumeWelcome } from './welcome-run.ts';

function recipeOf(
  ctx: Ctx,
  template: PlaybookTemplate,
  business: string,
  flow: Flow | null,
  steps?: KeptStep[],
) {
  const seen = stepsView(ctx, template, business, flow ?? undefined);
  const kept =
    steps ??
    seen.map(({ id, title, body, chosen }) => ({
      id,
      title,
      ...(body === undefined ? {} : { body }),
      ...(chosen === undefined ? {} : { chosen }),
    }));
  refuseOtherSteps(template, kept);
  const picked = kept.some((step) => step.id === 'offer' && step.chosen === MONTH_OFF);
  const defaultMail = stepsView(ctx, template, business).find((step) => step.id === 'mail-2');
  if (!picked || !defaultMail) return { kept, picked };
  const month = monthWords(ctx, business);
  return {
    picked,
    kept: kept.map((step) =>
      step.id === 'mail-2'
        ? {
            ...step,
            title:
              subjectOf(step.title) === subjectOf(defaultMail.title) ? month.title : step.title,
            body:
              step.body === undefined || step.body === defaultMail.body ? month.body : step.body,
          }
        : step,
    ),
  };
}

export async function changeNudge(
  ctx: Ctx,
  accountId: string,
  template: PlaybookTemplate,
  body: { state: 'on' | 'off'; steps?: KeptStep[] | undefined },
) {
  await ctx.em.transactional(async (em) => {
    const inner = { ...ctx, em };
    await lockNudges(inner, accountId);
    const flow = await em.findOne(FlowEntity, { accountId, playbook: template.key });
    if (body.state === 'off') {
      if (flow?.state === 'on') flow.state = 'paused';
      return;
    }
    if (flow?.state === 'on') {
      if (body.steps) throw alreadyOn();
      return;
    }
    if (template.key === ONBOARDING_NUDGE && !(await firstNoteConnected(inner))) {
      throw new AppError({
        code: 'conflict',
        status: 409,
        messageKey: 'flows.errors.nudgeNeedsEvent',
      });
    }
    const { kept, picked } = recipeOf(inner, template, await businessOf(inner), flow, body.steps);
    if (picked && (await offerNeed(inner))) {
      throw new AppError({
        code: 'conflict',
        status: 409,
        messageKey: 'flows.errors.nudgeNeedsOffers',
      });
    }

    const old = template.key === TRIAL_NUDGE ? await oldTrial(inner, accountId) : undefined;
    const recipeChanged = !flow || JSON.stringify(flow.playbookRecipe) !== JSON.stringify(kept);
    if (flow && recipeChanged) await keepPendingRecipe(inner, accountId, flow.id);
    const made =
      recipeChanged || !flow
        ? await turnOn(
            inner,
            accountId,
            template,
            flow?.name ?? inner.t(textKey(template.key, 'name')),
            kept,
          )
        : flow;
    if (made.state !== 'on') activate(inner, made);
    made.state = 'on';
    made.triggerSettings = { ...made.triggerSettings, nudgeStartsAt: new Date().toISOString() };
    if (old) {
      old.state = 'paused';
      made.triggerSettings = {
        ...made.triggerSettings,
        nudgeOldName: old.name,
        nudgeOldId: old.id,
      };
    }
    if (flow) await resumeWelcome(inner, accountId, flow.id);
  });
}

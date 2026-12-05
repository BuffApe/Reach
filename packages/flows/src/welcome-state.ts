import type { Ctx } from '@buffcore/server';
import { activate } from './flow-system.ts';
import type { PlaybookTemplate } from './playbook-entity.ts';
import { alreadyOn, refuseOtherSteps, turnOn } from './playbook-flow.ts';
import { businessOf, flowsByKey, stepsView } from './playbook-read.ts';
import { type KeptStep, textKey } from './playbook-vocabulary.ts';
import {
  lockWelcome,
  needsSignUps,
  oldWelcome,
  signUpsConnected,
  WELCOME,
} from './playbook-welcome.ts';
import { welcomeDraft } from './welcome-draft.ts';
import { keepPendingRecipe } from './welcome-recipe.ts';
import { resumeWelcome } from './welcome-run.ts';

export async function changeWelcome(
  ctx: Ctx,
  accountId: string,
  template: PlaybookTemplate,
  body: { state: 'on' | 'off'; steps?: KeptStep[] | undefined },
) {
  await ctx.em.transactional(async (em) => {
    const inner = { ...ctx, em };
    await lockWelcome(inner, accountId);
    const flow = (await flowsByKey(inner, accountId)).get(WELCOME);
    if (body.state === 'off') {
      if (flow?.state === 'on') flow.state = 'paused';
      return;
    }
    if (flow) {
      if (flow.state === 'on') {
        if (body.steps) throw alreadyOn();
        return;
      }
      if (body.steps && JSON.stringify(body.steps) !== JSON.stringify(flow.playbookRecipe)) {
        refuseOtherSteps(template, body.steps);
        await keepPendingRecipe(inner, accountId, flow.id);
        await turnOn(inner, accountId, template, flow.name, body.steps);
      }
      activate(inner, flow);
      flow.state = 'on';
      flow.triggerSettings = { ...flow.triggerSettings, welcomeStartsAt: new Date().toISOString() };
      await resumeWelcome(inner, accountId, flow.id);
      return;
    }
    if (!(await signUpsConnected(inner))) throw needsSignUps();
    const business = await businessOf(inner);
    const steps =
      body.steps ??
      stepsView(inner, template, business, undefined, await welcomeDraft(inner, business));
    refuseOtherSteps(template, steps);
    const old = await oldWelcome(inner, accountId);
    const made = await turnOn(inner, accountId, template, inner.t(textKey(WELCOME, 'name')), steps);
    made.triggerSettings = { ...made.triggerSettings, welcomeStartsAt: new Date().toISOString() };
    if (old) {
      old.state = 'paused';
      old.triggerSettings = { ...old.triggerSettings, welcomeTakenOver: true };
      made.triggerSettings = { ...made.triggerSettings, welcomeOldName: old.name };
    }
  });
}

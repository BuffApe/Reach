import { AppError, type Ctx } from '@buffcore/server';
import { type Flow, FlowEntity, StepEntity } from './flow-entity.ts';
import { want } from './flow-step.ts';

export const WELCOME = 'welcome';
export const SIGN_UP = 'signed_up';

export const needsSignUps = () =>
  new AppError({ code: 'conflict', status: 409, messageKey: 'flows.errors.welcomeNeedsEvents' });

export async function signUpsConnected(ctx: Ctx) {
  const found = await want<{ connected: boolean }>(ctx, 'contacts.has_sign_ups', {});
  return 'done' in found && found.done.connected;
}

/** Match the old welcome flow by name, trigger and recipe before offering to turn it off. */
export async function oldWelcome(ctx: Ctx, accountId: string): Promise<Flow | undefined> {
  const candidates = await ctx.em.find(FlowEntity, {
    accountId,
    state: 'on',
    trigger: 'event',
    playbook: null,
    name: {
      $in: [
        ctx.t('flows.playbook.welcome.oldName'),
        'Welcome new people',
        'Dar la bienvenida a personas nuevas',
      ],
    },
  });
  for (const flow of candidates) {
    if (flow.triggerSettings.event !== SIGN_UP) continue;
    const steps = await ctx.em.find(StepEntity, { accountId, flowId: flow.id, kind: 'send' });
    if (
      steps.length === 1 &&
      steps[0]?.settings.channel === 'email' &&
      steps[0].settings.transactional !== true &&
      (steps[0].settings.topic === undefined || steps[0].settings.topic === 'updates')
    )
      return flow;
  }
}

/** Serialize activation, pausing and incoming sign-ups for the same workspace. */
export async function lockWelcome(ctx: Ctx, accountId: string) {
  await ctx.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
    `welcome:${accountId}`,
  ]);
}

import type { Ctx } from '@buffcore/server';
import type { Flow } from './flow-entity.ts';
import { firstNoteConnected, monthWords, offerNeed, oldTrial } from './nudge-facts.ts';
import { nudgeProgress } from './nudge-progress.ts';
import { ONBOARDING_NUDGE, TRIAL_NUDGE } from './nudge-vocabulary.ts';
import { pauseOf } from './pause.ts';
import { stepKey } from './playbook-vocabulary.ts';
import { weeklyLimitOf } from './weekly-limit.ts';

export async function nudgeRead(
  ctx: Ctx,
  accountId: string,
  key: string,
  business: string,
  flow?: Flow,
) {
  const trial = key === TRIAL_NUDGE;
  const on = flow?.state === 'on';
  const [needsFirstNote, missingOffer, old, pause, progress, limit] = await Promise.all([
    key === ONBOARDING_NUDGE && !on
      ? firstNoteConnected(ctx).then((connected) => !connected)
      : false,
    trial && !on ? offerNeed(ctx) : null,
    trial && !on ? oldTrial(ctx, accountId) : undefined,
    on ? pauseOf(ctx, accountId) : null,
    flow ? nudgeProgress(ctx, flow) : null,
    trial ? null : weeklyLimitOf(ctx, accountId),
  ]);
  return {
    needsFirstNote,
    offerNeed: missingOffer,
    month: trial ? monthWords(ctx, business) : null,
    plain: trial
      ? {
          title: ctx.t(stepKey(TRIAL_NUDGE, 'mail-2'), { business }),
          body: ctx.t(stepKey(TRIAL_NUDGE, 'mail-2', 'body'), { business }),
        }
      : null,
    takeover: old?.name ?? null,
    takenOver:
      typeof flow?.triggerSettings.nudgeOldName === 'string'
        ? flow.triggerSettings.nudgeOldName
        : null,
    pause: pause?.pausedAt
      ? { updateId: pause.heldBy === 'reach' ? null : (pause.pausedBy ?? null) }
      : null,
    limit,
    progress,
  };
}

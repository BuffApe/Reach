export const TRIAL_NUDGE = 'trial-ending';
export const ONBOARDING_NUDGE = 'onboarding';
export const FIRST_NOTE = 'note_created';
export const PAID = 'order_paid';
export const TRIAL_ENDED = 'trial_ended';
export const MONTH_OFF = 'month';

export const isNudge = (
  key: string | null | undefined,
): key is typeof TRIAL_NUDGE | typeof ONBOARDING_NUDGE =>
  key === TRIAL_NUDGE || key === ONBOARDING_NUDGE;

export const retiredTrial = (key: string | null | undefined) =>
  key === 'trial' || key === 'trial-month-off';

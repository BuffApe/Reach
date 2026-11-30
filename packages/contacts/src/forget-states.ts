/** Where a forget stands: in its hold, run, kept (stopped during the hold) or failed and tried again. */
export const FORGET_STATES = ['waiting', 'done', 'cancelled', 'failed'] as const;
export type ForgetState = (typeof FORGET_STATES)[number];

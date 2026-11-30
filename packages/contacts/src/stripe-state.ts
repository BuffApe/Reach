import { decrypt, encrypt } from '@buffcore/db';

/** How long she has on Stripe's page before the way back is refused and she starts again. */
export const STATE_MINUTES = 30;

/**
 * The `state` Reach sends to Stripe and checks when she comes back (C-110): sealed with BuffCore's
 * encryption key, so nobody can make or change one, and it holds who started it and until when. It is
 * checked on her return, which must come from the same person in the same workspace, in time.
 */
export const makeState = (accountId: string, userId: string, now: Date) =>
  encrypt(
    JSON.stringify({
      account: accountId,
      user: userId,
      until: now.getTime() + STATE_MINUTES * 60_000,
    }),
  );

/** Whether a `state` that came back is one this person started here, and is still good. */
export function stateHolds(state: string, accountId: string, userId: string, now: Date) {
  try {
    const sealed = JSON.parse(decrypt(state)) as {
      account?: unknown;
      user?: unknown;
      until?: unknown;
    };
    return (
      sealed.account === accountId &&
      sealed.user === userId &&
      typeof sealed.until === 'number' &&
      sealed.until >= now.getTime()
    );
  } catch {
    return false;
  }
}

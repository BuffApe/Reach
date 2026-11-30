import type { Ctx } from '@buffcore/server';
import { announce, MEASURES } from './measure-events.ts';

/**
 * A workspace's sign-up, said in the write that made it: identity declares `member_signed_up` but
 * nothing emits it yet, so Reach answers identity's sign-up hook point itself. It is the moment the
 * first-message time counts from. A workspace made before this has none, and says nothing of it.
 */
export const signUpAnswer = {
  to: 'identity.onSignup',
  answer: (ctx: Ctx, signup: { accountId: string; at: Date }) =>
    announce(ctx, signup.accountId, MEASURES.signedUp, {}, { at: signup.at }),
};

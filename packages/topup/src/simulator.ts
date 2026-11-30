import { uuidv7 } from '@buffcore/db';
import type { Provider } from './provider.ts';

/**
 * The provider with no one behind it: development and tests use it, and nothing leaves the process.
 * Its "page to pay on" is the address she is sent back to, so the way back runs end to end. A payment
 * goes through when it is asked about, unless `simulate` said it failed first. It is the email
 * simulator's counterpart: where that bounces `bounce@…`, this fails what a test or a person says to.
 */
export const simulator: Provider = {
  kind: 'simulator',
  start: async (_ctx, session) => ({ providerId: `sim_${uuidv7()}`, url: session.returnUrl }),
  result: async () => 'paid',
};

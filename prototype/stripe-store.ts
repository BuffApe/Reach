/**
 * Her real Stripe account (C-110): connecting on Stripe's own page, coming back connected or not,
 * reading again when she asks, and disconnecting. The prototype can't leave for Stripe, so
 * "Connect Stripe" comes back at once, as the top-up does (C-012); declining, failing and the page
 * on its way are states a journey or a seed sets.
 */

export type StripeStatus =
  | 'none'
  | 'opening'
  | 'declined'
  | 'failed'
  | 'connected'
  | 'disconnected';

export interface StripeLink {
  status: StripeStatus;
  /** Just back from Stripe: how many customers it found, before the review opens. */
  fresh: boolean;
  /** When Reach last read her customers; none until the first read. */
  readAt: string | null;
}

export const noStripe: StripeLink = { status: 'none', fresh: false, readAt: null };

export type StripeAction =
  | { type: 'stripe-connect' }
  | { type: 'stripe-open' }
  | { type: 'stripe-decline' }
  | { type: 'stripe-fail' }
  | { type: 'stripe-seen' }
  | { type: 'stripe-read' }
  | { type: 'stripe-disconnect' };

/** Reading, connecting or disconnecting needs the network; offline, Stripe's page never opens. */
export function reduceStripe(
  s: StripeLink,
  a: StripeAction,
  now: string,
  offline: boolean,
): StripeLink {
  switch (a.type) {
    case 'stripe-connect':
      if (s.status === 'connected') return s;
      return offline
        ? { ...s, status: 'failed', fresh: false }
        : { status: 'connected', fresh: true, readAt: now };
    case 'stripe-open':
      return s.status === 'connected' ? s : { ...s, status: 'opening', fresh: false };
    case 'stripe-decline':
      return s.status === 'connected' ? s : { ...s, status: 'declined', fresh: false };
    case 'stripe-fail':
      return s.status === 'connected' ? s : { ...s, status: 'failed', fresh: false };
    case 'stripe-seen':
      return { ...s, fresh: false };
    case 'stripe-read':
      // Each read is a new import with its own review (C-010); nothing is added before it.
      return s.status !== 'connected' || offline ? s : { ...s, fresh: false, readAt: now };
    case 'stripe-disconnect':
      // Reach's access at Stripe ends and its key is gone; the people already in stay.
      return s.status !== 'connected' || offline
        ? s
        : { ...s, status: 'disconnected', fresh: false };
  }
}

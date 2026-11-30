/**
 * Her real Stripe account as named states (C-110): just back with the customers found, declined on
 * Stripe's page, Stripe not answering, connected some days later, and disconnected with her people
 * kept. Each is played from the real actions.
 */
import { type Action, type Page, reduce } from './store.ts';

export type StripeState =
  | 'stripe-found'
  | 'stripe-declined'
  | 'stripe-failed'
  | 'stripe-connected'
  | 'stripe-disconnected';

const P = 'prototype.group.people';

/** The panel's words for each state. */
export const stripeStates = [
  { key: 'stripe-found', label: 'prototype.state.stripeFound', group: P },
  { key: 'stripe-declined', label: 'prototype.state.stripeDeclined', group: P },
  { key: 'stripe-failed', label: 'prototype.state.stripeFailed', group: P },
  { key: 'stripe-connected', label: 'prototype.state.stripeConnected', group: P },
  { key: 'stripe-disconnected', label: 'prototype.state.stripeDisconnected', group: P },
] as const;

const KEYS = new Set<string>(stripeStates.map((s) => s.key));
export const isStripeState = (state: string): state is StripeState => KEYS.has(state);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/**
 * A page for one state: `start` is her workspace before anyone is in; `later` is days on, with her
 * Stripe customers brought in (`withPeople`).
 */
export function seedStripe(state: StripeState, start: Page, later: Page): Page {
  const choose: Action = { type: 'people-source', source: 'stripe' };
  switch (state) {
    case 'stripe-found':
      return play(start, choose, { type: 'stripe-connect' });
    case 'stripe-declined':
      return play(start, choose, { type: 'stripe-open' }, { type: 'stripe-decline' });
    case 'stripe-failed':
      return play(start, choose, { type: 'stripe-open' }, { type: 'stripe-fail' });
    case 'stripe-connected':
      return play(later, { type: 'go', screen: 'stripe' });
    case 'stripe-disconnected':
      return play(later, { type: 'go', screen: 'stripe' }, { type: 'stripe-disconnect' });
  }
}

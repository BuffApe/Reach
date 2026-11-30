/**
 * Her real Stripe account (C-110), once it is connected: days later she reads it again and the
 * review names who is new; she disconnects and her people stay. And when it doesn't connect: she
 * says no on Stripe's page, then tries again.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const account: Journey = {
  key: 'j-stripe-account',
  title: 'prototype.jStripeAccount',
  base: 'stripe-connected',
  steps: [
    { screen: 'stripe', caption: 'prototype.jStripeAccount.connected', actions: [] },
    {
      screen: 'import-review',
      caption: 'prototype.jStripeAccount.again',
      actions: [
        { type: 'stripe-read' },
        { type: 'people-source', source: 'stripe' },
        { type: 'people-review' },
      ],
    },
    {
      screen: 'stripe',
      caption: 'prototype.jStripeAccount.back',
      actions: [{ type: 'go', screen: 'stripe' }],
    },
    {
      screen: 'stripe',
      caption: 'prototype.jStripeAccount.disconnect',
      actions: [{ type: 'stripe-disconnect' }],
    },
  ],
};

const declined: Journey = {
  key: 'j-stripe-declined',
  title: 'prototype.jStripeDeclined',
  base: 'stripe',
  steps: [
    {
      screen: 'stripe',
      caption: 'prototype.jStripeDeclined.opening',
      actions: [{ type: 'stripe-open' }],
    },
    {
      screen: 'stripe',
      caption: 'prototype.jStripeDeclined.declined',
      actions: [{ type: 'stripe-decline' }],
    },
    {
      screen: 'stripe',
      caption: 'prototype.jStripeDeclined.again',
      actions: [{ type: 'stripe-connect' }],
    },
  ],
};

export const stripeJourneys: Journey[] = [account, declined];

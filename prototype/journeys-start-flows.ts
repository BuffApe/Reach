/**
 * Waitlist and payments start flows (C-136), played in the prototype's app. Maya turns on Welcome
 * them when they join from her waitlist's page, in its sheet, in one step; Priya gives her first
 * name on the page, confirms,
 * is greeted by it, and the welcome counts her. Tomas's payment, read from Stripe 3 minutes ago,
 * starts Maya's thank-you, whose first step picks its start and whose email adds his plan.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { waitlister } from './data/start-flows.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const W = 'prototype.jStartWaitlist';
const P = 'prototype.jStartPaid';

const waitlist: Journey = {
  key: 'j-start-waitlist',
  title: W,
  base: 'waitlist-week',
  steps: [
    { screen: 'playbook', caption: `${W}.playbook`, actions: [] },
    { screen: 'playbook', caption: `${W}.sheet`, actions: [{ type: 'flows-welcome-sheet' }] },
    { screen: 'playbook', caption: `${W}.on`, actions: [{ type: 'flows-welcome-on' }] },
    {
      screen: 'waitlist-page',
      caption: `${W}.page`,
      actions: [
        { type: 'waitlist-visit' },
        { type: 'waitlist-first', text: waitlister.first },
        { type: 'waitlist-email', text: waitlister.email },
      ],
    },
    { screen: 'waitlist-page', caption: `${W}.sent`, actions: [{ type: 'waitlist-join' }] },
    { screen: 'waitlist-page', caption: `${W}.place`, actions: [{ type: 'waitlist-confirm' }] },
    {
      screen: 'playbook',
      caption: `${W}.back`,
      actions: [{ type: 'playbook-open', id: 'waitlist' }],
    },
  ],
};

const paid: Journey = {
  key: 'j-start-paid',
  title: P,
  base: 'stripe-connected',
  steps: [
    { screen: 'stripe', caption: `${P}.stripe`, actions: [] },
    { screen: 'flow', caption: `${P}.flow`, actions: [{ type: 'flows-paid-sample' }] },
    {
      screen: 'flow',
      caption: `${P}.start`,
      actions: [{ type: 'flows-off' }, { type: 'flows-step', step: 'when' }],
    },
    {
      screen: 'template',
      caption: `${P}.template`,
      actions: [{ type: 'flows-step-close' }, { type: 'tpl-open', id: 'thanks' }],
    },
  ],
};

export const startFlowsJourneys: readonly Journey[] = [waitlist, paid];

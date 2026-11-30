/**
 * J4 and J5 in Maya's workspace (C-035 to C-037). The waitlist: she reads its confirmation email,
 * turns it on and copies its link; a visitor joins with an email and confirms; a week on she reads
 * the line, sees Home's milestone, lets the first 50 in, changes the reward and is warned, and
 * closes it. The updates sent once: the launch started as a draft, the beta ask turned on for each
 * one who joins (PLAY-06), the investor update read whole, changed and sent. The nudges: the trial
 * one says what its month off needs, takes over her older flow and runs a week; the onboarding one
 * waits for her app's event, then runs a week.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { LET_IN, visitor, waitlistWords } from './data/waitlist.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const open = (id: string): Action => ({ type: 'playbook-open', id });
const step = (screen: Screen, caption: string, ...actions: Action[]) => ({
  screen,
  caption,
  actions,
});

const waitlist: Journey = {
  key: 'j-waitlist',
  title: 'prototype.jWaitlist',
  base: 'waitlist-ready',
  steps: [
    step('playbook', 'prototype.jWaitlist.email', { type: 'playbook-edit', step: 'confirm' }),
    step(
      'playbook',
      'prototype.jWaitlist.on',
      { type: 'playbook-close-edit' },
      { type: 'waitlist-on' },
    ),
    step('playbook', 'prototype.jWaitlist.copy', { type: 'waitlist-copy', what: 'link' }),
    step('waitlist-page', 'prototype.jWaitlist.visit', { type: 'waitlist-visit' }),
    step(
      'waitlist-page',
      'prototype.jWaitlist.join',
      { type: 'waitlist-email', text: visitor.email },
      { type: 'waitlist-join' },
    ),
    step('waitlist-page', 'prototype.jWaitlist.confirm', { type: 'waitlist-confirm' }),
    step('playbook', 'prototype.jWaitlist.week', open('waitlist'), { type: 'waitlist-week' }),
    step('home', 'prototype.jWaitlist.home', { type: 'go', screen: 'home' }),
    step(
      'playbook',
      'prototype.jWaitlist.let',
      open('waitlist'),
      { type: 'waitlist-let' },
      { type: 'waitlist-let-text', text: `${LET_IN}` },
    ),
    step('playbook', 'prototype.jWaitlist.sent', { type: 'waitlist-let-send' }),
    step(
      'playbook',
      'prototype.jWaitlist.reward',
      { type: 'waitlist-reward-edit' },
      { type: 'waitlist-reward-text', text: waitlistWords.rewardNew },
      { type: 'waitlist-reward-save' },
    ),
    step('playbook', 'prototype.jWaitlist.keep', { type: 'waitlist-reward-close' }),
    step('playbook', 'prototype.jWaitlist.off', { type: 'waitlist-off' }),
    step('waitlist-page', 'prototype.jWaitlist.closed', { type: 'waitlist-visit' }),
  ],
};

const once: Journey = {
  key: 'j-once',
  title: 'prototype.jOnce',
  base: 'once-launch',
  steps: [
    step('playbook', 'prototype.jOnce.launch', open('launch')),
    step('update', 'prototype.jOnce.started', { type: 'once-start', id: 'launch' }),
    step('playbook', 'prototype.jOnce.back', open('launch')),
    step('playbook', 'prototype.jOnce.beta', open('beta-feedback')),
    // PLAY-06: or each new beta user, two weeks after they join, turned on as a playbook.
    step('playbook', 'prototype.jOnce.betaJoins', { type: 'once-when', when: 'joins' }),
    step('playbook', 'prototype.jOnce.betaOn', { type: 'playbook-on' }),
    step('playbook', 'prototype.jOnce.investor', open('investor')),
    step('playbook', 'prototype.jOnce.read', { type: 'once-review' }),
    step('playbook', 'prototype.jOnce.change', {
      type: 'once-body',
      text: 'Hi Priya,\n\nThis month: 41 paying teams, up 6. Thank you for the intro to Northwind.\n\nMaya',
    }),
    step('playbook', 'prototype.jOnce.send', { type: 'once-send' }),
    step('playbook', 'prototype.jOnce.done', { type: 'once-close' }),
  ],
};

const nudges: Journey = {
  key: 'j-nudges',
  title: 'prototype.jNudges',
  base: 'nudge-trial',
  steps: [
    step('playbook', 'prototype.jNudges.trial', open('trial-ending')),
    // PLAY-06: a month off in the second email needs a yes to offers; without one, she keeps none.
    step('playbook', 'prototype.jNudges.month', {
      type: 'playbook-choose',
      step: 'offer',
      option: 'month',
    }),
    step(
      'playbook',
      'prototype.jNudges.on',
      { type: 'playbook-choose', step: 'offer', option: 'none' },
      { type: 'nudge-on' },
    ),
    step('playbook', 'prototype.jNudges.week', { type: 'nudge-week' }),
    step('playbook', 'prototype.jNudges.onboarding', open('onboarding')),
    step('playbook', 'prototype.jNudges.event', { type: 'nudge-event' }),
    step('playbook', 'prototype.jNudges.ready', { type: 'nudge-on' }),
    step('playbook', 'prototype.jNudges.later', { type: 'nudge-week' }),
  ],
};

export const founderJourneys: Journey[] = [waitlist, once, nudges];

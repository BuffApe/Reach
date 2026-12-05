/**
 * Timing you can set (C-138), played in the prototype's app: Maya's onboarding flow waits up to 5
 * days for her product's `setup_done`, ends at Decide for anyone who did it while waiting, and
 * nudges the rest at 9 AM their time on a weekday; it stops when they reply or pay, and she adds
 * one more event; the people it stopped for say why; the welcome series stops on a reply too.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { ONBOARDING } from './data/timing.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const timing: Journey = {
  key: 'j-timing',
  title: 'prototype.jTiming',
  base: 'section-reaches',
  steps: [
    {
      screen: 'flow',
      caption: 'prototype.jTiming.flow',
      actions: [{ type: 'flows-timing-sample' }],
    },
    {
      screen: 'flow',
      caption: 'prototype.jTiming.wait',
      actions: [{ type: 'flows-off' }, { type: 'flows-step', step: 'wait' }],
    },
    {
      screen: 'flow',
      caption: 'prototype.jTiming.morning',
      actions: [{ type: 'flows-step-close' }, { type: 'flows-step', step: 'morning' }],
    },
    {
      screen: 'flow',
      caption: 'prototype.jTiming.decide',
      actions: [{ type: 'flows-step-close' }, { type: 'flows-choose', step: 'did', option: 'end' }],
    },
    {
      screen: 'flow',
      caption: 'prototype.jTiming.stops',
      actions: [
        { type: 'flows-stop-adding', flow: ONBOARDING },
        { type: 'flows-stop-add', flow: ONBOARDING, event: 'note_created' },
      ],
    },
    {
      screen: 'flow-people',
      caption: 'prototype.jTiming.people',
      actions: [{ type: 'go', screen: 'flow-people' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jTiming.welcome',
      actions: [{ type: 'playbook-open', id: 'welcome' }],
    },
  ],
};

export const timingJourneys: readonly Journey[] = [timing];

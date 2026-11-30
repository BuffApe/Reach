/**
 * Keep using Gmail (C-099): from Lines she adds her Gmail, types its address, sends a test too
 * early, Gmail's confirmation lands in Reach with its code, the test comes back, and the line is
 * kept. No password is asked for at any step.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { forwarded } from './data/forward.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const gmail: Journey = {
  key: 'j-keep-gmail',
  title: 'prototype.jKeepGmail',
  base: 'lines-several',
  steps: [
    {
      screen: 'lines',
      caption: 'prototype.jKeepGmail.choose',
      actions: [{ type: 'lines-choose', open: true }],
    },
    {
      screen: 'lines-forward',
      caption: 'prototype.jKeepGmail.gmail',
      actions: [{ type: 'lines-forward' }, { type: 'forward-provider', provider: 'gmail' }],
    },
    {
      screen: 'lines-forward',
      caption: 'prototype.jKeepGmail.address',
      actions: [{ type: 'forward-from', from: forwarded.from }],
    },
    {
      screen: 'lines-forward',
      caption: 'prototype.jKeepGmail.early',
      actions: [{ type: 'forward-test' }],
    },
    {
      screen: 'lines-forward',
      caption: 'prototype.jKeepGmail.code',
      actions: [{ type: 'forward-confirmation' }],
    },
    {
      screen: 'lines-forward',
      caption: 'prototype.jKeepGmail.works',
      actions: [{ type: 'forward-test' }],
    },
    { screen: 'lines', caption: 'prototype.jKeepGmail.kept', actions: [{ type: 'forward-keep' }] },
  ],
};

export const forwardJourneys: Journey[] = [gmail];

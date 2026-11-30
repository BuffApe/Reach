/**
 * The journey through Lines (C-060): from More to her three addresses, one line's page, naming what
 * it is for, and adding another. It ends on Lines, with the tab bar under it.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { buffapeJourneys } from './journeys-buffape.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const seeLines: Journey = {
  key: 'j-lines',
  title: 'prototype.jLines',
  base: 'domain-ready',
  steps: [
    { screen: 'more', caption: 'prototype.jLines.more', actions: go('more') },
    { screen: 'lines', caption: 'prototype.jLines.lines', actions: go('lines') },
    {
      screen: 'line',
      caption: 'prototype.jLines.line',
      actions: [{ type: 'lines-open', id: 'hello' }],
    },
    {
      screen: 'line',
      caption: 'prototype.jLines.name',
      actions: [{ type: 'lines-purpose', id: 'hello', purpose: 'signups' }],
    },
    { screen: 'lines', caption: 'prototype.jLines.back', actions: go('lines') },
    { screen: 'lines', caption: 'prototype.jLines.add', actions: [{ type: 'lines-add' }] },
  ],
};

// BuffApe's own workspace (C-087) follows Maya's lines: journey 7, from each phone.
export const linesJourneys: readonly Journey[] = [seeLines, ...buffapeJourneys];

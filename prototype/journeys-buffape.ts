/**
 * Journey 7 as the first release has it (C-087): BuffApe, customer zero, on its own workspace. The
 * owner opens its lines on two domains and one used for login codes; the same screens on a
 * teammate's phone and on the watcher's; then a record breaks on its product's domain and is fixed.
 * The second team (J7 step 6) waits for teams (C-073).
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action => ({ type: 'go', screen });
const phone = (member: string): Action => ({ type: 'buffape-phone', member });
const open = (id: string): Action => ({ type: 'lines-open', id });
const K = 'prototype.jBuffApe';

const eachPhone: Journey = {
  key: 'j-buffape',
  title: K,
  base: 'buffape-home',
  steps: [
    { screen: 'home', caption: `${K}.home`, actions: [] },
    { screen: 'more', caption: `${K}.more`, actions: [go('more')] },
    { screen: 'lines', caption: `${K}.lines`, actions: [go('lines')] },
    { screen: 'line', caption: `${K}.codes`, actions: [open('bx-signup')] },
    { screen: 'lines', caption: `${K}.mate`, actions: [phone('bx-nia'), go('lines')] },
    { screen: 'line', caption: `${K}.mateCodes`, actions: [open('bx-signup')] },
    { screen: 'lines', caption: `${K}.watcher`, actions: [phone('bx-helen'), go('lines')] },
    { screen: 'line', caption: `${K}.watcherLine`, actions: [open('bx-hello')] },
    { screen: 'home', caption: `${K}.watcherHome`, actions: [go('home')] },
  ],
};

const H = 'prototype.jBuffApeHeld';

const recordBreaks: Journey = {
  key: 'j-buffape-held',
  title: H,
  base: 'buffape-lines',
  steps: [
    { screen: 'lines', caption: `${H}.lines`, actions: [{ type: 'buffape-break' }] },
    { screen: 'line', caption: `${H}.line`, actions: [open('bx-support')] },
    { screen: 'home', caption: `${H}.home`, actions: [go('home')] },
    { screen: 'home', caption: `${H}.watcher`, actions: [phone('bx-helen')] },
    { screen: 'domain', caption: `${H}.fix`, actions: [phone('bx-dalia'), go('domain')] },
    {
      screen: 'lines',
      caption: `${H}.fixed`,
      actions: [{ type: 'domain-check' }, go('lines')],
    },
  ],
};

export const buffapeJourneys: readonly Journey[] = [eachPhone, recordBreaks];

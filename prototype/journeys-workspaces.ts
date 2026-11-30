/**
 * Sam works in Maya's workspace, and in his own (C-126): he joins her team with his own kept, More
 * names the workspace open, he switches to his own and back, sees her balance without Add money,
 * and when Maya removes him, hers drops off and his own opens.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { JOIN_CODE } from './data/join.ts';
import { sam } from './data/team.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const samWorks: Journey = {
  key: 'j-workspaces',
  title: 'prototype.jWorkspaces',
  base: 'section-more',
  steps: [
    {
      screen: 'join',
      caption: 'prototype.jWorkspaces.join',
      actions: [
        { type: 'team-invite' },
        { type: 'team-email', email: sam.email },
        { type: 'team-send' },
        { type: 'join-open', state: 'invite', own: true },
        { type: 'join-start' },
        { type: 'join-code', code: JOIN_CODE },
        { type: 'join-confirm' },
      ],
    },
    { screen: 'home', caption: 'prototype.jWorkspaces.home', actions: [{ type: 'join-home' }] },
    { screen: 'more', caption: 'prototype.jWorkspaces.more', actions: go('more') },
    { screen: 'workspaces', caption: 'prototype.jWorkspaces.list', actions: go('workspaces') },
    {
      screen: 'home',
      caption: 'prototype.jWorkspaces.own',
      actions: [{ type: 'workspaces-open', id: 'own' }],
    },
    { screen: 'workspaces', caption: 'prototype.jWorkspaces.back', actions: go('workspaces') },
    {
      screen: 'home',
      caption: 'prototype.jWorkspaces.team',
      actions: [{ type: 'workspaces-open', id: 'team' }],
    },
    { screen: 'balance', caption: 'prototype.jWorkspaces.balance', actions: go('balance') },
    {
      screen: 'home',
      caption: 'prototype.jWorkspaces.dropped',
      actions: [{ type: 'workspaces-drop' }],
    },
  ],
};

export const workspacesJourneys: readonly Journey[] = [samWorks];

/**
 * The journey through Team (C-072): from More to just her, inviting Sam, the invite waiting and sent
 * again, Sam accepting, changing Sam's role, removing Sam and taking it back. It ends on Sam's page.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { sam } from './data/team.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const inviteSam: Journey = {
  key: 'j-team',
  title: 'prototype.jTeam',
  base: 'section-more',
  steps: [
    { screen: 'more', caption: 'prototype.jTeam.more', actions: go('more') },
    { screen: 'team', caption: 'prototype.jTeam.alone', actions: go('team') },
    {
      screen: 'team-invite',
      caption: 'prototype.jTeam.invite',
      actions: [{ type: 'team-invite' }],
    },
    {
      screen: 'team-sent',
      caption: 'prototype.jTeam.sent',
      actions: [{ type: 'team-email', email: sam.email }, { type: 'team-send' }],
    },
    { screen: 'team', caption: 'prototype.jTeam.pending', actions: go('team') },
    {
      screen: 'team-person',
      caption: 'prototype.jTeam.resend',
      actions: [
        { type: 'team-open', id: 'invite-1' },
        { type: 'team-resend', id: 'invite-1' },
      ],
    },
    {
      screen: 'team',
      caption: 'prototype.jTeam.joined',
      actions: [{ type: 'team-accept', id: 'invite-1' }],
    },
    {
      screen: 'team-person',
      caption: 'prototype.jTeam.role',
      actions: [{ type: 'team-open', id: 'member-2' }],
    },
    {
      screen: 'team-person',
      caption: 'prototype.jTeam.watcher',
      actions: [{ type: 'team-set-role', id: 'member-2', role: 'watcher' }],
    },
    {
      screen: 'team',
      caption: 'prototype.jTeam.removed',
      actions: [{ type: 'team-remove', id: 'member-2' }],
    },
    { screen: 'team-person', caption: 'prototype.jTeam.undo', actions: [{ type: 'team-undo' }] },
  ],
};

export const teamJourneys: readonly Journey[] = [inviteSam];

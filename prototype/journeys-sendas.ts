/**
 * The founder's ask, "my partner can send on my behalf, with my permission" (C-113): from Lines to
 * her own address, picking when it ends, letting Sam, Sam answering as her, taking it back, Sam
 * trying after, his phone, and a shared address's sender name. Maya invites Sam, and Sam joins from
 * the invitation (C-124) with his own address. And choosing what buzzes her phone (C-024): from
 * More to alerts, one kind off, quiet hours later, then everything off.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { JOIN_CODE } from './data/join.ts';
import { SAM_ID, samReply } from './data/send-as.ts';
import { sam } from './data/team.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

/** Sam answers Marcus as Maya: it goes under her yes, or nothing goes. */
const samSends: Action = { type: 'sendas-send', line: 'maya', member: SAM_ID, ...samReply };

const sendOnMyBehalf: Journey = {
  key: 'j-send-as',
  title: 'prototype.jSendAs',
  base: 'send-as-lines',
  steps: [
    { screen: 'lines', caption: 'prototype.jSendAs.lines', actions: go('lines') },
    {
      screen: 'line',
      caption: 'prototype.jSendAs.mine',
      actions: [{ type: 'lines-open', id: 'maya' }],
    },
    {
      screen: 'line',
      caption: 'prototype.jSendAs.until',
      actions: [{ type: 'sendas-until', line: 'maya', until: 'tomorrow' }],
    },
    {
      screen: 'line',
      caption: 'prototype.jSendAs.grant',
      actions: [{ type: 'sendas-grant', line: 'maya', member: SAM_ID, by: 'maya' }],
    },
    { screen: 'line', caption: 'prototype.jSendAs.used', actions: [samSends] },
    {
      screen: 'line',
      caption: 'prototype.jSendAs.back',
      actions: [{ type: 'sendas-take-back', line: 'maya' }],
    },
    { screen: 'line', caption: 'prototype.jSendAs.tried', actions: [samSends] },
    {
      screen: 'line',
      caption: 'prototype.jSendAs.sam',
      actions: [{ type: 'sendas-viewer', viewer: 'teammate' }],
    },
    {
      screen: 'line',
      caption: 'prototype.jSendAs.shared',
      actions: [
        { type: 'sendas-viewer', viewer: 'owner' },
        { type: 'lines-open', id: 'hello' },
      ],
    },
  ],
};

const chooseAlerts: Journey = {
  key: 'j-alerts',
  title: 'prototype.jAlerts',
  base: 'section-more',
  steps: [
    { screen: 'more', caption: 'prototype.jAlerts.more', actions: go('more') },
    { screen: 'alerts', caption: 'prototype.jAlerts.on', actions: go('alerts') },
    {
      screen: 'alerts',
      caption: 'prototype.jAlerts.kind',
      actions: [{ type: 'alerts-kind', kind: 'milestone', on: false }],
    },
    {
      screen: 'alerts',
      caption: 'prototype.jAlerts.quiet',
      actions: [{ type: 'alerts-quiet-from', time: '22:00' }],
    },
    {
      screen: 'alerts',
      caption: 'prototype.jAlerts.off',
      actions: [{ type: 'alerts-all', on: false }],
    },
  ],
};

/** Maya invites Sam with an address of his own, and Sam joins from the invitation (C-072, C-113, C-124). */
const samJoins: Journey = {
  key: 'j-join',
  title: 'prototype.jJoin',
  base: 'section-more',
  steps: [
    { screen: 'team', caption: 'prototype.jJoin.team', actions: go('team') },
    {
      screen: 'team-invite',
      caption: 'prototype.jJoin.invite',
      actions: [{ type: 'team-invite' }, { type: 'team-email', email: sam.email }],
    },
    { screen: 'team-sent', caption: 'prototype.jJoin.sent', actions: [{ type: 'team-send' }] },
    {
      screen: 'join',
      caption: 'prototype.jJoin.open',
      actions: [{ type: 'join-open', state: 'invite' }],
    },
    { screen: 'join', caption: 'prototype.jJoin.code', actions: [{ type: 'join-start' }] },
    {
      screen: 'join',
      caption: 'prototype.jJoin.joined',
      actions: [{ type: 'join-code', code: JOIN_CODE }, { type: 'join-confirm' }],
    },
    { screen: 'home', caption: 'prototype.jJoin.home', actions: [{ type: 'join-home' }] },
    {
      screen: 'team',
      caption: 'prototype.jJoin.maya',
      actions: [{ type: 'sendas-viewer', viewer: 'owner' }, ...go('team')],
    },
    {
      screen: 'team-person',
      caption: 'prototype.jJoin.address',
      actions: [{ type: 'team-open', id: SAM_ID }],
    },
  ],
};

export const sendAsJourneys: readonly Journey[] = [sendOnMyBehalf, samJoins, chooseAlerts];

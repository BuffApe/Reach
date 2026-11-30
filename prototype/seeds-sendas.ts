/**
 * Own addresses and sending as a teammate (C-113), alerts (C-024), Sam joining (C-124) and working in
 * Maya's workspace and his own (C-126), as named states. Each is built
 * by playing real store actions on the workspace with her address connected and Sam on her team;
 * yesterday's yes, which ended by itself, is sample data.
 */
import { pastGrant, pastUse, SAM_ID, samReply } from './data/send-as.ts';
import { sam } from './data/team.ts';
import type { JoinState } from './join-store.ts';
import { type Action, type Page, reduce } from './store.ts';

export type SendAsState =
  | 'send-as-lines'
  | 'send-as-none'
  | 'send-as-allowed'
  | 'send-as-ended'
  | 'send-as-taken'
  | 'send-as-tried'
  | 'send-as-shared'
  | 'send-as-offer'
  | 'alerts-on'
  | 'alerts-off'
  | 'alerts-blocked'
  | 'alerts-offline'
  | JoinSeed
  | WorkspaceSeed;

/** Sam opening the invitation (C-124), on his phone. */
type JoinSeed =
  | 'team-join'
  | 'team-join-code'
  | 'team-join-joined'
  | 'team-join-own'
  | 'team-join-expired'
  | 'team-join-cancelled'
  | 'team-join-other'
  | 'team-join-used';

/** Sam's phone once he joined, with his own workspace kept (C-126). */
type WorkspaceSeed =
  | 'workspace-more'
  | 'workspace-switch'
  | 'workspace-own'
  | 'workspace-dropped'
  | 'workspace-balance';

const S = 'prototype.group.sendAs';
const A = 'prototype.group.alerts';
const J = 'prototype.group.join';
const W = 'prototype.group.workspaces';

/** The panel's words for each state. */
export const sendAsStates = [
  { key: 'send-as-lines', label: 'prototype.state.sendAsLines', group: S },
  { key: 'send-as-none', label: 'prototype.state.sendAsNone', group: S },
  { key: 'send-as-allowed', label: 'prototype.state.sendAsAllowed', group: S },
  { key: 'send-as-ended', label: 'prototype.state.sendAsEnded', group: S },
  { key: 'send-as-taken', label: 'prototype.state.sendAsTaken', group: S },
  { key: 'send-as-tried', label: 'prototype.state.sendAsTried', group: S },
  { key: 'send-as-shared', label: 'prototype.state.sendAsShared', group: S },
  { key: 'send-as-offer', label: 'prototype.state.sendAsOffer', group: S },
  { key: 'alerts-on', label: 'prototype.state.alertsOn', group: A },
  { key: 'alerts-off', label: 'prototype.state.alertsOff', group: A },
  { key: 'alerts-blocked', label: 'prototype.state.alertsBlocked', group: A },
  { key: 'alerts-offline', label: 'prototype.state.alertsOffline', group: A },
  { key: 'team-join', label: 'prototype.state.joinInvite', group: J },
  { key: 'team-join-code', label: 'prototype.state.joinCode', group: J },
  { key: 'team-join-joined', label: 'prototype.state.joinJoined', group: J },
  { key: 'team-join-own', label: 'prototype.state.joinOwn', group: J },
  { key: 'team-join-expired', label: 'prototype.state.joinExpired', group: J },
  { key: 'team-join-cancelled', label: 'prototype.state.joinCancelled', group: J },
  { key: 'team-join-other', label: 'prototype.state.joinOther', group: J },
  { key: 'team-join-used', label: 'prototype.state.joinUsed', group: J },
  { key: 'workspace-more', label: 'prototype.state.workspaceMore', group: W },
  { key: 'workspace-switch', label: 'prototype.state.workspaceSwitch', group: W },
  { key: 'workspace-own', label: 'prototype.state.workspaceOwn', group: W },
  { key: 'workspace-dropped', label: 'prototype.state.workspaceDropped', group: W },
  { key: 'workspace-balance', label: 'prototype.state.workspaceBalance', group: W },
] as const;

const KEYS: ReadonlySet<string> = new Set(sendAsStates.map((s) => s.key));
export const isSendAsState = (state: string): state is SendAsState => KEYS.has(state);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** Sam invited by email, as Team does it. */
const invite: Action[] = [
  { type: 'team-invite' },
  { type: 'team-email', email: sam.email },
  { type: 'team-send' },
];

/** Sam answers Marcus as Maya from her address. */
const samSends: Action = { type: 'sendas-send', line: 'maya', member: SAM_ID, ...samReply };

/** Her address with yesterday's yes, which ended by itself after Sam answered Marcus. */
const afterYesterday = (page: Page): Page => ({
  ...page,
  sendAs: { ...page.sendAs, grants: [pastGrant], uses: [pastUse] },
});

function seedLine(state: SendAsState, withSam: Page): Page {
  const mine = play(withSam, { type: 'lines-open', id: 'maya' });
  const grant: Action = { type: 'sendas-grant', line: 'maya', member: SAM_ID, by: 'maya' };
  switch (state) {
    case 'send-as-allowed':
      return play(mine, grant, samSends);
    case 'send-as-ended':
      return afterYesterday(mine);
    case 'send-as-taken':
      return play(mine, grant, samSends, { type: 'sendas-take-back', line: 'maya' });
    case 'send-as-tried':
      // On Sam's phone: he tries to answer as Maya after her yes ended, and nothing goes.
      return play(afterYesterday(mine), samSends, { type: 'sendas-viewer', viewer: 'teammate' });
    default:
      return mine;
  }
}

/** Sam's phone, on the invitation: Maya invited him, and it stands as the state says. */
function seedJoin(state: JoinSeed, invited: Page): Page {
  const open = (s: JoinState, page = invited, own = false): Page =>
    play(page, { type: 'join-open', state: s, own });
  switch (state) {
    case 'team-join':
      return open('invite');
    case 'team-join-code':
      return play(open('invite'), { type: 'join-start' });
    case 'team-join-joined':
      return play(open('invite'), { type: 'join-provider' });
    case 'team-join-own':
      return play(open('invite', invited, true), { type: 'join-provider' });
    case 'team-join-cancelled':
      return open('cancelled', play(invited, { type: 'team-cancel', id: 'invite-1' }));
    case 'team-join-used':
      return open('used', play(invited, { type: 'team-accept', id: 'invite-1' }));
    default:
      return open(state === 'team-join-expired' ? 'expired' : 'other');
  }
}

/** Sam's phone on Maya's team, his own kept, as the state says. */
function seedWorkspace(state: WorkspaceSeed, invited: Page): Page {
  const joined = play(
    invited,
    { type: 'join-open', state: 'invite', own: true },
    { type: 'join-provider' },
    { type: 'join-home' },
  );
  switch (state) {
    case 'workspace-more':
      return play(joined, { type: 'go', screen: 'more' });
    case 'workspace-switch':
      return play(joined, { type: 'go', screen: 'workspaces' });
    case 'workspace-own':
      return play(joined, { type: 'workspaces-open', id: 'own' });
    case 'workspace-dropped':
      return play(joined, { type: 'workspaces-drop' });
    case 'workspace-balance':
      return play(joined, { type: 'go', screen: 'balance' });
  }
}

/** A page for one state; `base` is the workspace with her address connected, on Home. */
export function seedSendAs(state: SendAsState, base: Page): Page {
  const invited = play(base, ...invite);
  const withSam = play(invited, { type: 'team-accept', id: 'invite-1' });
  if (state.startsWith('team-join')) return seedJoin(state as JoinSeed, invited);
  if (state.startsWith('workspace-')) return seedWorkspace(state as WorkspaceSeed, invited);
  switch (state) {
    case 'send-as-lines':
      return play(withSam, { type: 'go', screen: 'lines' });
    case 'send-as-shared':
      return play(withSam, { type: 'lines-open', id: 'hello' });
    case 'send-as-offer':
      return play(invited, { type: 'go', screen: 'team' }, { type: 'team-open', id: 'invite-1' });
    case 'alerts-on':
      return play(withSam, { type: 'go', screen: 'alerts' });
    case 'alerts-off':
      return play(withSam, { type: 'go', screen: 'alerts' }, { type: 'alerts-all', on: false });
    case 'alerts-blocked':
      return play(
        withSam,
        { type: 'go', screen: 'alerts' },
        { type: 'alerts-phone', phone: 'blocked' },
      );
    case 'alerts-offline':
      return { ...play(withSam, { type: 'go', screen: 'alerts' }), net: 'offline' };
    default:
      return seedLine(state, withSam);
  }
}

// Team (C-072): her team with Sam, just her, inviting, the invite sent, Sam's role, Sam removed (with
// Undo), and the list and a role at a tablet and a computer. Sam is the sample teammate.
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';

const link = 'https://reach.example/join/k7Qm2xPd';

const maya = {
  id: 'maya',
  name: 'Maya Torres',
  email: 'maya@example.com',
  role: 'owner',
  you: true,
  hue: 32,
};
const sam = {
  id: 'member-2',
  name: 'Sam Okafor',
  email: 'sam.okafor@example.com',
  role: 'teammate',
  hue: 205,
};
const ali = { id: 'invite-2', email: 'ali.hassan@example.com', role: 'watcher' };

const list = {
  ...shell,
  members: [maya, sam],
  invites: [],
  onInvite: tap,
  onOpen: tap,
  onUndo: tap,
  onDismiss: tap,
};

const invite = {
  ...shell,
  email: '',
  role: 'teammate',
  link,
  onEmail: tap,
  onRole: tap,
  onSend: tap,
  onCopy: tap,
};

const person = {
  ...shell,
  name: 'Sam Okafor',
  hue: 205,
  email: 'sam.okafor@example.com',
  role: 'teammate',
  onRole: tap,
  onResend: tap,
  onCancel: tap,
  onRemove: tap,
};

const framed = (
  f: 'tablet' | 'desktop',
  key: string,
  title: string,
  view: 'ShellTeamView' | 'ShellTeamPersonView',
  props: Record<string, unknown>,
): Scene => ({ ...one(key, title, view, props), frame: f }) as Scene;

export const teamScenes: Scene[] = [
  ...withStates('team', 'Team · Sam is on it', 'ShellTeamView', list),
  one('team-just-you', 'Team · just you', 'ShellTeamView', { ...list, members: [maya] }),
  one('team-waiting', 'Team · an invite waiting', 'ShellTeamView', {
    ...list,
    invites: [ali],
  }),
  one('team-invite', 'Invite someone', 'ShellTeamInviteView', invite),
  one('team-invite-typed', 'Invite someone · typed', 'ShellTeamInviteView', {
    ...invite,
    email: 'sam.okafor@example.com',
  }),
  one('team-invite-sent', 'Invite sent', 'ShellTeamSentView', {
    ...shell,
    email: 'sam.okafor@example.com',
    joinsAs: 'teammate',
    link,
    onCopy: tap,
    onDone: tap,
  }),
  one('team-role', 'One person · their role', 'ShellTeamPersonView', person),
  one('team-invite-person', 'One invite · waiting to join', 'ShellTeamPersonView', {
    ...person,
    name: 'ali.hassan@example.com',
    email: 'ali.hassan@example.com',
    role: 'watcher',
    pending: true,
  }),
  one('team-removed-undo', 'Team · removed, with Undo', 'ShellTeamView', {
    ...list,
    members: [maya],
    removed: { id: 'member-2', name: 'Sam Okafor' },
  }),
  ...(['tablet', 'desktop'] as const).flatMap((f) => [
    framed(f, `${f}-team`, `Team · ${f}`, 'ShellTeamView', list),
    framed(f, `${f}-team-role`, `One person · ${f}`, 'ShellTeamPersonView', person),
  ]),
];

export const teamFlows = [
  {
    key: 'invite-sam',
    title: 'Invite Sam',
    steps: [
      { scene: 'more-menu', caption: 'More has a row for her team.' },
      { scene: 'team-just-you', caption: 'Just her: one line and one button.' },
      { scene: 'team-invite', caption: 'Invite by email or by link; roles in plain words.' },
      { scene: 'team-invite-sent', caption: 'Sent, with the link to copy if it gets lost.' },
      { scene: 'team-waiting', caption: 'An invite waiting shows below the team.' },
      { scene: 'team', caption: 'Sam is on the team.' },
      { scene: 'team-role', caption: 'A role, and one sentence of what it may do.' },
      { scene: 'team-removed-undo', caption: 'Removing says so, with a few seconds to Undo.' },
    ],
  },
];

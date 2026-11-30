// C-113 and C-124 on Team's side: inviting Sam at the address he reads today, with sam@ on her
// domain offered as his own; an address on her domain nobody reads yet; Invite sent; and Team's
// page for Sam, invited, with no address of his own, and joined. Sample text, in English.
import { one, type Scene, shell, tap } from './scene-kit.ts';

/** Sam is invited at the address he reads today; sam@ on her domain is offered as his own. */
const person = {
  ...shell,
  name: 'sam.okafor@example.com',
  email: 'sam.okafor@example.com',
  role: 'teammate',
  pending: true,
  onRole: tap,
  onResend: tap,
  onCancel: tap,
  onRemove: tap,
};
const own = { address: 'sam@lumennotes.example', first: 'Sam', on: true, onChange: tap };

export const sendAsTeamScenes: Scene[] = [
  one('send-as-invite', 'Invite someone · their own address offered', 'ShellTeamInviteView', {
    ...shell,
    email: 'sam.okafor@example.com',
    role: 'teammate',
    onEmail: tap,
    onRole: tap,
    onSend: tap,
    own: { ...own, pending: true },
  }),
  one(
    'send-as-invite-unread',
    'Invite someone · an address nobody reads yet',
    'ShellTeamInviteView',
    {
      ...shell,
      email: 'sam@lumennotes.example',
      role: 'teammate',
      unread: 'sam',
      onEmail: tap,
      onRole: tap,
      onSend: tap,
    },
  ),
  one('send-as-invite-sent', 'Invite sent · with his own address', 'ShellTeamSentView', {
    ...shell,
    email: 'sam.okafor@example.com',
    joinsAs: 'teammate',
    ownAddress: 'sam@lumennotes.example',
    onDone: tap,
  }),
  one('send-as-offer', 'Team · Sam invited, his own address offered', 'ShellTeamPersonView', {
    ...person,
    own: { ...own, pending: true },
  }),
  one('send-as-offer-off', 'Team · no address of his own', 'ShellTeamPersonView', {
    ...person,
    own: { ...own, on: false, pending: true },
  }),
  one('send-as-member', 'Team · Sam joined, with his own address', 'ShellTeamPersonView', {
    ...person,
    name: 'Sam Okafor',
    pending: false,
    own,
  }),
];

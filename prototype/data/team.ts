/** Her team (C-072): the roles, and Sam, the sample teammate. Made up, never real people. */
import { maya } from './maya.ts';

/** What each person may do: Owner, Teammate or Watcher. */
export type Role = 'owner' | 'teammate' | 'watcher';

/** The roles she can give someone; the owner is only ever her. */
export const giveable: readonly Role[] = ['teammate', 'watcher'];

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** A person invited who has not joined yet. */
export interface Invite {
  id: string;
  email: string;
  role: Role;
  /** How many times it was sent (1 at first, more after Resend). */
  sent: number;
}

export const owner: Member = { id: 'maya', name: maya.name, email: maya.email, role: 'owner' };

/**
 * Sam, the teammate she invites in the prototype, at the address he reads today (C-124): the
 * invitation and its code must reach him before he joins. sam@ on her domain is offered as his own
 * once he is on the team.
 */
export const sam = { name: 'Sam Okafor', email: 'sam.okafor@example.com' };

/** Her invite link: it joins whoever opens it, as the role chosen, until she cancels it. */
export const inviteLink = 'https://reach.example/join/k7Qm2xPd';

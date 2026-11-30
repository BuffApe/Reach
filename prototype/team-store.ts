/**
 * The team slice of the prototype's store (C-072): who is on it, who is invited, the invite she is
 * writing, a member just removed (Undo for a few seconds) and a copied link. Pure like the rest.
 */
import { type Invite, type Member, owner, type Role, sam } from './data/team.ts';
import type { Screen } from './store.ts';

export interface Team {
  members: readonly Member[];
  invites: readonly Invite[];
  /** The email she is typing, and the role it will join as. */
  email: string;
  role: Role;
  /** The member or invite open now. */
  selected: string | null;
  /** Removed a moment ago: Undo brings them back where they were. */
  removed: { member: Member; at: number } | null;
  /** The invite just sent. */
  sent: string | null;
  copied: boolean;
}

export const noTeam: Team = {
  members: [owner],
  invites: [],
  email: '',
  role: 'teammate',
  selected: null,
  removed: null,
  sent: null,
  copied: false,
};

export type TeamAction =
  | { type: 'team-invite' }
  | { type: 'team-email'; email: string }
  | { type: 'team-role'; role: Role }
  | { type: 'team-send' }
  | { type: 'team-copy' }
  | { type: 'team-open'; id: string }
  | { type: 'team-resend'; id: string }
  | { type: 'team-cancel'; id: string }
  | { type: 'team-accept'; id: string }
  | { type: 'team-set-role'; id: string; role: Role }
  | { type: 'team-remove'; id: string }
  | { type: 'team-undo' }
  | { type: 'team-dismiss' };

/** She is alone: the screen is one line and an invite button. */
export const justYou = (t: Team): boolean => t.members.length === 1 && t.invites.length === 0;

/** An address that can be invited: something@something.something, and not already here. */
export const canSend = (t: Team): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.email.trim()) &&
  ![...t.members, ...t.invites].some((x) => x.email === t.email.trim());

/** The name Sam gets once he joins; anyone else is named by their address. */
const nameOf = (email: string) => (email === sam.email ? sam.name : (email.split('@')[0] ?? email));

export function reduceTeam(t: Team, a: TeamAction): Team {
  switch (a.type) {
    case 'team-invite':
      return { ...t, email: '', role: 'teammate', copied: false, removed: null };
    case 'team-email':
      return { ...t, email: a.email };
    case 'team-role':
      return { ...t, role: a.role };
    case 'team-send': {
      if (!canSend(t)) return t;
      const invite: Invite = {
        id: `invite-${t.invites.length + 1}`,
        email: t.email.trim(),
        role: t.role,
        sent: 1,
      };
      return { ...t, invites: [...t.invites, invite], sent: invite.id, email: '', copied: false };
    }
    case 'team-copy':
      return { ...t, copied: true };
    case 'team-open':
      return { ...t, selected: a.id, removed: null };
    case 'team-resend':
      return {
        ...t,
        invites: t.invites.map((i) => (i.id === a.id ? { ...i, sent: i.sent + 1 } : i)),
      };
    case 'team-cancel':
      return { ...t, invites: t.invites.filter((i) => i.id !== a.id), selected: null };
    case 'team-accept': {
      const invite = t.invites.find((i) => i.id === a.id);
      if (!invite) return t;
      const member: Member = {
        id: `member-${t.members.length + 1}`,
        name: nameOf(invite.email),
        email: invite.email,
        role: invite.role,
      };
      return {
        ...t,
        members: [...t.members, member],
        invites: t.invites.filter((i) => i.id !== a.id),
        sent: null,
      };
    }
    case 'team-set-role':
      return {
        ...t,
        members: t.members.map((m) =>
          m.id === a.id && m.role !== 'owner' ? { ...m, role: a.role } : m,
        ),
        invites: t.invites.map((i) => (i.id === a.id ? { ...i, role: a.role } : i)),
      };
    case 'team-remove': {
      const at = t.members.findIndex((m) => m.id === a.id);
      const member = t.members[at];
      if (!member || member.role === 'owner') return t;
      return {
        ...t,
        members: t.members.filter((m) => m.id !== a.id),
        removed: { member, at },
        selected: null,
      };
    }
    case 'team-undo': {
      if (!t.removed) return t;
      const members = [...t.members];
      members.splice(t.removed.at, 0, t.removed.member);
      return { ...t, members, selected: t.removed.member.id, removed: null };
    }
    case 'team-dismiss':
      return { ...t, removed: null };
  }
}

/** The screen an action lands on: sending shows "Invite sent"; removing or canceling goes to the list. */
export function teamScreen(a: TeamAction, t: Team): Screen | undefined {
  switch (a.type) {
    case 'team-invite':
      return 'team-invite';
    case 'team-send':
      return canSend(t) ? 'team-sent' : undefined;
    case 'team-open':
      return 'team-person';
    case 'team-accept':
    case 'team-cancel':
    case 'team-remove':
      return 'team';
    case 'team-undo':
      return t.removed ? 'team-person' : undefined;
    default:
      return undefined;
  }
}

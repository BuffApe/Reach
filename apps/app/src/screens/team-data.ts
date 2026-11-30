/** Team (C-072): BuffCore's members, roles and invitations, read as the Team views want them. */
import type { RouteOutput } from '@buffcore/contracts';
import type { listAccountInvites, listRights } from '@buffcore/contracts/identity';
import type { TeamRole } from './TeamRoles.tsx';
import type { TeamInviteRow, TeamMember } from './TeamView.tsx';

type Rights = RouteOutput<typeof listRights>;
type Invites = RouteOutput<typeof listAccountInvites>;

/** An invitation is good for two weeks (BuffCore allows up to 30 days). */
export const INVITE_DAYS = 14;

export const inviteExpiry = (now: number): string =>
  new Date(now + INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString();

/**
 * The role a member holds, in the three words she knows. Only Teammate is a teammate; anyone whose
 * role is not Owner or Teammate is shown as a Watcher, who may only read.
 */
export function roleOf(key: string | null | undefined): TeamRole {
  if (key === 'owner' || key === 'teammate') return key;
  return 'watcher';
}

/** The workspace role as its member list reports it, with the session's role while it loads. */
export function viewerRole(rights: Rights | undefined, userId: string, sessionRole: TeamRole) {
  const viewer = rights?.people.find((p) => p.userId === userId);
  return viewer ? roleOf(viewer.role) : sessionRole;
}

/** Each member's address by their ID, from `team`'s list (the Owner's). */
export function emailsOf(
  emails: { people: readonly { userId: string; email: string }[] } | undefined,
): ReadonlyMap<string, string> {
  return new Map((emails?.people ?? []).map((p) => [p.userId, p.email]));
}

/**
 * Her members, her first. BuffCore names a member but gives no address with it: hers is her own,
 * and the others' come from `emails` (only the Owner is given them), else the row has none. A member
 * with no name is "Someone".
 */
export function membersOf(
  rights: Rights | undefined,
  me: { id: string; email: string; name: string },
  someone: string,
  emails: ReadonlyMap<string, string> = new Map(),
): TeamMember[] {
  const people = (rights?.people ?? []).map((p) => {
    const you = p.userId === me.id;
    return {
      id: p.userId,
      name: you ? me.name : (p.name ?? someone),
      email: you ? me.email : (emails.get(p.userId) ?? ''),
      role: roleOf(p.role),
      ...(you ? { you: true } : {}),
    };
  });
  return [...people.filter((p) => p.you), ...people.filter((p) => !p.you)];
}

/** The invitations waiting for an answer, as one row each. */
export function invitesOf(invites: Invites | undefined): TeamInviteRow[] {
  return (invites?.items ?? [])
    .filter((i) => i.role !== null)
    .map((i) => ({ id: i.id, email: i.email, role: roleOf(i.role) }));
}

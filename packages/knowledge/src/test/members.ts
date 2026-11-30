import { AccountMember, User } from '@buffcore/modules/identity';
import { member, type TestApp } from '@buffcore/modules/testing';
import { TEAMMATE } from '../rights.ts';

/** The roles a test's workspace has: a Teammate holds what the package gives one, a Watcher nothing (C-125). */
export const identity = { accountRoles: { teammate: [...TEAMMATE], watcher: [] } };

export const TEAMMATE_ID = '01928c6e-0000-7000-8000-0000000000a1';
export const WATCHER_ID = '01928c6e-0000-7000-8000-0000000000a3';

/** A Teammate and a Watcher in the seeded workspace, as BuffCore holds its members. */
export async function seedTeam(t: TestApp) {
  const em = t.app.orm.em.fork();
  const accountId = member.accountIds?.[0] as string;
  const now = new Date();
  for (const [id, role] of [
    [TEAMMATE_ID, 'teammate'],
    [WATCHER_ID, 'watcher'],
  ] as const) {
    em.create(User, {
      id,
      name: role,
      email: `${role}@example.test`,
      emailVerified: true,
      locale: 'en',
      createdAt: now,
      updatedAt: now,
    });
    em.create(AccountMember, { accountId, userId: id, role, isPrimary: true });
  }
  await em.flush();
}

/** The caller as each role: the seeded owner's account, another person's ID. */
export const asTeammate = { ...member, id: TEAMMATE_ID };
export const asWatcher = { ...member, id: WATCHER_ID };

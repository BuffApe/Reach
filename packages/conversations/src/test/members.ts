import { AccountMember, User } from '@buffcore/modules/identity';
import { member, type TestApp } from '@buffcore/modules/testing';
import { TEAMMATE as CHANNELS } from '../../../channels/src/rights.ts';
import { TEAMMATE, WATCHER } from '../rights.ts';

/**
 * The roles a test's workspace has: a Teammate and a Watcher hold what the package gives each, and
 * a Teammate what `channels` does (a reply goes out through it) (C-125).
 */
export const identity = {
  accountRoles: { teammate: [...TEAMMATE, ...CHANNELS], watcher: [...WATCHER] },
};

/**
 * The workspace's people as BuffCore holds them: each is a user and a member of the seeded account
 * with their role. The seeded owner is there already.
 */
export async function seedMembers(t: TestApp, people: { userId: string; role: string }[]) {
  const em = t.app.orm.em.fork();
  const accountId = member.accountIds?.[0] as string;
  const now = new Date();
  for (const { userId, role } of people.filter(({ userId }) => userId !== member.id)) {
    em.create(User, {
      id: userId,
      name: role,
      email: `${userId}@example.test`,
      emailVerified: true,
      locale: 'en',
      createdAt: now,
      updatedAt: now,
    });
    em.create(AccountMember, { accountId, userId, role, isPrimary: true });
  }
  await em.flush();
}

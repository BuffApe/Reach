import type { EntityManager } from '@buffcore/db';
import { findAccount, MINIMAL } from '@buffcore/modules/identity';
import type { Actor } from '@buffcore/server';

/** The workspace the desk fills: BuffCore's `minimal` account (plan/requests/seed-member.md says why). */
export const ACCOUNT_ID = MINIMAL.account.id;

/** The person who owns it, as the product's own routes see a signed-in member: the Owner of the account. */
export const ownerActor: Actor = {
  kind: 'member',
  id: MINIMAL.member.id,
  accountIds: [ACCOUNT_ID],
  actingAccountId: ACCOUNT_ID,
  locale: 'en',
};

/** An Owner of Reach, to read what the console reads (the services in use); never to write. */
export const operatorActor: Actor = {
  kind: 'operator',
  id: MINIMAL.owner.id,
  roles: ['owner'],
};

/**
 * The workspace must be there before the desk fills it: `pnpm ape seed` makes it (the `minimal` scenario),
 * and a test app has it already. Refuses, saying so, when it is not.
 */
export async function requireWorkspace(em: EntityManager) {
  if (!(await findAccount(em, ACCOUNT_ID))) {
    throw new Error(
      'This sample uses the account that `pnpm ape seed` makes: run `pnpm ape seed` first.',
    );
  }
}

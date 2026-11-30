import { holdsRight } from '@buffcore/modules/identity';
import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';

/** What only the Owner may do: nothing here. */
export const OWNER_ONLY = [] as const;

/** What a Teammate may do besides reading: have the business's website read. A Watcher holds none (C-125). */
export const TEAMMATE = ['site_read.read_website'] as const;

type Action = (typeof OWNER_ONLY)[number] | (typeof TEAMMATE)[number];

/**
 * The workspace the caller acts for, once their role holds `action` there; otherwise 403 with the
 * right it lacks. A person alone in their workspace, and its Owner, hold every one.
 */
export async function may(ctx: Ctx, action: Action): Promise<string> {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  if (!(await holdsRight(ctx, action, { type: 'account', id: accountId }))) {
    throw forbidden({ right: action });
  }
  return accountId;
}

import { holdsRight } from '@buffcore/modules/identity';
import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';

/** What only the Owner may do: switch the AI off or on (C-032) and move its dials (C-075; Q9). */
export const OWNER_ONLY = ['knowledge.set_ai_switch', 'knowledge.set_ai_dial'] as const;

/** What a Teammate may do besides reading: teach the business's facts and memories, fix them, and forget them. A Watcher holds none (C-125). */
export const TEAMMATE = ['knowledge.remember', 'knowledge.update', 'knowledge.forget'] as const;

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

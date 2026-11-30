import { holdsRight } from '@buffcore/modules/identity';
import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';

/** What only the Owner may do: add money. A Teammate and a Watcher are refused (C-125). */
export const OWNER_ONLY = ['reach.create_topup', 'reach.check_topup'] as const;

/**
 * What a Teammate may do besides reading: the profile and the first email, and holding, settling and
 * reversing what a send costs (a Teammate's update runs these as them). A Watcher holds none.
 */
export const TEAMMATE = [
  'reach.read_site',
  'reach.save_answers',
  'reach.edit_site',
  'reach.move_site',
  'reach.draft_first_email',
  'reach.send_first_email',
  'reach.reserve_balance',
  'reach.settle_balance',
  'reach.reverse_balance',
  // What the AI's sorts and drafts cost, carried toward the next cent (C-022).
  'reach.carry_ai_cost',
] as const;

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

import { holdsRight } from '@buffcore/modules/identity';
import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';

/**
 * What only the Owner may do: give a member an address of their own (C-113), and point the
 * domain's mail to Reach, which stops it going to where it goes now (C-101).
 */
export const OWNER_ONLY = [
  'channels.give_address',
  'channels.receive_here',
  // C-117: keeping her provider for some inboxes decides where some of the domain's mail lands.
  'channels.keep_provider',
  'channels.free_split',
  'channels.undo_split',
] as const;

/**
 * What a Teammate may do besides reading: lines, domains and addresses, and sending, and, on their
 * own address, letting someone send as them and taking it back (C-113), and keeping her Gmail or
 * Outlook forwarded in, with its test email (C-099). A Watcher holds none (C-125).
 */
export const TEAMMATE = [
  'channels.add_line',
  'channels.update_line',
  'channels.send',
  'channels.add_domain',
  'channels.check_domain',
  'channels.add_address',
  'channels.set_catch_all',
  'channels.grant_send_as',
  'channels.take_back_send_as',
  'channels.test_forwarding',
  'channels.keep_forwarding',
  // C-117: the test mail through the route goes out as any send does.
  'channels.test_split',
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

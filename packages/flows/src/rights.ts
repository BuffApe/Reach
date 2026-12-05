import { holdsRight } from '@buffcore/modules/identity';
import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';

/** What only the Owner may do: change the weekly limit or reward, or send waitlist invites. */
export const OWNER_ONLY = [
  'flows.set_weekly_limit',
  'flows.save_waitlist_reward',
  'flows.invite_waitlist',
  'flows.send_investor_update',
] as const;

/**
 * What a Teammate may do besides reading: write and send updates, change flows, templates, looks and
 * layouts, and the gate's hold and settle that every send runs as them. A Watcher holds none (C-125).
 */
export const TEAMMATE = [
  'flows.gate_check',
  'flows.gate_settle',
  'flows.set_postal_address',
  'flows.create_flow',
  'flows.set_flow_state',
  'flows.update_flow',
  'flows.set_flow_trigger',
  'flows.set_flow_stops',
  'flows.set_playbook_state',
  'flows.set_waitlist',
  // Welcome them when they join (C-136): turning a flow on, as set_flow_state is.
  'flows.turn_on_waitlist_welcome',
  'flows.make_recipe',
  'flows.start',
  'flows.signal',
  'flows.schedule',
  'flows.start_update',
  'flows.start_playbook_update',
  'flows.change_update',
  'flows.send_update',
  'flows.undo_update',
  'flows.release_update',
  'flows.resume_sending',
  'flows.create_template',
  'flows.update_template',
  'flows.save_template_version',
  'flows.use_template_version',
  'flows.test_send_template',
  'flows.save_layout',
  'flows.save_signature',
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

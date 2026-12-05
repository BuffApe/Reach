import { accountMembers, holdsRight, OWNER } from '@buffcore/modules/identity';
import { AppError, type Ctx, callerAccountId, forbidden } from '@buffcore/server';
import type { Action } from './rights.ts';
import type { Role } from './vocabulary.ts';

/** A refusal with its sentence (its key is in the catalog). */
export const refuse = (status: 400 | 403 | 409, messageKey: string) =>
  new AppError({
    code: status === 400 ? 'bad_request' : status === 403 ? 'forbidden' : 'conflict',
    status,
    messageKey,
  });

/**
 * What the host's role means here (Q9). The owner is the host's Owner; a teammate changes people;
 * anything else, a watcher or a role this package has not been told about, only reads. Who the
 * workspace's members are, and which role each holds, is the host's to say (identity's account roles).
 */
export const roleFrom = (hostRole: string): Role =>
  hostRole === OWNER ? 'owner' : hostRole === 'teammate' ? 'teammate' : 'watcher';

/** Who is calling: their workspace, their ID and the role they hold in it. */
export interface Caller {
  accountId: string;
  userId: string;
  role: Role;
}

/**
 * The signed-in member behind a call. Anyone who is not a member of their workspace is refused. A
 * flow her product started (C-135) calls as the product, bound to its workspace for one step: it
 * reads as a teammate, and each action it takes is still the right its flow was turned on with.
 */
export async function callerOf(ctx: Ctx): Promise<Caller> {
  const accountId = callerAccountId(ctx);
  if (!accountId || !ctx.actor) throw forbidden();
  if (ctx.flow && ctx.actor.kind === 'system') return { accountId, userId: '', role: 'teammate' };
  const userId = ctx.actor.id;
  const members = await accountMembers(ctx.em, accountId);
  const mine = members.find((member) => member.userId === userId);
  if (!mine) throw forbidden();
  return { accountId, userId, role: roleFrom(mine.role) };
}

/**
 * A caller whose role holds the action `action` here (C-125): the owner and a teammate hold the ones
 * that change people, a watcher none, so a watcher only reads. BuffCore's rights decide, so an
 * account's own change to a role counts.
 */
export const writer = async (ctx: Ctx, action: Action): Promise<Caller> => {
  const caller = await callerOf(ctx);
  if (!(await holdsRight(ctx, action, { type: 'account', id: caller.accountId }))) {
    throw refuse(403, 'contacts.errors.watcher');
  }
  return caller;
};

/** A caller whose role holds an action only the Owner holds (C-042), refused with the owner's sentence. */
export const ownerOnly = async (ctx: Ctx, action: Action): Promise<Caller> => {
  const caller = await callerOf(ctx);
  if (!(await holdsRight(ctx, action, { type: 'account', id: caller.accountId }))) {
    throw refuse(403, 'contacts.errors.owner');
  }
  return caller;
};

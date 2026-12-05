import { accountMembers, holdsRight, OWNER } from '@buffcore/modules/identity';
import { AppError, type Ctx, callerAccountId, forbidden } from '@buffcore/server';
import { HolderEntity } from './entity.ts';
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
 * What the host's role means here (Q9). The owner is the host's Owner; a teammate answers; anything
 * else, a watcher or a role this package has not been told about, only reads and adds private notes.
 * Who the workspace's members are, and which role each holds, is the host's to say (identity's
 * account roles).
 */
export const roleFrom = (hostRole: string): Role =>
  hostRole === OWNER ? 'owner' : hostRole === 'teammate' ? 'teammate' : 'watcher';

/** The workspace's members, each with the role they hold here. */
export async function membersOf(ctx: Ctx, accountId: string) {
  const members = await accountMembers(ctx.em, accountId);
  return members.map(({ userId, role }) => ({ userId, role: roleFrom(role) }));
}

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
  const mine = (await membersOf(ctx, accountId)).find((member) => member.userId === userId);
  if (!mine) throw forbidden();
  return { accountId, userId, role: mine.role };
}

/**
 * A caller whose role holds the action `action` here (C-125): the owner and a teammate hold the ones
 * that answer and hold, a watcher only the private note. BuffCore's rights decide, so an account's
 * own change to a role counts.
 */
export const allowed = async (ctx: Ctx, action: Action): Promise<Caller> => {
  const caller = await callerOf(ctx);
  if (!(await holdsRight(ctx, action, { type: 'account', id: caller.accountId }))) {
    throw refuse(403, 'conversations.errors.watcher');
  }
  return caller;
};

/** Whether the caller may change a conversation (hand it over, snooze it, finish it): the owner, or its holder. */
export const mayChange = (caller: Caller, holderId: string | null) =>
  caller.role !== 'watcher' &&
  (caller.role === 'owner' || (holderId !== null && holderId === caller.userId));

/** Which conversations a call's audio and a voicemail's words may be shown on. */
export type Hearing = (threadId: string) => boolean;

/** The conversations the caller holds, or null for the owner, who may hear every one (Q9). */
export async function heldFor(ctx: Ctx, caller: Caller): Promise<ReadonlySet<string> | null> {
  if (caller.role === 'owner') return null;
  const held = await ctx.em.find(HolderEntity, {
    accountId: caller.accountId,
    memberId: caller.userId,
  });
  return new Set(held.map((row) => row.threadId));
}

/** What the caller may hear and read in calls and voicemails: every conversation for the owner, the ones they hold for anyone else. */
export async function hearingFor(ctx: Ctx, caller: Caller): Promise<Hearing> {
  const held = await heldFor(ctx, caller);
  return (threadId) => held === null || held.has(threadId);
}

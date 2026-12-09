import type { Ctx } from '@buffcore/server';
import { type Holder, HolderEntity } from './entity.ts';
import { lineInfoOf } from './lines.ts';
import { type Caller, mayChange, membersOf, refuse } from './roles.ts';
import { saveNew, threadOf } from './threads.ts';
import { summaryOf } from './views.ts';

export const HELD = 'conversations.errors.held';
const OWN = 'conversations.errors.own';

const handTo = (row: Holder, memberId: string) => {
  row.memberId = memberId;
  row.since = new Date();
};

/**
 * Make `memberId` the holder of a conversation nobody holds: only ever a new row. Two people picking
 * it up at once: the unique row lets the first in, and the other is told, never handed it.
 */
async function holdNew(ctx: Ctx, accountId: string, threadId: string, memberId: string) {
  const row = ctx.em.create(HolderEntity, { accountId, threadId, memberId, since: new Date() });
  await saveNew(ctx, [row], HELD);
}

/** Make `memberId` the holder: the one row for the conversation, new or taken over. */
export async function holdBy(ctx: Ctx, accountId: string, threadId: string, memberId: string) {
  const current = await ctx.em.findOne(HolderEntity, { threadId });
  if (!current) return holdNew(ctx, accountId, threadId, memberId);
  if (current.memberId !== memberId) handTo(current, memberId);
  await ctx.em.flush();
}

/** The member whose own address the conversation is on (it is theirs from the start), or null. */
async function ownerOfAddress(ctx: Ctx, lineId: string) {
  return (await lineInfoOf(ctx))?.get(lineId)?.personalOwner ?? null;
}

/**
 * "I'm on it": the first to pick up a conversation holds it. One someone else holds can only be taken
 * back by the owner (Q9); a teammate who tries is told who has it. Mail to someone's own address stays
 * theirs: no one else picks it up, the owner too (they ask in a note). The caller is not a watcher.
 */
export async function takeThread(ctx: Ctx, caller: Caller, id: string) {
  const thread = await threadOf(ctx, caller.accountId, id);
  const own = await ownerOfAddress(ctx, thread.lineId);
  if (own && own !== caller.userId) throw refuse(403, OWN);
  const current = await ctx.em.findOne(HolderEntity, { threadId: id });
  // Nobody held it when we looked: claim it as new, so a pick-up that lands in between is refused,
  // not taken over without the check below.
  if (!current) await holdNew(ctx, caller.accountId, id, caller.userId);
  else if (current.memberId !== caller.userId && caller.role !== 'owner') throw refuse(403, HELD);
  else await holdBy(ctx, caller.accountId, id, caller.userId);
  return { thread: await summaryOf(ctx, caller, thread) };
}

/**
 * Hand a conversation to another member: its holder or the owner does, and only to someone who
 * answers (an owner or a teammate). The caller is not a watcher.
 */
export async function assignThread(ctx: Ctx, caller: Caller, id: string, memberId: string | null) {
  const thread = await threadOf(ctx, caller.accountId, id);
  // Mail to someone's own address is not handed to anyone.
  if (await ownerOfAddress(ctx, thread.lineId)) throw refuse(403, OWN);
  const current = await ctx.em.findOne(HolderEntity, { threadId: id });
  if (!mayChange(caller, current?.memberId ?? null)) {
    throw refuse(403, 'conversations.errors.notYours');
  }
  if (memberId === null) {
    // Letting go: nobody holds it, and the next to pick it up does.
    if (current) await ctx.em.nativeDelete(HolderEntity, { threadId: id });
    return { thread: await summaryOf(ctx, caller, thread) };
  }
  const target = (await membersOf(ctx, caller.accountId)).find(
    (member) => member.userId === memberId,
  );
  if (!target || target.role === 'watcher') throw refuse(400, 'conversations.errors.cannotHold');
  await holdBy(ctx, caller.accountId, id, memberId);
  return { thread: await summaryOf(ctx, caller, thread) };
}

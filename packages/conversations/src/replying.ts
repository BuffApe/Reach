import type { Ctx } from '@buffcore/server';
import { DraftEntity } from './draft-entity.ts';
import type { Caller } from './roles.ts';
import { REPLYING_MINUTES } from './vocabulary.ts';

/**
 * The other members with an open draft on each of these conversations, for "Sam is replying" (C-114):
 * one written to in the last ten minutes and not for later. The caller's own never counts.
 */
export async function replyingIn(ctx: Ctx, caller: Caller, threadIds: readonly string[]) {
  const found = new Map<string, string[]>();
  if (threadIds.length === 0) return found;
  const since = new Date(Date.now() - REPLYING_MINUTES * 60_000);
  const rows = await ctx.em.find(DraftEntity, {
    accountId: caller.accountId,
    threadId: { $in: [...threadIds] },
    authorId: { $ne: caller.userId },
    updatedAt: { $gte: since },
    sendAt: null,
  });
  for (const row of rows) {
    if (!row.threadId) continue;
    const who = found.get(row.threadId) ?? [];
    if (!who.includes(row.authorId)) who.push(row.authorId);
    found.set(row.threadId, who);
  }
  return found;
}

/** The members with an open draft on one conversation, other than the caller. */
export async function replyingOn(ctx: Ctx, caller: Caller, threadId: string) {
  return (await replyingIn(ctx, caller, [threadId])).get(threadId) ?? [];
}

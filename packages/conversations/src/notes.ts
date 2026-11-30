import type { Ctx } from '@buffcore/server';
import { alertMembers } from './alerts.ts';
import { NoteEntity } from './entity.ts';
import { teammatesNamed } from './mentions.ts';
import type { Caller } from './roles.ts';
import { threadOf } from './threads.ts';
import { toNote } from './views.ts';

/**
 * Add a private note to a conversation: any member may, a watcher too. The other party never sees
 * it. A teammate it names (C-114) finds the conversation in their For me and their phone buzzes,
 * with a push that never carries the note's words.
 */
export async function addNoteTo(
  ctx: Ctx,
  caller: Caller,
  threadId: string,
  text: string,
  mentions: readonly string[] = [],
) {
  await threadOf(ctx, caller.accountId, threadId);
  const named = await teammatesNamed(ctx, caller, mentions);
  const row = ctx.em.create(NoteEntity, {
    accountId: caller.accountId,
    threadId,
    authorId: caller.userId,
    text,
    mentions: named,
    createdAt: new Date(),
  });
  await ctx.em.flush();
  await alertMembers(ctx, caller.accountId, 'mention', named, { link: `/inbox/${threadId}` });
  return toNote(row);
}

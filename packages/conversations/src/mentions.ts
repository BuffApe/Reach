import type { Ctx } from '@buffcore/server';
import { type Note, NoteEntity } from './entity.ts';
import { type Caller, membersOf, refuse } from './roles.ts';

/** The first line of a note, as a row shows it. */
const firstLine = (text: string) =>
  (text.split('\n').find((line) => line.trim() !== '') ?? '').trim().slice(0, 200);

/**
 * The newest note by someone else that names the caller, for each of these conversations: why one is
 * in their For me (C-114).
 */
export async function mentionsOf(ctx: Ctx, caller: Caller, threadIds: readonly string[]) {
  const found = new Map<string, Note>();
  if (threadIds.length === 0) return found;
  const notes = await ctx.em.find(
    NoteEntity,
    {
      accountId: caller.accountId,
      threadId: { $in: [...threadIds] },
      authorId: { $ne: caller.userId },
    },
    { orderBy: { createdAt: 'asc', id: 'asc' } },
  );
  for (const note of notes)
    if (note.mentions.includes(caller.userId)) found.set(note.threadId, note);
  return found;
}

/** A note as a row says it: who wrote it, its first line and when. */
export const mentionRow = (note: Note) => ({
  by: note.authorId,
  words: firstLine(note.text),
  at: note.createdAt.toISOString(),
});

/**
 * Who a note names, once each and never its author: only the owner and the teammates of this
 * workspace. A watcher, or anyone who is not a member, is refused: a mention buzzes a phone, and
 * only the team is reached.
 */
export async function teammatesNamed(ctx: Ctx, caller: Caller, ids: readonly string[]) {
  const named = [...new Set(ids)].filter((id) => id !== caller.userId);
  if (named.length === 0) return [];
  const team = new Set(
    (await membersOf(ctx, caller.accountId))
      .filter((one) => one.role !== 'watcher')
      .map((one) => one.userId),
  );
  if (!named.every((id) => team.has(id))) throw refuse(400, 'conversations.errors.mention');
  return named;
}

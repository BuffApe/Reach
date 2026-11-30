import { onDeleteSubject, type SubjectDeletion } from '@buffcore/modules/privacy';
import type { Ctx, PrivacyDeletion } from '@buffcore/server';
import { AiDecisionEntity, AiDraftEntity, AiSuggestionEntity } from './ai-entity.ts';
import { DraftEntity } from './draft-entity.ts';
import { HolderEntity, ItemEntity, NoteEntity, ReplyLinkEntity, ThreadEntity } from './entity.ts';
import { ReminderEntity } from './reminder-entity.ts';

/** The one subject type this package forgets: a contact, the person a conversation is with. */
const CONTACT = 'contact';

/**
 * Forgetting a person (C-042) erases their conversations: every message and call in them, the team's
 * private notes, who held them, the AI's sorts, drafts and suggestions about them, the reminders and
 * unsent drafts on them and the replies' links, and counts each part. What it keeps is nothing with
 * their ID: the counts go on the request with no name. A one-to-one reply sends until the day this runs.
 */
export async function forgetConversations(
  ctx: Ctx,
  { type, id, accountId }: SubjectDeletion,
): Promise<PrivacyDeletion & { removed?: Record<string, number> }> {
  if (type !== CONTACT) return {};
  const threads = await ctx.em.find(ThreadEntity, { accountId, personId: id });
  const ids = threads.map((row) => row.id);
  const on = { accountId, threadId: { $in: ids } };
  const none = ids.length === 0;
  const [messages, notes, decisions, drafts, suggestions] = await Promise.all(
    none
      ? [0, 0, 0, 0, 0]
      : [
          ctx.em.count(ItemEntity, on),
          ctx.em.count(NoteEntity, on),
          ctx.em.count(AiDecisionEntity, on),
          ctx.em.count(AiDraftEntity, on),
          ctx.em.count(AiSuggestionEntity, on),
        ],
  );
  if (!none) {
    await ctx.em.nativeDelete(AiSuggestionEntity, on);
    await ctx.em.nativeDelete(AiDraftEntity, on);
    await ctx.em.nativeDelete(AiDecisionEntity, on);
    await ctx.em.nativeDelete(ReminderEntity, on);
    await ctx.em.nativeDelete(DraftEntity, on);
    await ctx.em.nativeDelete(NoteEntity, on);
    await ctx.em.nativeDelete(HolderEntity, on);
    await ctx.em.nativeDelete(ItemEntity, on);
  }
  await ctx.em.nativeDelete(ReplyLinkEntity, {
    accountId,
    $or: [{ personId: id }, ...(none ? [] : [{ threadId: { $in: ids } }])],
  });
  await ctx.em.nativeDelete(ThreadEntity, { accountId, personId: id });
  return {
    removed: {
      conversations: ids.length,
      messages,
      notes,
      ai: decisions + drafts,
      suggestions,
    },
  };
}

export const forgetting = onDeleteSubject.add(forgetConversations);

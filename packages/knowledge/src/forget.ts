import { onDeleteSubject, type SubjectDeletion } from '@buffcore/modules/privacy';
import type { Ctx, PrivacyDeletion } from '@buffcore/server';
import { MemoryEntity } from './entity.ts';

/** The one subject type this package forgets: a contact, the person a memory is about. */
const CONTACT = 'contact';

/**
 * Forgetting a person (C-042) erases what the AI remembers about them: every memory whose subject
 * is them, whole (a memory is rows in Postgres, with nothing derived from it kept elsewhere). The
 * count goes on the request with no name.
 */
export async function forgetMemories(
  ctx: Ctx,
  { type, id, accountId }: SubjectDeletion,
): Promise<PrivacyDeletion & { removed?: Record<string, number> }> {
  if (type !== CONTACT) return {};
  const memories = await ctx.em.nativeDelete(MemoryEntity, { accountId, subjectId: id });
  return { removed: { memories } };
}

export const forgetting = onDeleteSubject.add(forgetMemories);

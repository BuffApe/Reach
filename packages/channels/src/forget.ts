import { onDeleteSubject, type SubjectDeletion } from '@buffcore/modules/privacy';
import type { Ctx, PrivacyDeletion } from '@buffcore/server';
import { MessageEntity } from './entity.ts';

/** The one subject type this package forgets: a contact, the person a message went to or came from. */
const CONTACT = 'contact';

/**
 * Forgetting a person (C-042) takes what Reach sent them and what they wrote: the words, the subject
 * and their address on every message. A message that came in is erased. A message that went out stays
 * as a row of the send (its line, channel, status and cost), so the results and the balance's history
 * keep their totals, but it is no longer theirs: its person and address become the request's one
 * anonymous ID, and its words are gone. The count of emails that went to them goes on the request.
 */
export async function forgetMessages(
  ctx: Ctx,
  { type, id, accountId, anonymousId }: SubjectDeletion,
): Promise<PrivacyDeletion & { removed?: Record<string, number> }> {
  if (type !== CONTACT) return {};
  const sent = await ctx.em.nativeUpdate(
    MessageEntity,
    { accountId, personId: id, direction: 'out' },
    { personId: anonymousId, peer: anonymousId, subject: '', body: '' },
  );
  await ctx.em.nativeDelete(MessageEntity, { accountId, personId: id });
  return { removed: { sends: sent } };
}

export const forgetting = onDeleteSubject.add(forgetMessages);

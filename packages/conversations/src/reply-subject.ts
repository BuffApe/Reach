import { useAction as askPackage, type Ctx, isAppError } from '@buffcore/server';
import { z } from 'zod';
import { ItemEntity } from './entity.ts';

/** How far back a reply looks for the subject it answers: the conversation's newest emails. */
const LOOK_BACK = 20;

const message = z.object({ message: z.object({ subject: z.string() }) });

/** "Re: " once before a subject, however many the conversation already put there. */
export function reSubject(subject: string): string {
  const bare = subject.replace(/^\s*((re|aw|sv|antw)\s*:\s*)+/i, '').trim();
  return bare ? `Re: ${bare}` : '';
}

/** A message's subject as `channels` keeps it, or none when it cannot say. */
async function subjectOf(ctx: Ctx, id: string): Promise<string> {
  try {
    const answer = await askPackage(ctx, 'channels.get_message', { params: { id } });
    if (!('done' in answer)) return '';
    const read = message.safeParse(answer.done);
    return read.success ? read.data.message.subject : '';
  } catch (error) {
    // A message that is gone, or kept from the caller, has no subject to answer.
    if (isAppError(error)) return '';
    throw error;
  }
}

/**
 * The subject a reply goes out with (C-139): "Re: " and the subject of the conversation's newest
 * email that had one, a member's own or one that came in, never "Re: Re:". Empty when none had one.
 */
export async function replySubject(ctx: Ctx, accountId: string, threadId: string) {
  const items = await ctx.em.find(
    ItemEntity,
    { accountId, threadId, kind: 'message' },
    { orderBy: { id: 'desc' }, limit: LOOK_BACK },
  );
  for (const item of items) {
    const subject = item.subject || (item.reference ? await subjectOf(ctx, item.reference) : '');
    if (subject.trim()) return reSubject(subject);
  }
  return '';
}

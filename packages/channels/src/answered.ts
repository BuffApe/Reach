import type { Ctx } from '@buffcore/server';
import { type Line, type Message, MessageEntity } from './entity.ts';

/** The reply headers of a message that came in: the Message-ID it answers, and the conversation's before it. */
export interface ReplyHeaders {
  inReplyTo?: string | undefined;
  references: readonly string[];
}

/** A Message-ID without its angle brackets, the way a send keeps its provider's ID. */
const bare = (id: string) => id.trim().replace(/^<|>$/g, '');

/**
 * The email this message answers (C-023), or none. The reply headers say so first: the Message-ID it
 * answers, then the conversation's, newest first, matched to the provider's ID of an email sent on this
 * line. A mail program that drops them leaves the thread: the newest email sent on this line to this
 * address before the reply came.
 */
export async function answeredBy(
  ctx: Ctx,
  accountId: string,
  line: Line,
  row: Message,
  headers: ReplyHeaders,
): Promise<Message | null> {
  const where = { accountId, lineId: line.id, direction: 'out' as const };
  const named = [headers.inReplyTo, ...[...headers.references].reverse()].flatMap((id) =>
    id ? [bare(id)] : [],
  );
  const sent = named.length
    ? await ctx.em.find(MessageEntity, { ...where, providerId: { $in: named } })
    : [];
  for (const id of named) {
    const hit = sent.find((one) => one.providerId === id);
    if (hit) return hit;
  }
  return ctx.em.findOne(
    MessageEntity,
    { ...where, peer: row.peer, id: { $lt: row.id } },
    { orderBy: { id: 'desc' } },
  );
}

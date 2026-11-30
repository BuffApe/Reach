import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
  notFound,
} from '@buffcore/server';
import { z } from 'zod';
import { ReplyLinkEntity } from './entity.ts';

const own = z.object({ message: z.object({ direction: z.enum(['in', 'out']) }) });

/**
 * Refuse (404) unless `id` is a message of the caller's own workspace that went the way said: `channels`
 * answers by key, and 404s for another account's. With no `channels` to say, nothing is known to be theirs.
 */
export async function requireOwn(ctx: Ctx, id: string, direction: 'in' | 'out') {
  const asked = await askPackage(ctx, 'channels.get_message', { params: { id } });
  if (!('done' in asked) || own.parse(asked.done).message.direction !== direction) {
    throw notFound();
  }
}

const found = z.object({
  update: z.object({ id: z.string(), subject: z.string() }).nullable(),
  betaFeedback: z.boolean().optional(),
});

/**
 * The update an email was a copy of, asked of `flows` by key: none when `flows` is not there, does
 * not offer it, or knows no such email. A reply then links to the message alone.
 */
export async function emailOrigin(ctx: Ctx, messageId: string) {
  const asked = await askPackage(ctx, 'flows.find_update', { query: { messageId } });
  return 'done' in asked ? found.parse(asked.done) : null;
}

/** The update a conversation answers, by name, for the thread to say "Replying to: …"; none when it answers none. */
export async function answersOf(ctx: Ctx, accountId: string, threadId: string) {
  const link = await ctx.em.findOne(
    ReplyLinkEntity,
    { accountId, threadId, updateId: { $ne: null } },
    { orderBy: { at: 'asc', id: 'asc' } },
  );
  if (!link) return null;
  const update = (await emailOrigin(ctx, link.answeredId))?.update;
  return update ? { updateId: update.id, subject: update.subject } : null;
}

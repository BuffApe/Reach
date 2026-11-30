import { useAction as askPackage, type Ctx } from '@buffcore/server';
import type { Caller } from './roles.ts';
import { threadOf } from './threads.ts';
import { summaryOf } from './views.ts';

/**
 * Not spam (C-112): the conversation leaves Spam for the inbox, and its sender is marked not spam in
 * `contacts` (when that package is there), so the sender's later mail comes in too. A conversation
 * that is not in Spam changes nothing. A refusal from `contacts` leaves the conversation where it was.
 */
export async function clearSpam(ctx: Ctx, caller: Caller, id: string) {
  const thread = await threadOf(ctx, caller.accountId, id);
  if (thread.spam) {
    // Without `contacts` there is nothing to remember the sender in: this conversation still moves.
    await askPackage(ctx, 'contacts.mark_not_spam', { body: { email: thread.peer } });
    thread.spam = false;
    await ctx.em.flush();
  }
  return { thread: await summaryOf(ctx, caller, thread) };
}

/** "Always show from this sender" (C-112): this conversation's pictures show from now on. */
export async function alwaysShowImages(ctx: Ctx, caller: Caller, id: string) {
  const thread = await threadOf(ctx, caller.accountId, id);
  thread.showImages = true;
  await ctx.em.flush();
  return { thread: await summaryOf(ctx, caller, thread) };
}

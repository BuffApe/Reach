import { type Ctx, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import type { search } from './contract.ts';
import { ItemEntity } from './entity.ts';
import { type Caller, heldFor } from './roles.ts';
import { toItem } from './views.ts';
import { RESTRICTED_KINDS } from './vocabulary.ts';

/** The text as a LIKE pattern that matches it literally, wherever it sits in an item's words. */
const containing = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/**
 * Items whose words contain the text, newest first. A call's or a voicemail's words are searched only
 * for the owner and, for anyone else, on the conversations they hold: what a person may not read is
 * not found either.
 */
export async function searchItems(ctx: Ctx, caller: Caller, query: z.infer<typeof search.query>) {
  const held = await heldFor(ctx, caller);
  const unrestricted = { kind: { $nin: [...RESTRICTED_KINDS] } };
  const visible =
    held === null
      ? {}
      : held.size
        ? { $or: [unrestricted, { threadId: { $in: [...held] } }] }
        : unrestricted;
  const rows = await ctx.em.find(
    ItemEntity,
    {
      accountId: caller.accountId,
      body: { $ilike: containing(query.q) },
      ...visible,
      ...(query.cursor ? { id: { $lt: query.cursor } } : {}),
    },
    { orderBy: { id: 'desc' }, limit: query.limit + 1 },
  );
  const hears = (threadId: string) => held === null || held.has(threadId);
  return pageOf(
    rows.map((row) => toItem(row, hears)),
    query.limit,
  );
}

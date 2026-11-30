import { type Ctx, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import type { listSent } from './draft-contract.ts';
import { ItemEntity, type Thread, ThreadEntity } from './entity.ts';
import { addressesOf } from './lines.ts';
import { namesOf } from './previews.ts';
import type { Caller } from './roles.ts';

/**
 * What the team sent one-to-one, newest first: every email out that a member wrote (a reply, a new
 * email, a forward), with who it went to, from which address, and who sent it (C-111).
 */
export async function sentOf(ctx: Ctx, caller: Caller, query: z.infer<typeof listSent.query>) {
  const rows = await ctx.em.find(
    ItemEntity,
    {
      accountId: caller.accountId,
      kind: 'message',
      direction: 'out',
      authorId: { $ne: null },
      ...(query.cursor ? { id: { $lt: query.cursor } } : {}),
    },
    { orderBy: { id: 'desc' }, limit: query.limit + 1 },
  );
  const threads = rows.length
    ? await ctx.em.find(ThreadEntity, {
        id: { $in: [...new Set(rows.map((row) => row.threadId))] },
      })
    : [];
  const byId = new Map(threads.map((row) => [row.id, row]));
  const addresses = rows.length ? await addressesOf(ctx) : new Map<string, string>();
  const names = await namesOf(ctx, threads);
  return pageOf(
    rows.map((row) => {
      // Each is an email a member wrote (`authorId` is not null above) on a conversation that is there.
      const thread = byId.get(row.threadId) as Thread;
      return {
        id: row.id,
        threadId: thread.id,
        lineId: thread.lineId,
        lineAddress: addresses.get(thread.lineId) ?? null,
        peer: thread.peer,
        name: names.get(thread.personId ?? '') ?? null,
        subject: row.subject ?? null,
        body: row.body,
        authorId: row.authorId as string,
        cc: row.copies ?? [],
        at: row.at.toISOString(),
      };
    }),
    query.limit,
  );
}

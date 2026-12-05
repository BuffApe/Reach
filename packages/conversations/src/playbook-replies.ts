import { route, zId } from '@buffcore/contracts';
import type { Ctx } from '@buffcore/server';
import { z } from 'zod';
import { ReplyLinkEntity } from './entity.ts';

export const playbookReplies = route({
  method: 'GET',
  path: '/v1/ext/conversations/playbook-replies',
  query: z.object({
    ids: z
      .string()
      .max(3700)
      .transform((ids) => ids.split(','))
      .pipe(z.array(zId).min(1).max(100)),
  }),
  response: z.object({
    replies: z.array(z.object({ answeredId: zId, threadId: zId.nullable(), at: z.iso.datetime() })),
  }),
  name: 'playbook_replies',
  flow: true,
  description:
    'Find the latest conversation reply to each of these outbound messages in the current workspace.',
  closedBecause: 'Used to show playbook replies to workspace members.',
});

export async function repliesToMessages(ctx: Ctx, accountId: string, ids: string[]) {
  const rows = await ctx.em.find(
    ReplyLinkEntity,
    {
      accountId,
      answeredId: { $in: ids },
      kind: 'conversation',
    },
    { orderBy: { at: 'desc', id: 'desc' } },
  );
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) if (!latest.has(row.answeredId)) latest.set(row.answeredId, row);
  return {
    replies: [...latest.values()].map((row) => ({
      answeredId: row.answeredId,
      threadId: row.threadId ?? null,
      at: row.at.toISOString(),
    })),
  };
}

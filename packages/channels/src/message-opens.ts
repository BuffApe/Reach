import { route, zId } from '@buffcore/contracts';
import type { Ctx } from '@buffcore/server';
import { z } from 'zod';
import { MessageEntity } from './entity.ts';
import { hiddenLineIds } from './lines.ts';

export const messageOpens = route({
  method: 'GET',
  path: '/v1/ext/channels/message-opens',
  query: z.object({
    ids: z
      .string()
      .max(3700)
      .transform((ids) => ids.split(','))
      .pipe(z.array(zId).min(1).max(100)),
  }),
  response: z.object({ opened: z.array(zId) }),
  name: 'message_opens',
  flow: true,
  description:
    'Say which of these outbound email message IDs in this workspace the email provider reported opened.',
  closedBecause: 'Used by the workspace’s sending flows.',
});

export async function opensOf(ctx: Ctx, accountId: string, personId: string, ids: string[]) {
  const rows = await ctx.em.find(
    MessageEntity,
    {
      accountId,
      id: { $in: ids },
      lineId: { $nin: await hiddenLineIds(ctx, accountId, personId) },
      direction: 'out',
      channel: 'email',
      openedAt: { $ne: null },
    },
    { fields: ['id'] },
  );
  return { opened: rows.map((row) => row.id) };
}

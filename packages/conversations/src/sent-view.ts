import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import type { Ctx } from '@buffcore/server';
import type { Caller } from './roles.ts';
import { SENT_KINDS, type SentKind } from './sent-view-contract.ts';

/**
 * How Sent opens for one member (C-144): on her team's emails or on her product's. A member who never
 * made one her default has no row, and Sent opens on everything sent. Hers alone, never the team's.
 */
export const SentViewEntity = defineEntity({
  name: 'ConversationsSentView',
  tableName: 'conversations_sent_view',
  uniques: [
    { name: 'conversations_sent_view_member_unique', properties: ['accountId', 'memberId'] },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    memberId: p.uuid(),
    opensOn: p.enum(SENT_KINDS),
  },
});

export type SentView = InferEntity<typeof SentViewEntity>;

/** How Sent opens for the caller: what she made her default, or everything. */
export async function sentViewOf(ctx: Ctx, { accountId, userId }: Caller) {
  const row = await ctx.em.findOne(SentViewEntity, { accountId, memberId: userId });
  return { opensOn: row?.opensOn ?? null };
}

/** Keep the caller's own default, or forget it (`null`: Sent opens on everything again). */
export async function keepSentView(ctx: Ctx, caller: Caller, opensOn: SentKind | null) {
  const { accountId, userId: memberId } = caller;
  const row = await ctx.em.findOne(SentViewEntity, { accountId, memberId });
  if (opensOn === null) {
    if (row) ctx.em.remove(row);
  } else if (row) {
    row.opensOn = opensOn;
  } else {
    ctx.em.create(SentViewEntity, { accountId, memberId, opensOn });
  }
  await ctx.em.flush();
  return { opensOn };
}

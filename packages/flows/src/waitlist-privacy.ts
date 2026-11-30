import type { Ctx } from '@buffcore/server';
import { WaitlistEntity, WaitlistEntryEntity } from './waitlist-entity.ts';
import { removeEntry } from './waitlist-public.ts';
import { lockedList, lockList, waitlistOf } from './waitlist-store.ts';

export async function exportWaitlist(ctx: Ctx, accountId: string) {
  const list = await waitlistOf(ctx, accountId);
  if (!list) return null;
  const entries = await ctx.em.find(WaitlistEntryEntity, { accountId });
  return {
    slug: list.slug,
    open: list.open,
    business: list.business,
    product: list.product,
    pitch: list.pitch,
    reward: list.reward,
    moveByFriends: list.moveByFriends,
    capAt250: list.capAt250,
    milestones: list.milestones,
    entries: entries.map((row) => ({
      email: row.email,
      joinedAt: row.joinedAt.toISOString(),
      confirmedAt: row.confirmedAt?.toISOString(),
      place: row.position,
      reward: row.reward,
      reason: row.reason,
      friends: row.friends,
      invitedAt: row.invitedAt?.toISOString(),
    })),
  };
}

export async function deleteWaitlist(ctx: Ctx, accountId: string) {
  await ctx.em.nativeDelete(WaitlistEntryEntity, { accountId });
  await ctx.em.nativeDelete(WaitlistEntity, { accountId });
}

export async function forgetWaitlist(ctx: Ctx, accountId: string, contactId: string) {
  const entry = await ctx.em.findOne(WaitlistEntryEntity, { accountId, contactId });
  if (!entry) return 0;
  await lockList(ctx, accountId);
  const list = await lockedList(ctx, accountId);
  if (!list) return 0;
  const row = await ctx.em.findOne(
    WaitlistEntryEntity,
    { id: entry.id, accountId },
    { refresh: true },
  );
  if (!row) return 0;
  await removeEntry(ctx, list, row);
  return 1;
}

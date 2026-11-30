import type { Ctx } from '@buffcore/server';
import { AddressEntity, ContactEntity, MergeEntity, type MergeMoved } from './entity.ts';

/**
 * The last merge into this person that can still be undone, with the record that was merged in:
 * its name, and the email it had as its own primary (it is on the kept person now, or stayed
 * with the record when the kept person held it already).
 */
export async function pendingUndo(ctx: Ctx, accountId: string, keptId: string) {
  const last = await ctx.em.findOne(
    MergeEntity,
    { accountId, keptId, undoneAt: null, undoUntil: { $gt: new Date() } },
    { orderBy: { id: 'desc' } },
  );
  if (!last) return null;
  const other = await ctx.em.findOne(ContactEntity, { id: last.mergedId, accountId });
  const was = (last.moved as MergeMoved).addresses.filter((it) => it.primary).map((it) => it.id);
  const rows = await ctx.em.find(AddressEntity, {
    channel: 'email',
    $or: [
      ...(was.length ? [{ id: { $in: was } }] : []),
      { contactId: last.mergedId, isPrimary: true },
    ],
  });
  const email = (rows.find((row) => was.includes(row.id)) ?? rows[0])?.addressText ?? null;
  return {
    mergeId: last.id,
    until: last.undoUntil.toISOString(),
    other: { name: other?.fullName ?? '', email },
  };
}

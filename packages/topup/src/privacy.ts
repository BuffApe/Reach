import {
  type AccountDeletion,
  type AccountPeople,
  onDeleteAccount,
  onExportAccount,
} from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import { CheckoutEntity, toCheckout } from './entity.ts';

/** The account's data export holds every payment it was asked to make, and how each went. */
export async function exportTopups(ctx: Ctx, { accountId }: AccountPeople) {
  const rows = await ctx.em.find(CheckoutEntity, { accountId }, { orderBy: { createdAt: 'asc' } });
  return { json: { 'topup/checkouts.json': rows.map(toCheckout) } };
}

/** Deleting an account deletes its payments' records, inside the deletion's transaction. */
export async function deleteTopups(ctx: Ctx, { accountId }: AccountDeletion) {
  await ctx.em.nativeDelete(CheckoutEntity, { accountId });
  return {};
}

export const privacy = [onExportAccount.add(exportTopups), onDeleteAccount.add(deleteTopups)];

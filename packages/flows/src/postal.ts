import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';
import { savedAddress } from './checks.ts';
import { PostalAddressEntity } from './entity.ts';

/** The address the signed-in member's workspace has saved, or none. */
export async function readAddress(ctx: Ctx) {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return { address: await savedAddress(ctx, accountId) };
}

/** Save the workspace's postal address: one row each, written over when it changes. */
export async function writeAddress(ctx: Ctx, address: string) {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  const row = await ctx.em.findOne(PostalAddressEntity, { accountId });
  if (row) {
    row.address = address;
    row.updatedAt = new Date();
  } else {
    ctx.em.create(PostalAddressEntity, { accountId, address, updatedAt: new Date() });
  }
  await ctx.em.flush();
  return { address };
}

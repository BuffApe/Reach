import { createHash } from 'node:crypto';
import type { Ctx } from '@buffcore/server';
import type { Normalized } from './address.ts';
import { KeptEntity } from './forget-entity.ts';

/**
 * The one-way code of an address, scoped to the workspace: the same address in two workspaces has
 * two codes. It can only match an address it is given; nothing reads an address back from it.
 */
export const codeOf = (accountId: string, address: Pick<Normalized, 'channel' | 'normal'>) =>
  createHash('sha256').update(`${accountId}:${address.channel}:${address.normal}`).digest('hex');

/** Whether any of these addresses belongs to someone who was forgotten: nothing is sent to it, and nothing brings it back. */
export async function anyKept(ctx: Ctx, accountId: string, addresses: readonly Normalized[]) {
  if (addresses.length === 0) return false;
  const found = await ctx.em.count(KeptEntity, {
    accountId,
    code: { $in: addresses.map((address) => codeOf(accountId, address)) },
  });
  return found > 0;
}

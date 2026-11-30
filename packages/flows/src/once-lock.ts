import { lockLiveAccount } from '@buffcore/modules/identity';
import { type Ctx, forbidden } from '@buffcore/server';

/** Concurrent taps must see the first draft or investor edition before making another. */
export async function lockOnce(ctx: Ctx, accountId: string) {
  if (!(await lockLiveAccount(ctx.em, accountId))) throw forbidden();
  await ctx.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
    `once-playbooks:${accountId}`,
  ]);
}

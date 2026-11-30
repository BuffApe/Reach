import type { Ctx, JobDef } from '@buffcore/server';
import { z } from 'zod';
import { settleSend } from './cost.ts';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { UpdateEntity } from './update-entity.ts';
import { FINISH_JOB, PENDING } from './update-vocabulary.ts';

const payload = z.object({ update: z.string() });

/**
 * An update is finished when none of its copies has anything left to do. Then what was held is settled once:
 * the emails that went join her running total and are taken from the hold, the rest is given back, and the
 * update is `sent`. Asking again changes nothing (a settled hold settles the same, and a sent update is left
 * alone), so any number of copies may ask. When `reach` would not settle yet the job fails and tries again,
 * rather than call money settled that is not.
 */
export async function finish(ctx: Ctx, given: unknown): Promise<void> {
  const { update: id } = payload.parse(given);
  const update = await ctx.em.findOne(UpdateEntity, { id });
  if (update?.investor) {
    // Each copy can wake the finisher. Settle under one lock, after rereading the edition.
    await ctx.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
      `investor-finish:${id}`,
    ]);
    await ctx.em.refresh(update);
  }
  if (update?.status !== 'scheduled') return;
  const where = { accountId: update.accountId, updateId: update.id };
  if ((await ctx.em.count(UpdateDeliveryEntity, { ...where, status: { $in: [...PENDING] } })) > 0) {
    return;
  }
  const gone = await ctx.em.find(UpdateDeliveryEntity, { ...where, status: 'sent' });
  // A scheduled update always has the reference its money is held under.
  const settled = await settleSend(
    ctx,
    update.accountId,
    update.holdRef as string,
    gone.map((one) => one.contactId),
  );
  if (!settled.settled) throw new Error('The balance would not settle yet');
  update.status = 'sent';
  if (update.investor && gone.length)
    update.investor = { ...update.investor, sentAt: new Date().toISOString() };
}

/** The worker's job that closes an update. */
export const finishJob: JobDef = {
  name: FINISH_JOB,
  run: async (given, ctx) => finish(ctx, given),
};

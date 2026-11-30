import type { Ctx } from '@buffcore/server';
import { GateDecisionEntity } from './entity.ts';

/** The gate's reason and the few words that fill its sentence, as it kept them: data, never a sentence. */
export async function gateDetail(
  ctx: Ctx,
  accountId: string,
  ref: string,
  person: string,
  reason: string,
) {
  // The gate has just kept it, for a person `contacts` knows.
  const kept = await ctx.em.findOneOrFail(
    GateDecisionEntity,
    { accountId, messageRef: ref, contactId: person, reason: reason as never },
    { orderBy: { at: 'desc' } },
  );
  return { ...kept.detail, why: reason };
}

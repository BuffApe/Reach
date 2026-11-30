import { onDeleteSubject, type SubjectDeletion } from '@buffcore/modules/privacy';
import type { Ctx, PrivacyDeletion } from '@buffcore/server';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { GateDecisionEntity } from './entity.ts';
import { RunEntity, RunStepEntity } from './flow-entity.ts';
import { UpdateEntity } from './update-entity.ts';
import { forgetWaitlist } from './waitlist-privacy.ts';

/** The one subject type this package forgets: a contact, the person a flow's run or an update's delivery was for. */
const CONTACT = 'contact';

/**
 * Forgetting a person (C-042) ends what flows holds about them: the runs of flows for them and every
 * step each did are erased (a run still waiting is gone with them, so no step ever reaches them). An
 * update's delivery and the gate's decisions about them stay as rows, so an update's results and the
 * held-by-reason counts keep their totals, but they are no longer theirs: their person becomes the
 * request's one anonymous ID. The count of runs and steps goes on the request with no name.
 */
export async function forgetFlows(
  ctx: Ctx,
  { type, id, accountId, anonymousId }: SubjectDeletion,
): Promise<PrivacyDeletion & { removed?: Record<string, number> }> {
  if (type !== CONTACT) return {};
  const runs = await ctx.em.find(RunEntity, { accountId, subjectKind: 'contact', subjectId: id });
  const runIds = runs.map((row) => row.id);
  const steps = runIds.length
    ? await ctx.em.nativeDelete(RunStepEntity, { accountId, runId: { $in: runIds } })
    : 0;
  if (runIds.length) await ctx.em.nativeDelete(RunEntity, { accountId, id: { $in: runIds } });
  await ctx.em.nativeUpdate(
    UpdateDeliveryEntity,
    { accountId, contactId: id },
    { contactId: anonymousId },
  );
  await ctx.em.nativeUpdate(
    GateDecisionEntity,
    { accountId, contactId: id },
    { contactId: anonymousId },
  );
  const editions = await ctx.em.find(UpdateEntity, { accountId, investor: { $ne: null } });
  for (const update of editions) {
    const kept = update.investor;
    if (kept?.people.some((person) => person.id === id)) {
      update.investor = { ...kept, people: kept.people.filter((person) => person.id !== id) };
    }
  }
  const waitlist = await forgetWaitlist(ctx, accountId, id);
  return { removed: { flows: runIds.length + steps, ...(waitlist ? { waitlist } : {}) } };
}

export const forgetting = onDeleteSubject.add(forgetFlows);

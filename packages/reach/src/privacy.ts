import {
  type AccountDeletion,
  type AccountPeople,
  onDeleteAccount,
  onExportAccount,
} from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import {
  AiCostEntity,
  BalanceEntryEntity,
  FirstEmailEntity,
  RefundEntity,
  SiteProfileEntity,
  toSiteProfile,
} from './entity.ts';

/** The account's data export holds what Reach understood about its business, its welcome email, its balance's ledger and what its AI cost. */
export async function exportReach(ctx: Ctx, { accountId }: AccountPeople) {
  const [profiles, welcomes, entries, costs, refunds] = await Promise.all([
    ctx.em.find(SiteProfileEntity, { accountId }),
    ctx.em.find(FirstEmailEntity, { accountId }),
    ctx.em.find(BalanceEntryEntity, { accountId }, { orderBy: { createdAt: 'asc', id: 'asc' } }),
    ctx.em.find(AiCostEntity, { accountId }, { orderBy: { createdAt: 'asc', id: 'asc' } }),
    ctx.em.find(RefundEntity, { accountId }, { orderBy: { createdAt: 'asc', id: 'asc' } }),
  ]);
  return {
    json: {
      'reach/balance.json': entries.map(
        ({ id, kind, what, amountCents, reference, createdAt }) => ({
          id,
          kind,
          what,
          amountCents,
          reference,
          at: createdAt.toISOString(),
        }),
      ),
      'reach/refunds.json': refunds.map(
        ({ topup, cents, takenCents, source, state, byName, reason, createdAt }) => ({
          topup,
          cents,
          takenCents,
          source,
          state,
          by: byName,
          reason,
          at: createdAt.toISOString(),
        }),
      ),
      'reach/ai-cost.json': costs.map(({ reference, micros, createdAt }) => ({
        reference,
        micros,
        at: createdAt.toISOString(),
      })),
      'reach/site-profile.json': profiles.map(toSiteProfile),
      'reach/first-email.json': welcomes.map(({ subject, draft, messageId, sentAt }) => ({
        subject,
        draft,
        messageId,
        sentAt: sentAt?.toISOString() ?? null,
      })),
    },
  };
}

/** Deleting an account deletes its profile, its welcome email and its ledger, inside the deletion's transaction. */
export async function deleteReach(ctx: Ctx, { accountId }: AccountDeletion) {
  await ctx.em.nativeDelete(SiteProfileEntity, { accountId });
  await ctx.em.nativeDelete(FirstEmailEntity, { accountId });
  await ctx.em.nativeDelete(BalanceEntryEntity, { accountId });
  await ctx.em.nativeDelete(AiCostEntity, { accountId });
  await ctx.em.nativeDelete(RefundEntity, { accountId });
  return {};
}

export const privacy = [onExportAccount.add(exportReach), onDeleteAccount.add(deleteReach)];

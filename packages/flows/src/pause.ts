import { AppError, type Ctx } from '@buffcore/server';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { FlowEntity, StepEntity } from './flow-entity.ts';
import { type SendPause, SendPauseEntity, type UpdateResult } from './results-entity.ts';
import { TemplateEntity } from './template-entity.ts';
import type { UpdateRow } from './update-entity.ts';
import { PAUSE_DEFAULT, PAUSE_MIN_SENT } from './update-vocabulary.ts';

/** The workspace's pause rule and where it stands, or nothing yet (the rule is then the starting numbers). */
export const pauseOf = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(SendPauseEntity, { accountId });

/** Whether sending is paused for the workspace now. */
export async function isPaused(ctx: Ctx, accountId: string): Promise<boolean> {
  return (await ctx.em.count(SendPauseEntity, { accountId, pausedAt: { $ne: null } })) > 0;
}

/** The threshold the workspace's numbers are held to: its own row, or the starting numbers. */
export const ruleOf = (row: SendPause | null) => ({
  bouncedN: row?.bouncedN ?? PAUSE_DEFAULT.bouncedN,
  bouncedPer: row?.bouncedPer ?? PAUSE_DEFAULT.bouncedPer,
  complaintsN: row?.complaintsN ?? PAUSE_DEFAULT.complaintsN,
  complaintsPer: row?.complaintsPer ?? PAUSE_DEFAULT.complaintsPer,
});

/** More than the rule's share bounced, or marked it as spam: strictly above, never at it. */
function crosses(
  rule: ReturnType<typeof ruleOf>,
  r: Pick<UpdateResult, 'sent' | 'bounced' | 'complained'>,
) {
  return (
    r.bounced * rule.bouncedPer > rule.bouncedN * r.sent ||
    r.complained * rule.complaintsPer > rule.complaintsN * r.sent
  );
}

/**
 * The pause rule looks at an update's numbers. Above the threshold, once enough went to say so, sending is paused for
 * the whole workspace and the numbers are kept as the reason. An update she already resumed after is not judged
 * again (Resume sends to no one who bounced, so its numbers cannot rise from a new send), and a pause that is on
 * stays as it is.
 */
export async function judge(
  ctx: Ctx,
  update: UpdateRow,
  result: Pick<UpdateResult, 'sent' | 'bounced' | 'complained'>,
  now: Date,
): Promise<void> {
  const kept = await pauseOf(ctx, update.accountId);
  if (kept?.pausedAt || kept?.resumedFor === update.id) return;
  if (result.sent < PAUSE_MIN_SENT || !crosses(ruleOf(kept), result)) return;
  const why = { sent: result.sent, bounced: result.bounced, complained: result.complained };
  if (kept) Object.assign(kept, { pausedAt: now, pausedBy: update.id, reason: why });
  else {
    ctx.em.create(SendPauseEntity, {
      accountId: update.accountId,
      ...PAUSE_DEFAULT,
      pausedAt: now,
      pausedBy: update.id,
      reason: why,
      resumedFor: null,
      resumedAt: null,
    });
  }
}

/**
 * Resume sending: the pause is lifted, and the update whose numbers caused it is not judged again. Reach's own words
 * and who held the pause go with it (the audit keeps who resumed it and why); the rule's numbers stay as they were.
 */
export async function resume(ctx: Ctx, accountId: string, now: Date): Promise<void> {
  const kept = await pauseOf(ctx, accountId);
  if (!kept?.pausedAt) return;
  Object.assign(kept, {
    pausedAt: null,
    resumedFor: kept.pausedBy,
    resumedAt: now,
    heldBy: 'rule',
    operatorId: null,
    staffReason: null,
  });
}

/**
 * What the team is told when it reaches for a pause Reach's team holds (an update to approve, or Resume): a 409 in
 * Reach's words, with where to write to them. Never why, and never the rule's cause.
 */
export const pausedByReach = (support: string) =>
  new AppError(
    { code: 'conflict', status: 409, messageKey: 'flows.errors.pausedByReach' },
    { support },
  );

/** Whether Reach's team holds the pause: the one only an Owner in the console lifts (C-130). */
export async function isHeldByReach(ctx: Ctx, accountId: string): Promise<boolean> {
  const kept = await pauseOf(ctx, accountId);
  return Boolean(kept?.pausedAt && kept.heldBy === 'reach');
}

/**
 * Reach's team pauses a workspace's sending (C-130). Over the rule's pause it only takes the hold: the rule's moment,
 * update and numbers stay as they were, so what the rule said is still said. Pausing twice changes nothing but the
 * words.
 */
export async function pauseByReach(
  ctx: Ctx,
  accountId: string,
  by: { operatorId: string; reason: string },
  now: Date,
): Promise<void> {
  const kept = await pauseOf(ctx, accountId);
  const own = { heldBy: 'reach' as const, operatorId: by.operatorId, staffReason: by.reason };
  if (kept?.pausedAt) {
    Object.assign(kept, own);
    return;
  }
  if (kept) Object.assign(kept, { ...own, pausedAt: now, pausedBy: null, reason: null });
  else {
    ctx.em.create(SendPauseEntity, {
      accountId,
      ...PAUSE_DEFAULT,
      ...own,
      pausedAt: now,
      pausedBy: null,
      reason: null,
      resumedFor: null,
      resumedAt: null,
    });
  }
}

/**
 * Addresses Reach has stopped emailing: the people whose email bounced or was marked as spam. Marketing never goes
 * to them again, so Resume cannot send to them.
 */
export async function isStopped(ctx: Ctx, accountId: string, contactId: string): Promise<boolean> {
  const hit = await ctx.em.count(UpdateDeliveryEntity, {
    accountId,
    contactId,
    outcome: { $in: ['bounced', 'complained'] },
  });
  return hit > 0;
}

/** How many people bounced or marked an email as spam, in all: the addresses Reach has stopped. */
export const stoppedCount = async (ctx: Ctx, accountId: string): Promise<number> => {
  const rows = await ctx.em.find(
    UpdateDeliveryEntity,
    { accountId, outcome: { $in: ['bounced', 'complained'] } },
    { fields: ['contactId'] },
  );
  return new Set(rows.map((row) => row.contactId)).size;
};

/**
 * Her marketing flows that are on, by name: the ones that wait while sending is paused. A send step of a template
 * that is a receipt or a code, or one marked transactional, is not marketing and still goes.
 */
export async function waitingFlows(ctx: Ctx, accountId: string): Promise<string[]> {
  const flows = await ctx.em.find(
    FlowEntity,
    { accountId, state: 'on', source: { $ne: 'update' } },
    { orderBy: { createdAt: 'asc', id: 'asc' } },
  );
  if (flows.length === 0) return [];
  const steps = await ctx.em.find(StepEntity, {
    accountId,
    flowId: { $in: flows.map((one) => one.id) },
    kind: 'send',
  });
  const templates = await ctx.em.find(TemplateEntity, { accountId });
  const purpose = new Map(templates.map((one) => [one.id, one.purpose]));
  const marketing = new Set<string>();
  for (const step of steps) {
    const s = step.settings as { channel?: string; transactional?: boolean; template?: string };
    const isReceipt =
      s.transactional || (s.template && purpose.get(s.template) === 'transactional');
    if (s.channel === 'email' && !isReceipt) marketing.add(step.flowId);
  }
  return flows.filter((one) => marketing.has(one.id)).map((one) => one.name);
}

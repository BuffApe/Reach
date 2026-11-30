import { AppError, type Ctx } from '@buffcore/server';
import { costOf, settleSend } from './cost.ts';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { GateDecisionEntity } from './entity.ts';
import { FlowEntity } from './flow-entity.ts';
import { ownLine } from './flow-line.ts';
import { startRun } from './flow-start.ts';
import { isHeldByReach, isPaused, pausedByReach } from './pause.ts';
import { supportOf } from './support.ts';
import { type Counted, countAudience } from './update-audience.ts';
import { cardOf } from './update-card.ts';
import type { UpdateRow } from './update-entity.ts';
import { syncFlow } from './update-flow.ts';
import { sendTimeOf, tomorrowOf } from './update-time.ts';
import { audienceOf } from './update-views.ts';
import { PENDING } from './update-vocabulary.ts';

/** A refusal: 409, with its sentence in the language of the call. */
const refuse = (messageKey: string, details?: Record<string, unknown>) =>
  new AppError({ code: 'conflict', status: 409, messageKey }, details);

/**
 * Hold what the whole update can cost, once, under this go's reference: the gate's own cost step with `hold: true`
 * (`flows.gate_check` asks the same), so that an update that costs more than the balance is held whole and never
 * part-sent. It is kept the way the gate keeps it, so `settleSend` finds it when the update is done or undone.
 * Answers whether the money is held.
 */
export async function holdWhole(
  ctx: Ctx,
  update: UpdateRow,
  ref: string,
  emails: number,
  first: string,
  now: Date,
): Promise<boolean> {
  const priced = await costOf(ctx, { ref, channel: update.channel }, emails, {
    hold: true,
    toSelf: false,
  });
  if (priced.step.result !== 'send') return false;
  ctx.em.create(GateDecisionEntity, {
    accountId: update.accountId,
    messageRef: ref,
    contactId: first,
    checkName: 'cost',
    result: 'send',
    reason: priced.step.reason,
    detail: priced.step.detail,
    at: now,
  });
  return true;
}

/**
 * Put a copy of the update on each person, at their time, and start their run. A person who already got it
 * keeps their `sent` row and is never asked again (the row is unique for the person and the update); the rest
 * are scheduled afresh, for this go's runs. Answers how many were put on.
 */
export async function putOn(
  ctx: Ctx,
  update: UpdateRow,
  counted: Pick<Counted, 'people'>,
  round: string,
  goes: 'later' | 'now',
  now: Date,
): Promise<void> {
  const flow = await ctx.em.findOneOrFail(FlowEntity, {
    id: update.flowId as string,
    accountId: update.accountId,
  });
  flow.state = 'on';
  const lineId = update.lineId as string;
  const rows = await ctx.em.find(UpdateDeliveryEntity, {
    accountId: update.accountId,
    updateId: update.id,
  });
  const had = new Map(rows.map((row) => [row.contactId, row]));
  const day = tomorrowOf(now);
  for (const person of counted.people) {
    const kept = had.get(person.id);
    if (kept?.status === 'sent') continue;
    const at = goes === 'now' ? now : sendTimeOf(person.zone.name, day, now);
    const mine = {
      lineId,
      scheduledAt: at,
      status: 'scheduled' as const,
      attempts: 0,
      firstFailedAt: null,
    };
    if (kept) Object.assign(kept, mine);
    else {
      ctx.em.create(UpdateDeliveryEntity, {
        accountId: update.accountId,
        updateId: update.id,
        contactId: person.id,
        channel: update.channel,
        messageId: null,
        cost: 0,
        createdAt: now,
        ...mine,
      });
    }
    await startRun(ctx, flow, {
      subject: { kind: 'contact', id: person.id },
      ref: `${round}:${person.id}`,
      data: {
        zone: person.zone.name,
        update: update.id,
        round,
        ...(update.investor ? { investor: 'yes' } : {}),
      },
      at: goes === 'now' ? undefined : at,
    });
  }
}

/**
 * She approves the update (C-015). Nothing that is blocked goes: not too many who never agreed, not a check that
 * says no, not a line that is gone. Its money is held whole first; short of the balance it is held for her (nothing
 * is scheduled, nothing taken) and goes after a top-up and one tap (`releaseUpdate`). Otherwise the update is a
 * flow that is on, and each person who agreed has a run that goes at their own 10 am tomorrow (or now), through
 * `channels`, on the line she chose. Answers `held` or `scheduled`.
 */
export async function approve(
  ctx: Ctx,
  update: UpdateRow,
  goes: 'later' | 'now',
  now = new Date(),
): Promise<'held' | 'scheduled'> {
  // While sending is paused for bounces or spam marks (C-016) nothing new goes: she can draft, not approve.
  // Reach's team holds the pause (C-130): its words, and where to write, never the rule's cause.
  if (await isHeldByReach(ctx, update.accountId)) throw pausedByReach(await supportOf(ctx));
  if (await isPaused(ctx, update.accountId)) throw refuse('flows.errors.sendingPaused');
  const kept = await audienceOf(ctx, update);
  const counted = await countAudience(ctx, kept.filter, update.topic);
  const card = await cardOf(ctx, update, now, counted);
  const blocked = card.tooMany || card.checks.some((one) => one.status === 'blocked');
  const line = update.lineId ? await ownLine(ctx, update.lineId) : null;
  if (blocked || card.reach === 0) throw refuse('flows.errors.updateBlocked');
  if (line?.kind !== 'email' || line.status !== 'active') {
    throw refuse('flows.errors.updateNoLine');
  }
  // Those who already got it (before an Undo) are not asked or charged again.
  const got = await ctx.em.count(UpdateDeliveryEntity, {
    accountId: update.accountId,
    updateId: update.id,
    status: 'sent',
  });
  const emails = Math.max(0, card.reach - got);
  const first = counted.people.find((one) => one.id);
  if (emails === 0 || !first) throw refuse('flows.errors.updateBlocked');
  const round = `update:${update.id}:${now.getTime()}`;
  if (!(await holdWhole(ctx, update, round, emails, first.id, now))) {
    update.status = 'held';
    update.holdRef = null;
    return 'held';
  }
  update.holdRef = round;
  update.status = 'scheduled';
  // The flow's time and its one step, as of now: tomorrow is counted from this moment.
  await syncFlow(ctx, update, now);
  await ctx.em.flush();
  await putOn(ctx, update, counted, round, goes, now);
  return 'scheduled';
}

/**
 * Undo, until it goes: whoever it has not reached is stopped, what was held is given back (what already went
 * is charged, and nothing more), and it is a draft she can change or send again. Each person's run notices at
 * its time and ends without sending. A held update has nothing held, so it is only taken back.
 */
export async function undo(ctx: Ctx, update: UpdateRow): Promise<void> {
  if (update.status === 'held') {
    update.status = 'undone';
    return;
  }
  if (update.status !== 'scheduled') throw refuse('flows.errors.updateNotUndoable');
  const where = { accountId: update.accountId, updateId: update.id };
  await ctx.em.nativeUpdate(
    UpdateDeliveryEntity,
    { ...where, status: { $in: [...PENDING] } },
    { status: 'undone' },
  );
  // A scheduled update always has its flow and the reference its money is held under.
  const flow = await ctx.em.findOneOrFail(FlowEntity, {
    id: update.flowId as string,
    accountId: update.accountId,
  });
  flow.state = 'draft';
  // Those it has reached stay charged; everything else held goes back.
  const gone = await ctx.em.find(UpdateDeliveryEntity, { ...where, status: 'sent' });
  await settleSend(
    ctx,
    update.accountId,
    update.holdRef as string,
    gone.map((one) => one.contactId),
  );
  update.status = 'undone';
}

/** After a top-up, one tap: the held update goes now (each person still waits out their own night). */
export async function release(ctx: Ctx, update: UpdateRow, now = new Date()): Promise<void> {
  if (update.status !== 'held') throw refuse('flows.errors.updateNotHeld');
  if ((await approve(ctx, update, 'now', now)) === 'held') {
    throw refuse('flows.errors.updateStillShort');
  }
}

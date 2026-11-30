import type { Ctx } from '@buffcore/server';
import { FlowEntity, StepEntity } from './flow-entity.ts';
import { partsOf, type TriggerInput } from './trigger-settings.ts';
import type { UpdateRow } from './update-entity.ts';
import { tomorrowOf } from './update-time.ts';
import { SEND_AT } from './update-vocabulary.ts';

/** What starts the flow an update is: tomorrow at ten on each person's clock, or a person starting it right now. */
export const triggerFor = (update: Pick<UpdateRow, 'whenKind'>, now: Date): TriggerInput =>
  update.whenKind === 'now'
    ? { kind: 'manual' }
    : { kind: 'time', at: SEND_AT, when: { kind: 'once', on: tomorrowOf(now) } };

/**
 * An update is a broadcast, and a broadcast is a flow: its audience and time are the flow's trigger and its
 * message is the flow's one send step. The flow is made with the update and kept in step with it each time
 * the words, the topic or the time change. It stays a draft, which does nothing, until she approves the update
 * (`update-approve.ts` turns it on and starts a run for each person). Its send step names no line, as every flow's,
 * so it holds no ID from anywhere else; it names its update, whose line it sends from.
 */
export async function syncFlow(ctx: Ctx, update: UpdateRow, now = new Date()): Promise<void> {
  const flow = update.flowId
    ? await ctx.em.findOne(FlowEntity, { id: update.flowId, accountId: update.accountId })
    : null;
  const made =
    flow ??
    ctx.em.create(FlowEntity, {
      accountId: update.accountId,
      name: update.subject,
      ...partsOf(triggerFor(update, now)),
      state: 'draft',
      source: 'update',
      createdAt: now,
    });
  made.name = update.subject.trim() || update.intent;
  Object.assign(made, partsOf(triggerFor(update, now)));
  update.flowId = made.id;
  await ctx.em.nativeDelete(StepEntity, { accountId: update.accountId, flowId: made.id });
  ctx.em.create(StepEntity, {
    accountId: update.accountId,
    flowId: made.id,
    position: 0,
    kind: 'send',
    settings: {
      channel: update.channel,
      topic: update.topic,
      transactional: false,
      contentType: 'update',
      subject: update.subject,
      body: update.body,
      // Which update this step sends for: its copies, its line and its undo are the update's (C-015).
      update: update.id,
    },
  });
}

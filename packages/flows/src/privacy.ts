import {
  type AccountDeletion,
  type AccountPeople,
  onDeleteAccount,
  onExportAccount,
} from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { GateDecisionEntity, PostalAddressEntity, WeeklyLimitEntity } from './entity.ts';
import { FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { LayoutEntity, SignatureEntity } from './look-entity.ts';
import { PendingEntity } from './pending-entity.ts';
import { SendPauseEntity, UpdateResultEntity } from './results-entity.ts';
import { SendRequestEntity } from './send-entity.ts';
import { exportSends } from './send-privacy.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { UpdateAudienceEntity, UpdateEntity } from './update-entity.ts';
import { deleteWaitlist, exportWaitlist } from './waitlist-privacy.ts';

/** The updates she wrote, each with who it goes to (a filter and a topic, and the counts when it was last asked). */
async function exportUpdates(ctx: Ctx, accountId: string) {
  const [updates, audiences] = await Promise.all([
    ctx.em.find(UpdateEntity, { accountId }, { orderBy: { createdAt: 'asc', id: 'asc' } }),
    ctx.em.find(UpdateAudienceEntity, { accountId }),
  ]);
  return updates.map((row) => {
    const audience = audiences.find((one) => one.updateId === row.id);
    return {
      id: row.id,
      ...(row.playbook ? { playbook: row.playbook } : {}),
      ...(row.investor
        ? { investor: { month: row.investor.month, numbers: row.investor.numbers } }
        : {}),
      intent: row.intent,
      note: row.note,
      subject: row.subject,
      body: row.body,
      lineId: row.lineId,
      channel: row.channel,
      topic: row.topic,
      when: row.whenKind,
      templateId: row.templateId,
      flowId: row.flowId,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      audience: audience
        ? {
            filter: audience.filter,
            topic: audience.topic,
            total: audience.total,
            agreed: audience.agreed,
            zones: audience.zones,
            zoneNames: audience.zoneNames,
            countedAt: audience.countedAt.toISOString(),
          }
        : null,
    };
  });
}

/** Each person's copy of each update: where it stands, when it was to go, and the record of the email once it went. */
async function exportDeliveries(ctx: Ctx, accountId: string) {
  const rows = await ctx.em.find(
    UpdateDeliveryEntity,
    { accountId },
    { orderBy: { createdAt: 'asc', id: 'asc' } },
  );
  return rows.map((row) => ({
    id: row.id,
    updateId: row.updateId,
    personId: row.contactId,
    lineId: row.lineId,
    channel: row.channel,
    scheduledAt: row.scheduledAt.toISOString(),
    status: row.status,
    messageId: row.messageId,
    cost: row.cost,
    outcome: row.outcome ?? null,
    replied: row.replied,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** How each sent update did, and the workspace's pause rule with where it stands (C-016). */
async function exportResults(ctx: Ctx, accountId: string) {
  const [results, pause] = await Promise.all([
    ctx.em.find(UpdateResultEntity, { accountId }, { orderBy: { updatedAt: 'asc', id: 'asc' } }),
    ctx.em.findOne(SendPauseEntity, { accountId }),
  ]);
  const iso = (at: Date | null | undefined) => at?.toISOString() ?? null;
  return {
    results: results.map((row) => ({
      updateId: row.updateId,
      sent: row.sent,
      delivered: row.delivered,
      opened: row.opened,
      clicked: row.clicked,
      bounced: row.bounced,
      complained: row.complained,
      replied: row.replied,
      updatedAt: row.updatedAt.toISOString(),
    })),
    pause: pause
      ? {
          bounced: `${pause.bouncedN} in ${pause.bouncedPer}`,
          complaints: `${pause.complaintsN} in ${pause.complaintsPer}`,
          pausedAt: iso(pause.pausedAt),
          pausedBy: pause.pausedBy,
          reason: pause.reason,
          resumedAt: iso(pause.resumedAt),
        }
      : null,
  };
}

/** The layouts and signatures the owner set: how her emails look and who signs them. */
async function exportLook(ctx: Ctx, accountId: string) {
  const [layouts, signatures] = await Promise.all([
    ctx.em.find(LayoutEntity, { accountId }, { orderBy: { updatedAt: 'asc', id: 'asc' } }),
    ctx.em.find(SignatureEntity, { accountId }, { orderBy: { updatedAt: 'asc', id: 'asc' } }),
  ]);
  return {
    layouts: layouts.map((row) => ({
      id: row.id,
      domainId: row.domainId,
      name: row.name,
      style: row.style,
      logo: row.logo,
      logoFrom: row.logoFrom,
      logoFile: row.logoFile,
      updatedAt: row.updatedAt.toISOString(),
    })),
    signatures: signatures.map((row) => ({
      id: row.id,
      ownerKind: row.ownerKind,
      ownerId: row.ownerId,
      body: row.body,
      updatedAt: row.updatedAt.toISOString(),
    })),
  };
}

/** The templates the owner wrote, each with every version of its words. */
async function exportTemplates(ctx: Ctx, accountId: string) {
  const [templates, versions] = await Promise.all([
    ctx.em.find(TemplateEntity, { accountId }, { orderBy: { createdAt: 'asc', id: 'asc' } }),
    ctx.em.find(TemplateVersionEntity, { accountId }, { orderBy: { number: 'asc', id: 'asc' } }),
  ]);
  return templates.map((row) => ({
    id: row.id,
    purpose: row.purpose,
    channel: row.channel,
    name: row.name,
    lineId: row.lineId,
    currentVersion: row.currentVersion,
    createdAt: row.createdAt.toISOString(),
    versions: versions
      .filter((one) => one.templateId === row.id)
      .map((one) => ({
        number: one.number,
        subject: one.subject,
        body: one.body,
        variables: one.variables,
        fallbacks: one.fallbacks,
        at: one.at.toISOString(),
      })),
  }));
}

/** The flows, their steps, and every run with what each step did (IDs and codes, as kept). */
async function exportFlowEngine(ctx: Ctx, accountId: string) {
  const [flows, steps, runs, done] = await Promise.all([
    ctx.em.find(FlowEntity, { accountId }, { orderBy: { createdAt: 'asc', id: 'asc' } }),
    ctx.em.find(StepEntity, { accountId }, { orderBy: { flowId: 'asc', position: 'asc' } }),
    ctx.em.find(RunEntity, { accountId }, { orderBy: { startedAt: 'asc', id: 'asc' } }),
    ctx.em.find(RunStepEntity, { accountId }, { orderBy: { at: 'asc', id: 'asc' } }),
  ]);
  const iso = (at: Date | null | undefined) => at?.toISOString() ?? null;
  return {
    'flows/flows.json': flows.map((row) => ({
      id: row.id,
      name: row.name,
      trigger: row.trigger,
      state: row.state,
      source: row.source,
      createdAt: iso(row.createdAt),
      steps: steps
        .filter((step) => step.flowId === row.id)
        .map(({ position, kind, settings }) => ({ position, kind, settings })),
    })),
    'flows/runs.json': runs.map((row) => ({
      id: row.id,
      flow: row.flowId,
      subject: { kind: row.subjectKind, id: row.subjectId },
      state: row.state,
      position: row.position,
      ref: row.ref,
      data: row.data,
      startedAt: iso(row.startedAt),
      nextAt: iso(row.nextAt),
      waitEvent: row.waitEvent,
      endedAt: iso(row.endedAt),
      steps: done
        .filter((step) => step.runId === row.id)
        .map((step) => ({
          position: step.position,
          kind: step.kind,
          result: step.result,
          reason: step.reason,
          detail: step.detail,
          at: iso(step.at),
        })),
    })),
  };
}

/** The account's data export holds every decision the gate made, oldest first, and its flows and runs. */
export async function exportFlows(ctx: Ctx, { accountId }: AccountPeople) {
  const decisions = await ctx.em.find(
    GateDecisionEntity,
    { accountId },
    { orderBy: { at: 'asc', id: 'asc' } },
  );
  const address = await ctx.em.findOne(PostalAddressEntity, { accountId });
  const weekly = await ctx.em.findOne(WeeklyLimitEntity, { accountId });
  const waitlist = await exportWaitlist(ctx, accountId);
  return {
    json: {
      ...(await exportFlowEngine(ctx, accountId)),
      ...(waitlist ? { 'flows/waitlist.json': waitlist } : {}),
      'flows/templates.json': await exportTemplates(ctx, accountId),
      'flows/product-sends.json': await exportSends(ctx, accountId),
      'flows/look.json': await exportLook(ctx, accountId),
      'flows/updates.json': await exportUpdates(ctx, accountId),
      'flows/update-deliveries.json': await exportDeliveries(ctx, accountId),
      'flows/update-results.json': await exportResults(ctx, accountId),
      'flows/weekly-limit.json': weekly
        ? { limit: weekly.weeklyLimit, updatedAt: weekly.updatedAt.toISOString() }
        : { limit: null },
      'flows/postal-address.json': address
        ? { address: address.address, updatedAt: address.updatedAt.toISOString() }
        : { address: null },
      'flows/gate-decisions.json': decisions.map((row) => ({
        id: row.id,
        message: row.messageRef,
        personId: row.contactId,
        check: row.checkName,
        result: row.result,
        reason: row.reason,
        detail: row.detail,
        at: row.at.toISOString(),
      })),
    },
  };
}

/** Deleting an account deletes the gate's decisions about its people and its postal address, inside the deletion's transaction. */
export async function deleteFlows(ctx: Ctx, { accountId }: AccountDeletion) {
  await deleteWaitlist(ctx, accountId);
  await ctx.em.nativeDelete(GateDecisionEntity, { accountId });
  await ctx.em.nativeDelete(PostalAddressEntity, { accountId });
  await ctx.em.nativeDelete(WeeklyLimitEntity, { accountId });
  await ctx.em.nativeDelete(UpdateResultEntity, { accountId });
  await ctx.em.nativeDelete(SendPauseEntity, { accountId });
  await ctx.em.nativeDelete(UpdateDeliveryEntity, { accountId });
  await ctx.em.nativeDelete(UpdateAudienceEntity, { accountId });
  await ctx.em.nativeDelete(UpdateEntity, { accountId });
  await ctx.em.nativeDelete(PendingEntity, { accountId });
  await ctx.em.nativeDelete(SendRequestEntity, { accountId });
  await ctx.em.nativeDelete(RunStepEntity, { accountId });
  await ctx.em.nativeDelete(RunEntity, { accountId });
  await ctx.em.nativeDelete(StepEntity, { accountId });
  await ctx.em.nativeDelete(FlowEntity, { accountId });
  await ctx.em.nativeDelete(TemplateVersionEntity, { accountId });
  await ctx.em.nativeDelete(TemplateEntity, { accountId });
  await ctx.em.nativeDelete(SignatureEntity, { accountId });
  await ctx.em.nativeDelete(LayoutEntity, { accountId });
  return {};
}

export const privacy = [onExportAccount.add(exportFlows), onDeleteAccount.add(deleteFlows)];

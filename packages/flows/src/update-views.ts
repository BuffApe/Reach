import { AppError, type Ctx, notFound } from '@buffcore/server';
import type { z } from 'zod';
import { peekAudience } from './update-audience.ts';
import type { audienceView, updateRow, updateView } from './update-contract.ts';
import { UpdateAudienceEntity, UpdateEntity, type UpdateRow } from './update-entity.ts';
import { progressOf, statusOf } from './update-status.ts';
import { spanOf, tomorrowOf } from './update-time.ts';
import { NAMED_ON_DRAFT, RECENT_UPDATES } from './update-vocabulary.ts';

type View = z.infer<typeof updateView>;
type Audience = z.infer<typeof audienceView>;
type Row = z.infer<typeof updateRow>;

/** An update that is not this workspace's, or is not there. */
export async function findUpdate(ctx: Ctx, accountId: string, id: string): Promise<UpdateRow> {
  const found = await ctx.em.findOne(UpdateEntity, { id, accountId, investor: null });
  if (!found) throw notFound();
  return found;
}

/** Only a draft (or one she undid) may still be changed: once it is approved, Undo takes it back first. */
export function refuseIfGone(update: UpdateRow): void {
  if (update.status !== 'draft' && update.status !== 'undone') {
    throw new AppError({
      code: 'conflict',
      status: 409,
      messageKey: 'flows.errors.updateGone',
    });
  }
}

/** The updates, newest first, each with how many it is for (from its last count). */
export async function updateRows(ctx: Ctx, accountId: string): Promise<Row[]> {
  const updates = await ctx.em.find(
    UpdateEntity,
    { accountId, investor: null },
    { orderBy: { createdAt: 'desc', id: 'desc' }, limit: RECENT_UPDATES },
  );
  return Promise.all(
    updates.map(async (one) => ({
      id: one.id,
      subject: one.subject,
      status: statusOf(one, await progressOf(ctx, one)),
      when: one.whenKind,
      agreed: (await audienceOf(ctx, one)).agreed,
      createdAt: one.createdAt.toISOString(),
    })),
  );
}

/** Who an update goes to as last counted: every update has its audience, made with it. */
export const audienceOf = (ctx: Ctx, update: UpdateRow) =>
  ctx.em.findOneOrFail(UpdateAudienceEntity, {
    accountId: update.accountId,
    updateId: update.id,
  });

/** A person by their name, or their address when they have no name. */
export const nameOf = (person: { name: string; email: string | null }): string =>
  person.name || person.email || '';

/**
 * An update with who it goes to now: how many agreed and the first few by name are asked of `contacts` each
 * time (never kept), where the zones came from is from the last count, and when tomorrow at ten starts and ends
 * is worked out from the zones the people are in.
 */
export async function viewOf(ctx: Ctx, update: UpdateRow, now = new Date()): Promise<View> {
  const kept = await audienceOf(ctx, update);
  const peek = await peekAudience(ctx, kept.filter, update.topic, NAMED_ON_DRAFT);
  const audience: Audience = {
    filter: kept.filter,
    topic: update.topic,
    total: kept.total,
    agreed: peek.agreed,
    names: peek.people.map(nameOf),
    zones: kept.zones,
  };
  const span = update.whenKind === 'later' ? spanOf(kept.zoneNames, tomorrowOf(now), now) : null;
  const copies = await progressOf(ctx, update);
  return {
    update: {
      id: update.id,
      status: statusOf(update, copies),
      intent: update.intent,
      fromNote: update.note.trim() !== '',
      subject: update.subject,
      body: update.body,
      lineId: update.lineId ?? null,
      channel: update.channel,
      topic: update.topic,
      when: update.whenKind,
      templateId: update.templateId ?? null,
      createdAt: update.createdAt.toISOString(),
    },
    audience,
    span: span ? { first: span.first.toISOString(), last: span.last.toISOString() } : null,
    copies,
  };
}

import { AppError, type Ctx, flushOrConflict, forbidden, notFound, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import { adapterFor } from './adapter.ts';
import type { addLine, listLines, updateLine } from './contract.ts';
import { DomainEntity, LineEntity, toLine } from './entity.ts';

/** A request the channels refuse, with the sentence that says why (its key is in the catalog). */
export const refuse = (messageKey: string) =>
  new AppError({ code: 'bad_request', status: 400, messageKey });

/** A line of this account, or not found. */
export async function lineOf(ctx: Ctx, accountId: string, id: string) {
  const row = await ctx.em.findOne(LineEntity, { id, accountId });
  if (!row) throw notFound();
  return row;
}

/** Add a line for an account; the person who adds it owns it. */
export async function createLine(
  ctx: Ctx,
  accountId: string,
  ownerId: string,
  body: z.infer<typeof addLine.body>,
  /** Someone's own address (C-113): its owner sends from it, and whoever they allow. */
  personal = false,
) {
  const adapter = adapterFor(body.kind);
  if (!adapter) throw refuse('channels.errors.noAdapter');
  const address = adapter.normalize(body.address);
  if (!address) throw refuse('channels.errors.address');
  const capabilities = body.capabilities ?? adapter.capabilities[0];
  if (!adapter.capabilities.includes(capabilities)) throw refuse('channels.errors.capability');
  const row = ctx.em.create(LineEntity, {
    accountId,
    kind: body.kind,
    address,
    capabilities,
    purpose: body.purpose,
    ownerId,
    hours: body.hours ?? null,
    privateCodes: body.privateCodes,
    status: 'active',
    personal,
    signAs: 'person',
    forwardedFrom: null,
    forwardedVia: null,
    createdAt: new Date(),
  });
  try {
    await flushOrConflict(ctx.em, 'channels.errors.addressTaken');
  } catch (error) {
    // A refused line is not kept queued to be saved, or every later save in the request would be
    // refused with it: a caller can try another address, and what else it holds stays as it was.
    const unit = ctx.em.getUnitOfWork();
    unit.getPersistStack().delete(row);
    unit.unsetIdentity(row);
    throw error;
  }
  return toLine(row);
}

/**
 * Change what a line is for or its hours: its owner only. Only the fields sent change. A shared
 * address's sender name is the team's to choose, so any member may (someone's own has none).
 */
export async function changeLine(
  ctx: Ctx,
  accountId: string,
  personId: string,
  id: string,
  body: z.infer<typeof updateLine.body>,
) {
  const row = await lineOf(ctx, accountId, id);
  const sign = body.signAs !== undefined;
  const theirs = body.purpose !== undefined || body.hours !== undefined || !sign;
  if (theirs && row.ownerId !== personId) throw forbidden();
  if (sign) {
    if (row.personal) throw refuse('channels.errors.signOwn');
    row.signAs = body.signAs as NonNullable<typeof body.signAs>;
  }
  if (body.purpose !== undefined) row.purpose = body.purpose;
  if (body.hours !== undefined) row.hours = body.hours;
  await ctx.em.flush();
  return toLine(row);
}

export async function pageOfLines(
  ctx: Ctx,
  accountId: string,
  query: z.infer<typeof listLines.query>,
) {
  const rows = await ctx.em.find(
    LineEntity,
    { accountId, ...(query.cursor ? { id: { $lt: query.cursor } } : {}) },
    { orderBy: { id: 'desc' }, limit: query.limit + 1 },
  );
  const ready = new Set(
    (await ctx.em.find(DomainEntity, { accountId, status: 'ready' })).map((one) => one.name),
  );
  // Q7 (hold.ts): an email line reaches anyone only once its domain is ready.
  const reaches = (row: (typeof rows)[number]) =>
    row.kind !== 'email' || ready.has(row.address.split('@').pop() ?? '');
  return pageOf(
    rows.map((row) => ({ ...toLine(row), ready: reaches(row) })),
    query.limit,
  );
}

/** The lines whose messages this person may not see: private-code lines owned by someone else. */
export async function hiddenLineIds(ctx: Ctx, accountId: string, personId: string) {
  const rows = await ctx.em.find(LineEntity, { accountId, privateCodes: true });
  return rows.filter((row) => row.ownerId !== personId).map((row) => row.id);
}

import { createHash } from 'node:crypto';
import { type Ctx, notFound, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import type { draft, listDrafts, saveDraft } from './draft-contract.ts';
import { type Draft, DraftEntity } from './draft-entity.ts';
import { ThreadEntity } from './entity.ts';
import { lineInfoOf } from './lines.ts';
import type { Caller } from './roles.ts';
import { saveNew } from './threads.ts';

type Shape = z.infer<typeof draft>;

/** A draft as the app reads it. */
export const toDraft = (row: Draft): Shape => ({
  id: row.id,
  authorId: row.authorId,
  threadId: row.threadId ?? null,
  forwardOf: row.forwardOf ?? null,
  lineId: row.lineId ?? null,
  to: row.to,
  cc: row.cc,
  bcc: row.bcc,
  subject: row.subject,
  body: row.body,
  files: row.files,
  startedOn: row.startedOn,
  sendAt: row.sendAt?.toISOString() ?? null,
  remindAt: row.remindAt?.toISOString() ?? null,
  updatedAt: row.updatedAt.toISOString(),
});

/**
 * The ID a new draft is kept under: made from the workspace and the ID the app chose, so an ID
 * taken from another workspace's row never lands in this one's rows (C-111). The same chosen ID
 * always gives the same row.
 */
export function rowIdOf(accountId: string, id: string): string {
  const hash = createHash('sha1').update(`conversations.draft:${accountId}:${id}`).digest();
  hash[6] = ((hash[6] ?? 0) & 0x0f) | 0x50;
  hash[8] = ((hash[8] ?? 0) & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

/** This workspace's draft by the ID the app chose for it, or by the ID it was listed under. */
export const draftOf = (ctx: Ctx, accountId: string, id: string) =>
  ctx.em.findOne(DraftEntity, { id: { $in: [id, rowIdOf(accountId, id)] }, accountId });

/** A conversation this workspace has, or not found: a draft never names another workspace's. */
async function ownThread(ctx: Ctx, accountId: string, id: string | null) {
  if (id && !(await ctx.em.findOne(ThreadEntity, { id, accountId }))) throw notFound();
}

/**
 * Keep a draft as it is: the same ID again replaces it, and a new one is kept under `rowIdOf`. The line, the conversation it answers and
 * the one it forwards must be this workspace's own, and a draft is its author's alone.
 */
export async function keepDraft(
  ctx: Ctx,
  caller: Caller,
  id: string,
  body: z.infer<typeof saveDraft.body>,
) {
  const { accountId, userId } = caller;
  const found = await draftOf(ctx, accountId, id);
  if (found && found.authorId !== userId) throw notFound();
  await ownThread(ctx, accountId, body.threadId);
  await ownThread(ctx, accountId, body.forwardOf);
  if (body.lineId) {
    const lines = await lineInfoOf(ctx);
    if (lines && !lines.has(body.lineId)) throw notFound();
  }
  const fields = {
    threadId: body.threadId,
    forwardOf: body.forwardOf,
    lineId: body.lineId,
    to: body.to,
    cc: body.cc,
    bcc: body.bcc,
    subject: body.subject,
    body: body.body,
    files: body.files,
    startedOn: body.startedOn,
    sendAt: body.sendAt ? new Date(body.sendAt) : null,
    remindAt: body.remindAt ? new Date(body.remindAt) : null,
    updatedAt: new Date(),
  };
  if (found) {
    Object.assign(found, fields);
    await ctx.em.flush();
    return { draft: toDraft(found) };
  }
  const row = ctx.em.create(DraftEntity, {
    id: rowIdOf(accountId, id),
    accountId,
    authorId: userId,
    ...fields,
  });
  await saveNew(ctx, [row], 'conversations.errors.again');
  return { draft: toDraft(row) };
}

/** The caller's own drafts, the one changed last first. */
export async function draftsOf(ctx: Ctx, caller: Caller, query: z.infer<typeof listDrafts.query>) {
  const rows = await ctx.em.find(
    DraftEntity,
    { accountId: caller.accountId, authorId: caller.userId },
    { orderBy: { updatedAt: 'desc', id: 'desc' }, limit: 500 },
  );
  const from = query.cursor ? rows.findIndex((row) => row.id === query.cursor) + 1 : 0;
  const shown = rows.slice(from, from + query.limit + 1);
  return pageOf(shown.map(toDraft), query.limit);
}

/** Throw away one of the caller's own drafts. */
export async function discardDraft(ctx: Ctx, caller: Caller, id: string) {
  const found = await draftOf(ctx, caller.accountId, id);
  if (!found || found.authorId !== caller.userId) return { deleted: false };
  ctx.em.remove(found);
  await ctx.em.flush();
  return { deleted: true };
}

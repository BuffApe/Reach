import type { Ctx } from '@buffcore/server';
import { SendRequestEntity } from './send-entity.ts';

/** The emails her product asked for (C-137), oldest first, as kept: what, to whom, and what came of it. */
export async function exportSends(ctx: Ctx, accountId: string) {
  const rows = await ctx.em.find(
    SendRequestEntity,
    { accountId },
    { orderBy: { createdAt: 'asc', id: 'asc' } },
  );
  return rows.map((row) => ({
    id: row.id,
    key: row.sourceId,
    keyBy: row.keyBy,
    idempotencyKey: row.idempotencyKey,
    templateId: row.templateId,
    version: row.version,
    personId: row.personId,
    data: row.data,
    status: row.status,
    reason: row.reason,
    detail: row.detail,
    messageId: row.messageId,
    createdAt: row.createdAt.toISOString(),
    sentAt: row.sentAt?.toISOString() ?? null,
  }));
}

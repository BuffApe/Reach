import {
  type AccountDeletion,
  type AccountPeople,
  onDeleteAccount,
  onExportAccount,
} from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import {
  AiActionEntity,
  AnswerEntity,
  answerItem,
  DialEntity,
  DocumentEntity,
  documentItem,
  MemoryEntity,
  memoryItem,
} from './entity.ts';

/** The account's data export holds everything it keeps: documents, memories and approved answers. */
export async function exportKnowledge(ctx: Ctx, { accountId }: AccountPeople) {
  const [documents, memories, answers, switches, dials] = await Promise.all([
    ctx.em.find(DocumentEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(MemoryEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(AnswerEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(AiActionEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(DialEntity, { accountId }, { orderBy: { kind: 'asc' } }),
  ]);
  return {
    json: {
      'knowledge/documents.json': documents.map(documentItem),
      'knowledge/memories.json': memories.map((row) => memoryItem(row, new Map())),
      'knowledge/answers.json': answers.map(answerItem),
      // Who switched the AI off or on, and when (C-032).
      'knowledge/ai-switch.json': switches.map((row) => ({
        kind: row.kind,
        on: row.enabled,
        by: row.memberId,
        at: row.at.toISOString(),
      })),
      // The dials someone moved, with who and when (C-075); the rest read as the cautious start.
      'knowledge/ai-dials.json': dials.map((row) => ({
        kind: row.kind,
        setting: row.setting,
        locked: row.locked,
        threshold: row.threshold,
        by: row.changedBy,
        at: row.changedAt?.toISOString() ?? null,
      })),
    },
  };
}

/** Deleting an account erases everything it keeps, inside the deletion's transaction. */
export async function deleteKnowledge(ctx: Ctx, { accountId }: AccountDeletion) {
  await ctx.em.nativeDelete(DocumentEntity, { accountId });
  await ctx.em.nativeDelete(MemoryEntity, { accountId });
  await ctx.em.nativeDelete(AnswerEntity, { accountId });
  await ctx.em.nativeDelete(AiActionEntity, { accountId });
  await ctx.em.nativeDelete(DialEntity, { accountId });
  return {};
}

export const privacy = [onExportAccount.add(exportKnowledge), onDeleteAccount.add(deleteKnowledge)];

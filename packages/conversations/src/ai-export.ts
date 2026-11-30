import type { Ctx } from '@buffcore/server';
import { AiDecisionEntity, AiDraftEntity, AiSuggestionEntity } from './ai-entity.ts';

/** What the AI decided, wrote and suggested for this account, as the files of its data export (C-022). */
export async function exportAi(ctx: Ctx, accountId: string) {
  const [decisions, drafts, suggestions] = await Promise.all([
    ctx.em.find(AiDecisionEntity, { accountId }),
    ctx.em.find(AiDraftEntity, { accountId }),
    ctx.em.find(AiSuggestionEntity, { accountId }),
  ]);
  const at = (date: Date | null | undefined) => date?.toISOString() ?? null;
  return {
    'conversations/ai-decisions.json': decisions.map((row) => ({
      id: row.id,
      threadId: row.threadId,
      itemId: row.itemId,
      chosen: row.chosen,
      options: row.options,
      confidence: row.confidence,
      why: row.why,
      needsReply: row.needsReply,
      filed: row.filed,
      putBackAt: at(row.putBackAt),
      legal: row.legal,
      minor: row.minor,
      costMicros: row.costMicros,
      at: at(row.at),
    })),
    'conversations/ai-drafts.json': drafts.map((row) => ({
      id: row.id,
      threadId: row.threadId,
      itemId: row.itemId,
      body: row.body,
      confidence: row.confidence,
      why: row.why,
      followUp: row.followUp,
      costMicros: row.costMicros,
      at: at(row.at),
      usedAt: at(row.usedAt),
      sentAt: at(row.sentAt),
      sentBy: row.sentBy ?? null,
      rememberedAt: at(row.rememberedAt),
      awayAt: at(row.awayAt),
    })),
    'conversations/ai-suggestions.json': suggestions.map((row) => ({
      id: row.id,
      threadId: row.threadId,
      itemId: row.itemId,
      memberId: row.memberId,
      confidence: row.confidence,
      why: row.why,
      answer: row.answer,
      answeredBy: row.answeredBy ?? null,
      at: at(row.at),
    })),
  };
}

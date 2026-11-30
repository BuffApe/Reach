import { defineEntity, type InferEntity, markSensitive, p, primaryId } from '@buffcore/db';
import { FOR_ANSWERS, SORT_KINDS } from './ai-vocabulary.ts';

/**
 * What the AI decided a message is (C-022): the message it read (`itemId`), what it chose of the
 * options it was given, how sure (a percent), why in a line, and what the sort cost in millionths of
 * a dollar. One row for each message sorted.
 */
export const AiDecisionEntity = defineEntity({
  name: 'ConversationsAiDecision',
  tableName: 'conversations_ai_decision',
  uniques: [{ name: 'conversations_ai_decision_item_unique', properties: ['itemId'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    threadId: p.uuid().index(),
    itemId: p.uuid(),
    purpose: p.text().default('decide'),
    chosen: p.enum(SORT_KINDS),
    options: p.json<string[]>(),
    confidence: p.integer(),
    why: p.text().default(''),
    /** A person is waiting for an answer: a draft is due. False for a notification or spam. */
    needsReply: p.boolean().default(true),
    /** It filed the mail quietly (a notification, or spam it is sure of); false once she puts it back. */
    filed: p.boolean().default(false),
    /** When she put a filed mail back (C-032): the record says "Put back"; null until it happens. */
    putBackAt: p.datetime().nullable(),
    /** What it cost, in millionths of a dollar: a sort is a fraction of a cent. */
    costMicros: p.integer().default(0),
    /** The mail is about the law (C-075), whatever its kind: it follows the legal dial and stays with a person. */
    legal: p.boolean().default(false),
    /** The mail is about a child (C-075): it follows that dial, which comes before the law's. */
    minor: p.boolean().default(false),
    at: p.datetime(),
  },
});
markSensitive('ConversationsAiDecision', { why: 'content' });

/**
 * A reply the AI wrote (C-022), on Suggest: it waits for a person, and only her own Send sends it.
 * `body` is empty when it was not sure (no draft: "Write it yourself"). Whether it was used, sent by
 * her, remembered or put away is a moment each, null until it happens.
 */
export const AiDraftEntity = defineEntity({
  name: 'ConversationsAiDraft',
  tableName: 'conversations_ai_draft',
  uniques: [{ name: 'conversations_ai_draft_item_unique', properties: ['itemId'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    threadId: p.uuid().index(),
    /** The message it answers (a follow-up, the last of hers it follows). */
    itemId: p.uuid(),
    purpose: p.text().default('write'),
    body: p.text().default(''),
    confidence: p.integer(),
    /** Where the words came from: "From Sharing help", or "From their email". */
    why: p.text().default(''),
    /** A reminder came due with no reply: it wrote the nudge (C-116). */
    followUp: p.boolean().default(false),
    costMicros: p.integer().default(0),
    at: p.datetime(),
    usedAt: p.datetime().nullable(),
    sentAt: p.datetime().nullable(),
    /** The member whose own Send sent it (C-032): the record says "Sent by Maya". */
    sentBy: p.uuid().nullable(),
    rememberedAt: p.datetime().nullable(),
    awayAt: p.datetime().nullable(),
  },
});
markSensitive('ConversationsAiDraft', { body: 'content', why: 'content' });

/**
 * Who on the team the AI thinks a message is for (C-022), as a suggestion a member answers: Yes makes
 * it theirs (or hands it to them, who is told), No leaves it in Shared, and "No, I'm on it" makes it
 * the caller's own. It never holds a conversation by itself.
 */
export const AiSuggestionEntity = defineEntity({
  name: 'ConversationsAiSuggestion',
  tableName: 'conversations_ai_suggestion',
  uniques: [{ name: 'conversations_ai_suggestion_item_unique', properties: ['itemId'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    threadId: p.uuid().index(),
    itemId: p.uuid(),
    memberId: p.uuid(),
    confidence: p.integer(),
    why: p.text().default(''),
    answer: p.enum(FOR_ANSWERS).default('open'),
    answeredBy: p.uuid().nullable(),
    at: p.datetime(),
  },
});
markSensitive('ConversationsAiSuggestion', { why: 'content' });

export type AiDecision = InferEntity<typeof AiDecisionEntity>;
export type AiDraft = InferEntity<typeof AiDraftEntity>;
export type AiSuggestion = InferEntity<typeof AiSuggestionEntity>;

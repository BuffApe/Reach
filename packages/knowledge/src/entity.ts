import { defineEntity, type InferEntity, markSensitive, p, primaryId } from '@buffcore/db';
import {
  AI_ACTION_KINDS,
  DIAL_KINDS,
  DIAL_SETTINGS,
  DIAL_THRESHOLD,
  DOCUMENT_KINDS,
  type ItemType,
} from './vocabulary.ts';

/** What the business knows, in its own words: its website, a price, a policy, its tone. */
export const DocumentEntity = defineEntity({
  name: 'KnowledgeDocument',
  tableName: 'knowledge_document',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    kind: p.enum(DOCUMENT_KINDS),
    title: p.text(),
    text: p.text(),
    /** Where it came from: a web address, "typed in", whatever the caller names. */
    source: p.text(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

/**
 * What is known about one person. `subjectId` is that person's id in whatever package holds people;
 * their name is never kept here (it is asked for when it is shown), so forgetting the person leaves
 * nothing behind.
 */
export const MemoryEntity = defineEntity({
  name: 'KnowledgeMemory',
  tableName: 'knowledge_memory',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    subjectId: p.uuid().index(),
    text: p.text(),
    /** What it was learned from: a thread, a form, whatever the caller names. */
    source: p.text(),
    /** True once a person wrote or changed it by hand. */
    edited: p.boolean().default(false),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('KnowledgeMemory', { text: 'content' });

/** A reply a person approved, with the question it answered, to answer the next like it. */
export const AnswerEntity = defineEntity({
  name: 'KnowledgeAnswer',
  tableName: 'knowledge_answer',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    question: p.text(),
    reply: p.text(),
    /** The thread it was approved in. */
    sourceThread: p.text(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('KnowledgeAnswer', { question: 'content', reply: 'content' });

/**
 * What the AI's record keeps in its own right (C-032): the AI's one switch, as an event. Who turned
 * it off or on, and when; the latest row is the workspace's state, which every purpose reads by key
 * (`knowledge.ai_state`). What the AI sorted and drafted is not stored again here: those are
 * `conversations`' own rows, and the record reads them.
 */
export const AiActionEntity = defineEntity({
  name: 'KnowledgeAiAction',
  tableName: 'knowledge_ai_action',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    kind: p.enum(AI_ACTION_KINDS),
    /** For a switch: on (true) or off (false). */
    enabled: p.boolean(),
    /** The member who did it. */
    memberId: p.uuid(),
    at: p.datetime(),
  },
});

/**
 * The AI's dial for one kind of decision (C-075), one row a workspace and kind. A workspace has a row
 * only for a dial someone moved; the rest read as the cautious start (`startOf`), so a new kind needs no
 * migration of data. `locked` and `threshold` are written with the row from the rules at the time.
 */
export const DialEntity = defineEntity({
  name: 'KnowledgeDial',
  tableName: 'knowledge_dial',
  uniques: [{ name: 'knowledge_dial_account_kind_unique', properties: ['accountId', 'kind'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    kind: p.enum(DIAL_KINDS),
    setting: p.enum(DIAL_SETTINGS),
    /** It stays with a person: a draft at most. */
    locked: p.boolean().default(false),
    /** How sure it must be (a percent) before Alone acts; Alone itself comes with C-076. */
    threshold: p.integer().default(DIAL_THRESHOLD),
    /** Who moved it last and when. */
    changedBy: p.uuid().nullable(),
    changedAt: p.datetime().nullable(),
  },
});

export type KnowledgeDial = InferEntity<typeof DialEntity>;
export type KnowledgeAiAction = InferEntity<typeof AiActionEntity>;
export type KnowledgeDocument = InferEntity<typeof DocumentEntity>;
export type KnowledgeMemory = InferEntity<typeof MemoryEntity>;
export type KnowledgeAnswer = InferEntity<typeof AnswerEntity>;

/** One thing it keeps, whatever it is, as the contract shows it. */
export interface Item {
  id: string;
  type: ItemType;
  kind: KnowledgeDocument['kind'] | null;
  /** A document's title, or the question an answer was for; none for a memory. */
  title: string | null;
  text: string;
  source: string;
  subject: { id: string; name: string | null } | null;
  edited: boolean;
  createdAt: string;
}

export const documentItem = (row: KnowledgeDocument): Item => ({
  id: row.id,
  type: 'document',
  kind: row.kind,
  title: row.title,
  text: row.text,
  source: row.source,
  subject: null,
  edited: false,
  createdAt: row.createdAt.toISOString(),
});

/** A memory; `names` holds the names `contacts` gave, so a person it didn't name shows with none. */
export const memoryItem = (row: KnowledgeMemory, names: ReadonlyMap<string, string>): Item => ({
  id: row.id,
  type: 'memory',
  kind: null,
  title: null,
  text: row.text,
  source: row.source,
  subject: { id: row.subjectId, name: names.get(row.subjectId) ?? null },
  edited: row.edited,
  createdAt: row.createdAt.toISOString(),
});

export const answerItem = (row: KnowledgeAnswer): Item => ({
  id: row.id,
  type: 'answer',
  kind: null,
  title: row.question,
  text: row.reply,
  source: row.sourceThread,
  subject: null,
  edited: false,
  createdAt: row.createdAt.toISOString(),
});

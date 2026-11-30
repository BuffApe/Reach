import { cursorQuery, page, route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import {
  DIAL_KINDS,
  DIAL_SETTINGS,
  DOCUMENT_KINDS,
  ITEM_TYPES,
  REMEMBER_STATUSES,
  SENSITIVE_REASONS,
} from './vocabulary.ts';

const text = (max: number) => z.string().trim().min(1).max(max);

export const item = z.object({
  id: zId,
  type: z.enum(ITEM_TYPES),
  /** A document's kind; none for a memory or an answer. */
  kind: z.enum(DOCUMENT_KINDS).nullable(),
  /** A document's title, or the question an answer was for; none for a memory. */
  title: z.string().nullable(),
  text: z.string(),
  /** Where it came from, so a draft can say what it used. */
  source: z.string(),
  /** Who a memory is about, with their name when `contacts` gave one. */
  subject: z.object({ id: zId, name: z.string().nullable() }).nullable(),
  /** True once a person wrote or changed a memory by hand. */
  edited: z.boolean(),
  createdAt: z.iso.datetime(),
});

const CLOSED = 'Other packages ask through `useAction`; machines and the AI do not reach it';

export const remember = route({
  method: 'POST',
  path: '/v1/ext/knowledge/items',
  body: z.discriminatedUnion('type', [
    z.object({
      type: z.literal('document'),
      kind: z.enum(DOCUMENT_KINDS),
      title: text(300),
      text: text(200_000),
      source: text(500),
    }),
    z.object({
      type: z.literal('memory'),
      subjectId: zId,
      text: text(2_000),
      source: text(500),
      /** True when a person wrote or changed it by hand. */
      edited: z.boolean().default(false),
    }),
    z.object({
      type: z.literal('answer'),
      question: text(2_000),
      reply: text(20_000),
      sourceThread: text(500),
    }),
  ]),
  response: z.object({
    status: z.enum(REMEMBER_STATUSES),
    /** Why it was refused: what a memory may not hold. None when kept. */
    reason: z.enum(SENSITIVE_REASONS).nullable(),
    item: item.nullable(),
  }),
  name: 'remember',
  action: { risk: 'low' },
  description:
    'Keep something the business knows (a document: its website, a price, a policy or its tone), something about a person (a memory) or a reply a person approved (an answer), each with where it came from. A memory holding a card number, an ID number, a password or a health detail is refused, and the answer says why.',
  carries: ['content'],
  closedBecause: CLOSED,
});

export const recall = route({
  method: 'GET',
  path: '/v1/ext/knowledge/recall',
  query: z.object({
    question: text(2_000),
    /** The person a draft is for: their memories are included, nobody else's. */
    subjectId: zId.optional(),
    limit: z.coerce.number().int().min(1).max(20).default(5),
  }),
  response: z.object({
    items: z.array(item.extend({ score: z.number() })),
  }),
  name: 'recall',
  description:
    "Find what is known about a question or a topic: the best matches among the business's documents and approved answers, and, when a person is named, that person's memories. Each comes with its source, best first. Use it before writing a reply, to say what the draft used.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const list = route({
  method: 'GET',
  path: '/v1/ext/knowledge/items',
  query: cursorQuery.extend({
    type: z.enum(ITEM_TYPES),
    /** Only one person's memories. */
    subjectId: zId.optional(),
  }),
  response: page(item),
  name: 'list',
  description:
    'List what is kept of one type (documents, memories or answers), newest first, a page at a time with a cursor. Memories can be limited to one person. Use it to show what the business has taught the AI.',
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const update = route({
  method: 'PATCH',
  path: '/v1/ext/knowledge/items/:id',
  params: z.object({ id: zId }),
  body: z.object({ text: text(200_000) }),
  response: z.object({ item }),
  name: 'update',
  action: { risk: 'low' },
  description:
    "Change the words of one document it keeps (a website's text, a price, a policy, its tone, a file or a fact), by its id, keeping its title, its source and when it was first kept. Answers 404 when there is no such document. Use it when a person corrects what the business has taught the AI.",
  carries: ['content'],
  closedBecause: CLOSED,
});

/**
 * The AI's one switch (C-032): on until the Owner turns it off. `by` and `at` say who and when the
 * latest change was; both are null while nobody has ever changed it.
 */
export const aiSwitch = z.object({
  on: z.boolean(),
  by: zId.nullable(),
  at: z.iso.datetime().nullable(),
});

export const aiState = route({
  method: 'GET',
  path: '/v1/ext/knowledge/ai',
  response: aiSwitch,
  name: 'ai_state',
  description:
    'Say whether the AI is on for the workspace: its one switch, who last changed it and when. It is on until the Owner turns it off. Every AI purpose reads it before it runs, and an off switch stops new sorting and drafting while what the AI already did stays. Use it before asking the AI for anything.',
  closedBecause: CLOSED,
});

export const setAiSwitch = route({
  method: 'POST',
  path: '/v1/ext/knowledge/ai/switch',
  body: z.object({ on: z.boolean() }),
  response: aiSwitch,
  name: 'set_ai_switch',
  action: { risk: 'low' },
  description:
    'Turn the AI off or on for the workspace. Only the Owner may; anyone else is refused with 403. Off stops new sorting and drafting; what it did stays, and drafts already waiting stay usable. The change is kept with who made it and when, and turning it to the state it is already in keeps nothing new. Answers the switch as it is now.',
  closedBecause: CLOSED,
});

/**
 * The AI's dial for one kind of decision (C-075): how much it may do with that kind. `locked` kinds stay
 * with a person (a draft at most); `by` and `at` say who moved it last, and are null for the cautious start.
 */
export const aiDial = z.object({
  kind: z.enum(DIAL_KINDS),
  setting: z.enum(DIAL_SETTINGS),
  locked: z.boolean(),
  /** How sure it must be (a percent) before Alone acts. Alone itself comes later (C-076). */
  threshold: z.number().int().min(0).max(100),
  by: zId.nullable(),
  at: z.iso.datetime().nullable(),
});

export const aiDials = route({
  method: 'GET',
  path: '/v1/ext/knowledge/ai/dials',
  response: z.object({ items: z.array(aiDial) }),
  name: 'ai_dials',
  description:
    "Read the AI's dial for every kind of decision (sales leads, support questions, candidates, personal mail, money, angry mail, press, legal, about a child, spam, automated notifications and keeping an answer): Off, Suggest, Ask first or Alone, whether the kind is locked, and who moved it last and when. A workspace starts on the cautious start: spam and notifications Alone, everything else Suggest. Every AI step reads it by key before it acts, and defaults to Suggest when it is missing.",
  closedBecause: CLOSED,
});

export const setAiDial = route({
  method: 'POST',
  path: '/v1/ext/knowledge/ai/dial',
  body: z.object({ kind: z.enum(DIAL_KINDS), setting: z.enum(DIAL_SETTINGS) }),
  response: aiDial,
  name: 'set_ai_dial',
  action: { risk: 'low' },
  description:
    "Move the AI's dial for one kind of decision. Only the Owner may; anyone else is refused with 403. Filing mail (spam, automated notifications) may go to Alone; a reply or keeping an answer stops at Ask first; money, angry mail, press, legal and about a child are locked and stop at Suggest: any other setting is refused with 400 and nothing changes. The move is kept with who made it and when, and moving a dial to where it already is keeps nothing new. Answers the dial as it is now.",
  closedBecause: CLOSED,
});

/** What a kind may take is a rule, shared with the app: the settings that can be chosen now. */
export { choosable, DIAL_SETTINGS, groupOf } from './vocabulary.ts';

export const forget = route({
  method: 'POST',
  path: '/v1/ext/knowledge/forget',
  body: z
    .object({ id: zId.optional(), subjectId: zId.optional() })
    .refine((body) => (body.id === undefined) !== (body.subjectId === undefined), {
      message: 'Send one of id or subjectId',
    }),
  response: z.object({ forgotten: z.number().int().min(0) }),
  name: 'forget',
  action: { risk: 'high' },
  description:
    'Erase one thing it keeps (by its id) or everything it remembers about one person (by their id). It is erased for good, with nothing left behind, and cannot be undone. The answer says how many were erased. Use it when a person asks to be forgotten or a note is wrong.',
  closedBecause: CLOSED,
});

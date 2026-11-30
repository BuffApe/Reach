/**
 * The AI's record before this morning (C-032, `knowledge_ai_action`): Tuesday to Thursday of the
 * week of the AI's morning, each row about a conversation in her inbox, a minute after its mail
 * came, and with what became of it there: who sent the reply, a draft put away, one that didn't
 * come. This morning's rows, and Tomas's from Monday, are the inbox's own (`inbox-ai.ts`), so the
 * record and the threads say the same. The costs are in cents with the fractions (C-022). In the
 * first release nothing here was sent by the AI: a draft went only by a person's Send. Made up.
 */
import type { Mate } from './inbox.ts';
import { type AiFlag, DRAFT_COST, SORT_COST, type SortKind } from './inbox-ai.ts';

/** What became of it: a sort kept, a mail filed or put back; a draft sent, put away or failed. */
export type ActionResult = 'sorted' | 'filed' | 'put-back' | 'sent' | 'put-away' | 'failed';

/** One `ai_action`: the purpose, the conversation, what it chose or wrote from, and the cost. */
export interface AiActionRec {
  id: string;
  purpose: 'decide' | 'write';
  /** The conversation it was about. */
  subject: string;
  /** Who the mail was from. */
  with: string;
  /** What it sorted the mail as (a decide). */
  chosen?: SortKind;
  /** What else it marked on the mail: about the law, about a child (C-075). */
  flags?: readonly AiFlag[];
  /** What it went on: the mail itself, or what she taught it. */
  used: string;
  result: ActionResult;
  /** Who sent a draft. */
  by?: Mate;
  /** Cents, with the fractions. */
  cost: number;
  at: string;
}

/** The week starts on Monday, midnight in her time zone. */
export const WEEK_FROM = '2026-11-16T05:00:00Z';

/** The record shows this many rows at first; Show more adds the same again. */
export const RECORD_PAGE = 20;

let n = 600;
const id = () => `01928c6e-7000-7000-8000-000000000${(n++).toString()}`;

const sort = (
  at: string,
  who: string,
  subject: string,
  chosen: SortKind,
  used: string,
  flags?: readonly AiFlag[],
): AiActionRec => ({
  id: id(),
  purpose: 'decide',
  subject,
  with: who,
  chosen,
  ...(flags ? { flags } : {}),
  used,
  result: 'sorted',
  cost: SORT_COST,
  at,
});

const draft = (
  at: string,
  who: string,
  subject: string,
  used: string,
  result: ActionResult,
  by?: Mate,
): AiActionRec => ({
  id: id(),
  purpose: 'write',
  subject,
  with: who,
  used,
  result,
  by,
  // A draft that didn't come cost nothing.
  cost: result === 'failed' ? 0 : DRAFT_COST,
  at,
});

const WEN = 'conversation-wen-contract';
const OMAR = 'conversation-omar-pilot';
const DANA = 'conversation-dana-weekly';
const JAMAL = 'conversation-jamal-sign-in';
const PRIYA = 'conversation-priya-tags';
const RAVI = 'conversation-ravi-coffee';
const INES = 'conversation-ines-invoice';
const THEO = 'conversation-theo-folders';
const MARCUS = 'conversation-marcus-yearly';

/** Newest first; each a minute after its mail came, its result as the thread has it now. */
export const earlierActions: readonly AiActionRec[] = [
  // Thursday the 19th.
  sort(
    '2026-11-19T22:16:00Z',
    'Wen Zhao',
    WEN,
    'candidate',
    'Sends the final contractor agreement to sign.',
    ['legal'],
  ),
  draft('2026-11-19T19:06:00Z', 'Omar Haddad', OMAR, 'From your pricing page', 'put-away'),
  sort('2026-11-19T19:06:00Z', 'Omar Haddad', OMAR, 'sales-lead', 'Asks about a pilot in March.'),
  draft(
    '2026-11-19T18:23:00Z',
    'Dana Whitfield',
    DANA,
    'From your export help page',
    'sent',
    'sam',
  ),
  sort(
    '2026-11-19T18:23:00Z',
    'Dana Whitfield',
    DANA,
    'support',
    'Asks whether the export can run every week by itself.',
  ),
  draft('2026-11-19T16:21:00Z', 'Jamal Reid', JAMAL, 'From your sign-in help page', 'sent', 'sam'),
  sort(
    '2026-11-19T16:21:00Z',
    'Jamal Reid',
    JAMAL,
    'support',
    'The sign-in code never arrives on his new phone.',
  ),
  draft('2026-11-19T15:41:00Z', 'Priya Nair', PRIYA, 'From your export help page', 'sent', 'maya'),
  sort(
    '2026-11-19T15:41:00Z',
    'Priya Nair',
    PRIYA,
    'support',
    'Asks whether the export keeps her tags.',
  ),
  draft('2026-11-19T14:01:00Z', 'Ravi Menon', RAVI, 'From Ravi’s email', 'put-away'),
  sort(
    '2026-11-19T14:01:00Z',
    'Ravi Menon',
    RAVI,
    'personal',
    'A friend of Sam’s, asking to meet.',
  ),
  // Wednesday the 18th.
  draft(
    '2026-11-18T15:11:00Z',
    'Ines Duarte',
    INES,
    'Nothing was charged, and the mail is as it was.',
    'failed',
  ),
  sort('2026-11-18T15:11:00Z', 'Ines Duarte', INES, 'billing', 'Asks for October’s invoice again.'),
  sort(
    '2026-11-18T14:01:00Z',
    'Ana Ruiz',
    'conversation-ana-thanks',
    'support',
    'Says the new export worked. No reply needed.',
  ),
  // Tuesday the 17th.
  draft('2026-11-17T20:01:00Z', 'Theo Park', THEO, 'From your folders help page', 'put-away'),
  sort('2026-11-17T20:01:00Z', 'Theo Park', THEO, 'support', 'Asks for folders inside folders.'),
  draft('2026-11-17T14:41:00Z', 'Marcus Bell', MARCUS, 'From your pricing page', 'sent', 'sam'),
  sort(
    '2026-11-17T14:41:00Z',
    'Marcus Bell',
    MARCUS,
    'sales-lead',
    'Asks to move his team of five to a yearly plan.',
  ),
];

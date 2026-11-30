import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { DIAL_KINDS, SORT_KINDS } from './ai-vocabulary.ts';

/** The record shows this many rows at first; Show more adds the same again. */
export const RECORD_PAGE = 20;
/** The most rows one ask returns. */
export const RECORD_MAX = 1_000;

/**
 * What became of one thing the AI did, as its thread says it now: a sort kept or filed (or put back,
 * or left to a person because it was not sure), a draft waiting, in her reply, sent, put away, or one
 * that did not work. The AI sends nothing alone in the first release (C-076), so there is no "sent
 * alone"; a draft is sent only by a person's own Send.
 */
export const RECORD_RESULTS = [
  'sorted',
  'filed',
  'put-back',
  'unsure',
  'waiting',
  'in-reply',
  'sent',
  'put-away',
  'failed',
  // A draft waiting on a kind whose dial is Off (C-075): held back, and back when the dial moves up.
  'not-offered',
] as const;

const item = z.object({
  /** The row's own: a sort's or a draft's ID; a draft that never came is the sort's ID and `:write`. */
  id: z.string(),
  /** `decide` is a sort, `write` a draft. */
  purpose: z.enum(['decide', 'write']),
  /** The conversation it was about, which the row opens; none when that mail is gone. */
  conversationId: zId.nullable(),
  /** Who the mail was from: their name, or their address; empty when the mail is gone. */
  name: z.string(),
  /** What a sort chose; none for a draft. */
  kind: z.enum(SORT_KINDS).nullable(),
  /** What the sort also marked on the mail (C-075): about the law, or about a child, which comes first. */
  flag: z.enum(['legal', 'minor']).nullable(),
  /** A reminder came due and it wrote the nudge. */
  followUp: z.boolean(),
  /** What it went on: its reason for a sort, where a draft's words came from. May be empty. */
  used: z.string(),
  result: z.enum(RECORD_RESULTS),
  /** Who sent a draft: the member whose own Send it was. */
  sentBy: zId.nullable(),
  /** Whose turn the mail is: the member who holds it, or none while nobody does. */
  holder: zId.nullable(),
  /** What it cost, in millionths of a dollar, from the balance. A draft that did not come cost nothing. */
  costMicros: z.number().int(),
  at: z.iso.datetime(),
});

/**
 * What fell into each kind this week (C-075), for the dial's screen: how many mails the AI sorted into it
 * that it was sure of, what those and their drafts cost in millionths of a dollar, and who they were from
 * (newest first, three at most). A kind with nothing this week is left out. Counted from the same rows as
 * the record, so a kind says what the record says.
 */
export const listKinds = route({
  method: 'GET',
  path: '/v1/ext/conversations/ai/kinds',
  query: z.object({
    /** Where this week starts: Monday at midnight in her time zone, as a moment. */
    weekFrom: z.iso.datetime(),
  }),
  response: z.object({
    items: z.array(
      z.object({
        kind: z.enum(DIAL_KINDS),
        count: z.number().int(),
        costMicros: z.number().int(),
        /** Who the mails were from: their name, or their address. */
        people: z.array(z.string()),
      }),
    ),
    /** Replies she sent from a draft and kept as an answer this week. */
    remembered: z.number().int(),
  }),
  name: 'list_ai_kinds',
  description:
    "Say what the AI's sort put into each kind of mail since a moment (this week), for the AI's dial screen: for each kind, how many mails it was sure of, what sorting them and drafting their replies cost in millionths of a dollar, and who they were from (three, newest first), where a mail the sort flagged as legal or about a child counts under that flag and not under its kind. Also how many replies she kept as an answer in that time. A kind with nothing is left out. Use it for More › The AI.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: 'People use it; machines and the AI cannot call it',
});

export const listRecord = route({
  method: 'GET',
  path: '/v1/ext/conversations/ai/record',
  query: z.object({
    /** How many rows, newest first; Show more asks for more. */
    limit: z.coerce.number().int().min(1).max(RECORD_MAX).default(RECORD_PAGE),
    /** Where the reporting window starts: Monday for the record, yesterday for Home. */
    weekFrom: z.iso.datetime(),
  }),
  response: z.object({
    /** The owner switched the AI off: who and when. Absent while it is on. */
    off: z.object({ by: zId.nullable(), at: z.iso.datetime() }).optional(),
    /**
     * This week, counted from the same rows the list shows: what it sorted, the drafts it wrote, the drafts
     * a person sent, what they cost together in millionths of a dollar, and the whole cents that left the
     * balance this week (one each time the running total of every cost reached a cent).
     */
    week: z.object({
      sorted: z.number().int(),
      drafts: z.number().int(),
      sent: z.number().int(),
      costMicros: z.number().int(),
      drawnCents: z.number().int(),
    }),
    /** How many rows are not in `items` yet. */
    earlier: z.number().int(),
    /** Distinct conversations sorted or with a draft sent by a teammate in the requested period. */
    handled: z.number().int(),
    items: z.array(item),
  }),
  name: 'list_ai_record',
  description:
    "Read what the AI did, newest first: every sort and every draft of the workspace, each with the conversation it was about (which it opens), who the mail was from, what it went on, what it cost in millionths of a dollar and what became of it (sorted, filed, put back, left to a person, waiting for one, in a reply, sent by whom, put away, or didn't work). The rows are the AI's own (conversations.get_ai says the same of one conversation, on and off), so the record and the threads agree. Also this week's counts and cost, the whole cents drawn from the balance this week, how many earlier rows there are, and, when the owner has switched the AI off, who and when. Use it for More › The AI › What it did.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: 'People use it; machines and the AI cannot call it',
});

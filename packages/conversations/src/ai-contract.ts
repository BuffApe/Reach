import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { DIAL_KINDS, DIAL_SETTINGS, SORT_KINDS } from './ai-vocabulary.ts';
import { thread } from './thread-contract.ts';

const CLOSED = 'People use it; machines and the AI cannot call it';
const ID = z.object({ id: zId });
const sure = z.enum(['high', 'medium', 'low']);

/**
 * What the AI says on one conversation (C-022): what it sorted the latest mail as, who it thinks the
 * mail is for, and its draft. Words that name people come back with the names filled in. `costMicros`
 * is what the sort (and the draft) cost, in millionths of a dollar, from the balance.
 */
export const aiThread = z.object({
  /** `off` until the business has taught it something; `drafting` while it works; `failed` when it could not. */
  status: z.enum(['on', 'off', 'drafting', 'failed']),
  sort: z
    .object({
      kind: z.enum(SORT_KINDS),
      sure,
      why: z.string(),
      /** Filed quietly (a notification, or spam it is sure of): nobody answers it until she puts it back. */
      filed: z.boolean(),
      costMicros: z.number().int(),
      drafted: z.boolean(),
      /**
       * The dial this mail follows (C-075): its kind's, or `minor` or `legal` when the sort flagged it (a
       * child first). On `off` there is no draft: one already waiting is held back, not thrown away, and
       * comes back when the dial moves up.
       */
      dial: z.object({ kind: z.enum(DIAL_KINDS), setting: z.enum(DIAL_SETTINGS) }),
    })
    .nullable(),
  /** Whether the Answers-you-send dial is not Off: if so she may keep an answer she sent (C-075). */
  remember: z.boolean(),
  /** The teammate it thinks the mail is for, while nobody holds it and she has not answered. */
  forMate: z.object({ memberId: zId, why: z.string() }).nullable(),
  /**
   * Its draft, on Suggest: `ready` waits for her; `unsure` has no words ("Write it yourself"); `used` is in
   * her reply; `sent` went by her own Send.
   */
  draft: z
    .object({
      id: zId,
      state: z.enum(['ready', 'unsure', 'used', 'sent']),
      body: z.string(),
      sure,
      why: z.string(),
      followUp: z.boolean(),
      remembered: z.boolean(),
    })
    .nullable(),
  /**
   * The owner switched the AI off (C-032): who and when. Only present while it is off. What it did stays
   * above, its waiting draft included; nothing new is sorted, drafted or asked, and `status` is never
   * `drafting` or `failed`.
   */
  off: z.object({ by: zId.nullable(), at: z.iso.datetime() }).optional(),
});

export const getAi = route({
  method: 'GET',
  path: '/v1/ext/conversations/threads/:id/ai',
  params: ID,
  response: aiThread,
  name: 'get_ai',
  description:
    "Read what the AI did on one conversation: what it sorted the latest mail as with how sure and why, whether it filed it, who on the team it thinks it is for, and its draft reply with where its words came from. The AI is off until the business has taught it something. Nothing it says goes to anyone: a draft waits for a person's own Send. Use it to show the sort tag and the draft card.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const answerFor = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/ai/for',
  params: ID,
  body: z.object({
    /** Yes takes it (for her) or hands it to the teammate (who is told); No leaves it in Shared; mine takes it when it was for a teammate. */
    answer: z.enum(['yes', 'no', 'mine']),
  }),
  response: z.object({ thread }),
  name: 'answer_for',
  action: { risk: 'low' },
  description:
    'Answer the AI\'s question about who a mail is for. For the caller, Yes makes it theirs and No leaves it with nobody. For a teammate, Yes hands it to them, who is told, "mine" takes it instead, and No leaves it with nobody. One person holds a conversation: a conversation someone holds meanwhile is refused with 409 and the question goes away. Use it for "For you?" and "For Sam?".',
  closedBecause: CLOSED,
});

export const answerDraft = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/ai/draft',
  params: ID,
  body: z.object({
    /**
     * `use` puts the draft in her reply (nothing goes until her own Send), `unuse` takes it back, `away` puts it away
     * for good, `remember` keeps the reply she sent from it as an approved answer.
     */
    action: z.enum(['use', 'unuse', 'away', 'remember']),
  }),
  response: aiThread,
  name: 'answer_draft',
  action: { risk: 'low' },
  description:
    "Say what was done with the AI's draft: use it (it goes in the caller's reply, never sent by this), take it back, put it away for good, or remember the reply sent from it, so the next time someone asks this the AI starts from that answer. Answers what the AI says on the conversation now.",
  closedBecause: CLOSED,
});

export const unfile = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/ai/unfile',
  params: ID,
  body: z.object({}),
  response: z.object({ thread }),
  name: 'unfile',
  action: { risk: 'low' },
  description:
    'Put back a mail the AI filed (a notification, or spam it was sure of): it returns to the views so it can be answered, and the AI does not file it again. Use it for "Put it back".',
  closedBecause: CLOSED,
});

export const retry = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/ai/retry',
  params: ID,
  body: z.object({}),
  response: aiThread,
  name: 'retry_ai',
  action: { risk: 'low' },
  description:
    'Ask the AI again for a draft on the latest mail when it could not write one. It changes nothing else on the conversation. Use it for "Try again".',
  closedBecause: CLOSED,
});

/** The most conversations one ask names (a page of the inbox). */
export const SORTS_ASKED_MAX = 100;

export const listAi = route({
  method: 'GET',
  path: '/v1/ext/conversations/ai',
  query: z.object({
    /** The conversations to ask about, by ID, separated by commas: at most a hundred. */
    ids: z
      .string()
      .trim()
      .min(1)
      .max(SORTS_ASKED_MAX * 40),
  }),
  response: z.object({
    items: z.array(
      z.object({
        id: zId,
        kind: z.enum(SORT_KINDS),
        sure,
        /** Filed quietly: a notification, or spam it is sure of. */
        filed: z.boolean(),
        /** It thinks the mail is the caller's, while nobody holds it and nobody answered. */
        forYou: z.boolean(),
      }),
    ),
  }),
  name: 'list_ai',
  description:
    "Say what the AI sorted the latest mail of each of up to a hundred conversations as, by ID (ids, separated by commas): its kind, how sure, whether it filed it, and whether it thinks it is the caller's. A conversation it has not sorted, or any at all while the AI is off, is left out. Use it to put the sort beside each row of a list; get_ai says the rest, for one conversation.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

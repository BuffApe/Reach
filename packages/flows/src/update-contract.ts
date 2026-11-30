import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { costRow } from './contract.ts';
import { pausedView } from './results-contract.ts';
import {
  BODY_MAX,
  INTENT_MAX,
  NOTE_MAX,
  SUBJECT_MAX,
  UPDATE_STATUSES,
  WHEN_KINDS,
} from './update-vocabulary.ts';
import { CHANNELS } from './vocabulary.ts';

/** Who may write updates: the signed-in member in the app; never a machine or the AI. */
const CLOSED =
  'Updates are written and sent by the owner in the app; machines and the AI do not draft or change them';

/** An update in the list the entry shows: its subject, where it stands, and how many it is for. */
export const updateRow = z.object({
  id: zId,
  subject: z.string(),
  status: z.enum(UPDATE_STATUSES),
  when: z.enum(WHEN_KINDS),
  /** How many agreed when it was last asked. */
  agreed: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
});

/** Who it goes to: a filter and a topic, and where the numbers stand now. Never a list. */
export const audienceView = z.object({
  filter: z.object({ tag: z.string().optional() }),
  topic: z.string(),
  /** How many people fit the filter, agreed or not (when it was last counted). */
  total: z.number().int().nonnegative(),
  /** How many of them agreed to the topic by email, now: the people it reaches. */
  agreed: z.number().int().nonnegative(),
  /** The first few of them by name. */
  names: z.array(z.string()),
  /** Where the time zones of the people it reaches came from (Q8), as counts. */
  zones: z.object({
    file: z.number().int().nonnegative(),
    area: z.number().int().nonnegative(),
    business: z.number().int().nonnegative(),
  }),
});

/** An update with who it goes to and, for tomorrow at ten, when it starts and ends across the zones. */
export const updateView = z.object({
  update: z.object({
    id: zId,
    status: z.enum(UPDATE_STATUSES),
    intent: z.string(),
    /** The draft was written from a release note she pasted. */
    fromNote: z.boolean(),
    subject: z.string(),
    body: z.string(),
    /** The line it goes from: one of the workspace's own, or none when it has no email line yet. */
    lineId: zId.nullable(),
    channel: z.enum(CHANNELS),
    topic: z.string(),
    when: z.enum(WHEN_KINDS),
    /** The newsletter or updates template the draft started from, if she has one. */
    templateId: zId.nullable(),
    createdAt: z.iso.datetime(),
  }),
  audience: audienceView,
  /** When tomorrow at ten first arrives somewhere and last arrives, for "later"; none for "now" or nobody. */
  span: z.object({ first: z.iso.datetime(), last: z.iso.datetime() }).nullable(),
  /** Where each person's copy stands once she has approved it: counts only, never names. All zero for a draft. */
  copies: z.object({
    scheduled: z.number().int().nonnegative(),
    retrying: z.number().int().nonnegative(),
    sent: z.number().int().nonnegative(),
    skipped: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
    undone: z.number().int().nonnegative(),
  }),
});

const ID = z.object({ id: zId });

export const listUpdates = route({
  method: 'GET',
  path: '/v1/ext/flows/updates',
  response: z.object({
    updates: z.array(updateRow),
    /**
     * Sending is paused for bounces or spam marks (C-016): she can still draft, nothing new goes until Resume. The
     * update whose results say why is named. When Reach's team holds the pause (C-130) no update says why, and the
     * words say where to write to them instead.
     */
    paused: z
      .discriminatedUnion('by', [
        z.object({ by: z.literal('rule'), updateId: zId }),
        z.object({ by: z.literal('reach'), support: z.string() }),
      ])
      .nullable(),
  }),
  name: 'list_updates',
  description:
    'List the updates the owner has made, newest first, each with its subject, where it stands (draft, scheduled, undone, sending, retrying, held, sent) and how many people it is for.',
  closedBecause: CLOSED,
});

export const startUpdate = route({
  method: 'POST',
  path: '/v1/ext/flows/updates',
  body: z.object({
    /** What she wants to tell people, in her own words. */
    intent: z.string().trim().min(1).max(INTENT_MAX),
    /** The release note she pasted, for the draft to be written from. */
    note: z.string().trim().max(NOTE_MAX).default(''),
    /** A newsletter or updates template to start from; her newest one when none is named. */
    template: zId.optional(),
  }),
  response: updateView,
  name: 'start_update',
  action: { risk: 'low' },
  description:
    'Start an update from what the owner wants to tell people ("Tell my beta users the CSV export is live."): Reach picks the audience (her beta users who agreed to Product updates: a saved filter and a topic, never a list), the line, and tomorrow at 10 am in each person\'s time zone, and the AI drafts the email from her business\'s voice, the release note she pasted and her newsletter or updates template. Nothing is sent or scheduled; it is a draft, and so is the flow it is. Without the AI the draft is her own words in plain form. Answers 404 for a template that is not hers.',
  closedBecause: CLOSED,
});

export const getUpdate = route({
  method: 'GET',
  path: '/v1/ext/flows/updates/:id',
  params: ID,
  response: updateView,
  name: 'get_update',
  description:
    "Read one update: its draft, the line, the topic and the time, and who it goes to now (how many agreed, the first few by name, where their time zones came from) with when tomorrow at ten starts and ends. Answers 404 for an update that is not this workspace's.",
  closedBecause: CLOSED,
});

export const changeUpdate = route({
  method: 'PUT',
  path: '/v1/ext/flows/updates/:id',
  params: ID,
  body: z
    .object({
      subject: z.string().trim().max(SUBJECT_MAX).optional(),
      body: z.string().trim().min(1).max(BODY_MAX).optional(),
      /** One of the workspace's own email lines. */
      lineId: zId.optional(),
      /** One of the workspace's own topics (a key from `contacts.get_topics`). */
      topic: z.string().trim().min(1).max(64).optional(),
      when: z.enum(WHEN_KINDS).optional(),
    })
    .refine((body) => Object.keys(body).length > 0),
  response: updateView,
  name: 'change_update',
  action: { risk: 'low' },
  description:
    "Change an update that is still a draft: its subject or words, the line it goes from, the topic (who gets it follows the topic) or when it goes (tomorrow at ten in each person's time zone, or right now). The line and the topic must be the workspace's own: another workspace's answers 400 and nothing is stored. Answers 409 for an update that has gone past a draft.",
  closedBecause: CLOSED,
});

export const sendUpdate = route({
  method: 'POST',
  path: '/v1/ext/flows/updates/:id/send',
  params: ID,
  body: z.object({}),
  response: updateView,
  name: 'send_update',
  action: { risk: 'high' },
  description:
    "Approve an update that is a draft (or was undone): its money is held whole first, then each person who agreed to the topic gets it at their own 10 am tomorrow, or right now when it was set to now, through the workspace's email line she chose, with their own unsubscribe link. Short of the balance it is held whole instead (never part-sent) and waits for release_update after a top-up. Nothing is sent to anyone who did not agree, and nothing at all when too many never agreed, a check blocks it, or there is no active email line (409). Each person gets it once: a retry or a second call never sends twice. Answers 404 for an update that is not this workspace's and 409 for one that is already out.",
  closedBecause: CLOSED,
});

export const undoUpdate = route({
  method: 'POST',
  path: '/v1/ext/flows/updates/:id/undo',
  params: ID,
  body: z.object({}),
  response: updateView,
  name: 'undo_update',
  action: { risk: 'low' },
  description:
    "Undo an update that has not gone to everyone yet: everyone it has not reached is stopped, what it held from the balance is given back (what already went is charged, and nothing more), and it is a draft again that can be changed or sent again. Answers 409 for an update that is a draft or has already gone to everyone, and 404 for one that is not this workspace's.",
  closedBecause: CLOSED,
});

export const releaseUpdate = route({
  method: 'POST',
  path: '/v1/ext/flows/updates/:id/release',
  params: ID,
  body: z.object({}),
  response: updateView,
  name: 'release_update',
  action: { risk: 'high' },
  description:
    "Send an update that was held for the balance, now that a top-up covers it: its money is held whole and it goes at once, except where it is night for a person, who gets it when their quiet hours end. Answers 409 for an update that is not held, or when the balance still falls short, and 404 for one that is not this workspace's.",
  closedBecause: CLOSED,
});

/** The checks on the card, in the order they are shown. */
export const CARD_CHECKS = [
  'consent',
  'quiet-hours',
  'fatigue',
  'spam',
  'content',
  'postal',
] as const;

/** One check on the card: how it stands, and the gate's own sentence when the gate has one for it. */
export const cardCheck = z.object({
  check: z.enum(CARD_CHECKS),
  /** Passes, needs a look, or stops the send. */
  status: z.enum(['pass', 'warning', 'blocked']),
  /** What the check found, in the language of the call: the gate's sentence; none where the app says it itself. */
  text: z.string().nullable(),
  /** For the spam check, what was found: `subject`, `words` and `links`. */
  found: z.array(z.enum(['subject', 'words', 'links'])),
});

export const getUpdateCard = route({
  method: 'GET',
  path: '/v1/ext/flows/updates/:id/card',
  params: ID,
  response: z.object({
    /** How many fit the filter, how many agreed to the topic, how many of those are at their weekly limit. */
    total: z.number().int().nonnegative(),
    agreed: z.number().int().nonnegative(),
    fatigued: z.number().int().nonnegative(),
    /** The most emails one person gets in a week: the limit the fatigue check counts against. */
    limit: z.number().int().positive(),
    /** Who it reaches after the skips; nobody when too many never agreed. */
    reach: z.number().int().nonnegative(),
    /** Too many never agreed: it is not sent at all. */
    tooMany: z.boolean(),
    /** The most of her people who may not have agreed, as a share from 0 to 1. */
    share: z.number(),
    checks: z.array(cardCheck),
    /** What it costs: the most it can take, the balance and whether the balance is short. A look takes nothing. */
    cost: costRow,
    /** The postal address as she saved it, for the email's footer; none until she has. */
    address: z.string().nullable(),
    /** Sending is paused for bounces or spam marks (C-016): why, and which of her flows wait. Nothing goes until Resume. */
    paused: pausedView.nullable(),
    /** Nothing stops it: no check blocks it, enough is in the balance, and someone gets it. */
    ready: z.boolean(),
  }),
  name: 'get_update_card',
  description:
    "Look at an update's card before it goes: who it reaches (how many fit the filter, how many agreed to the topic, how many are at their weekly limit, and whether too many never agreed, so that it is not sent at all), each check the gate runs for it (consent and topic, quiet hours, fatigue, spam signals, the unsubscribe link, the postal address) with what it found, and the most it can cost against the balance. A look takes nothing and keeps no decision: approving it (send_update) is what holds the cost. Once approved it says where it stands and what it cost. Without reach the cost is not metered. Answers 404 for an update that is not this workspace's.",
  closedBecause: CLOSED,
});

export const getUpdatePeople = route({
  method: 'GET',
  path: '/v1/ext/flows/updates/:id/people',
  params: ID,
  response: z.object({
    topic: z.string(),
    /** How many agreed to the topic: the people it reaches. */
    agreed: z.number().int().nonnegative(),
    /** Some of them by name, newest first, each with where their yes came from. */
    people: z.array(
      z.object({
        id: zId,
        name: z.string(),
        heard: z
          .object({ source: z.string(), evidence: z.string().nullable(), at: z.iso.datetime() })
          .nullable(),
      }),
    ),
  }),
  name: 'get_update_people',
  description:
    "Who an update goes to, by name: the people who fit its filter and agreed to its topic by email, asked of contacts now, the first hundred or so with where each yes came from and how many there are in all. Answers 404 for an update that is not this workspace's.",
  closedBecause: CLOSED,
});

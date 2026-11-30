import { cursorQuery, page, route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { DEVICES } from './vocabulary.ts';

const CLOSED = 'People and other packages use it; machines and the AI cannot call it';
const ID = z.object({ id: zId });

/** Someone an email goes to: an address, and their ID in `contacts` when the app knows it. */
export const recipient = z.object({
  address: z.string().trim().min(1).max(320),
  personId: zId.nullable().default(null),
  /** Their name as she saw it when she chose them, so a draft opened on another device reads the same. Never used to send. */
  name: z.string().trim().max(200).nullable().default(null),
});

/** A file on an email: its name and size. The most one email carries is `FILE_LIMIT`, its files together. */
export const draftFile = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(500),
  bytes: z.number().int().min(0).max(2_000_000_000),
});

/** What a draft keeps; it is also what a send is made from. */
const written = {
  /** The conversation it answers; none for a new email. */
  threadId: zId.nullable().default(null),
  /** The conversation whose mail it sends on. */
  forwardOf: zId.nullable().default(null),
  /** The line it goes from: her own address or a shared one. */
  lineId: zId.nullable().default(null),
  to: z.array(recipient).max(100).default([]),
  cc: z.array(recipient).max(100).default([]),
  bcc: z.array(recipient).max(100).default([]),
  subject: z.string().max(300).default(''),
  body: z.string().max(100_000).default(''),
  files: z.array(draftFile).max(50).default([]),
};

export const draft = z.object({
  id: zId,
  authorId: zId,
  ...written,
  startedOn: z.enum(DEVICES),
  /** "Send later": when it is to go; none for a draft. */
  sendAt: z.iso.datetime().nullable(),
  /** "Remind me if no reply": the day it comes back. */
  remindAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime(),
});

export const saveDraft = route({
  method: 'PUT',
  path: '/v1/ext/conversations/drafts/:id',
  params: ID,
  body: z.object({
    ...written,
    startedOn: z.enum(DEVICES).default('computer'),
    sendAt: z.iso.datetime().nullable().default(null),
    remindAt: z.iso.datetime().nullable().default(null),
  }),
  response: z.object({ draft }),
  name: 'save_draft',
  action: { risk: 'low' },
  description:
    "Keep an email as it is being written, under an ID the app chose: the same ID again replaces it, so it is saved as she types and a draft started on the phone is finished on the computer. A draft is its author's alone; another member's ID answers not found. It holds who it goes to (To, Cc and Bcc), the address it goes from, the subject, the words and the files' names and sizes. Use it for every pause in typing and when she closes the composer.",
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const listDrafts = route({
  method: 'GET',
  path: '/v1/ext/conversations/drafts',
  query: cursorQuery,
  response: page(draft),
  name: 'list_drafts',
  description:
    "The caller's own drafts, the one changed last first, a page at a time with a cursor. Nobody reads another member's. Use it for Drafts.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const deleteDraft = route({
  method: 'DELETE',
  path: '/v1/ext/conversations/drafts/:id',
  params: ID,
  response: z.object({ deleted: z.boolean() }),
  name: 'delete_draft',
  action: { risk: 'low' },
  description:
    'Throw away one of the caller\'s own drafts; one that is not there, or is another member\'s, answers deleted false. Use it for "Discard".',
  closedBecause: CLOSED,
});

/** What the sending gate said about one person it held or skipped: who, and why in plain words. */
const left = z.object({ address: z.string(), text: z.string() });

export const write = route({
  method: 'POST',
  path: '/v1/ext/conversations/write',
  body: z.object({
    /** The draft this sends, which goes with it. */
    draftId: zId.optional(),
    ...written,
    /** The line it goes from: her own address, or a shared one. */
    lineId: zId,
    /** She was told someone asked to stop email and chose to send anyway. */
    stopOk: z.boolean().default(false),
    /** "Remind me if no reply" (C-116): when to come back to each person in To if none of them answered. */
    remindAt: z.iso.datetime().nullable().default(null),
  }),
  response: z.object({
    /** False when nothing went: the gate held or skipped everyone, or someone asked to stop and she has not said to go on. */
    sent: z.boolean(),
    why: z.string().nullable(),
    /** Who asked to stop email and still waits for her yes: nothing went. */
    asking: z.array(z.string()),
    /** The people the gate held or skipped, when the rest went. */
    left: z.array(left),
    /** The conversations it joined or started, one for each person in To. */
    threadIds: z.array(zId),
  }),
  name: 'write',
  action: { risk: 'high' },
  description:
    "Send an email a member wrote to the people they name, as one-to-one mail: To, Cc and Bcc, from one of the workspace's lines (her own address, or a shared one), each person getting their own copy, and the Cc names shown in it; Bcc is never shown to anyone else and not kept. A new address becomes a person in the workspace's people. The sending gate checks each person first as one-to-one mail (no marketing consent, quiet hours or unsubscribe line; cost still counts): a person who asked to stop email is said back (asking) and nothing goes until the member says to go on (stopOk). What the gate holds or skips does not go, and is said; the rest do. Each person in To gets a conversation on that line, joined if it is there, which shows the mail and who sent it; a forward starts one for each person and links it to the conversation it sent on. Its files are kept by name and size, 25 MB together. With remindAt (a time that has not come yet) the sender is reminded if no one in To has answered by then: each conversation it went to comes back to their For me, saying since when, and their phone buzzes; a reply from anyone in To before then ends it quietly, and it never writes to anyone. Use it when someone sends a new email, a reply all or a forward.",
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

/** One email the team sent, as Sent lists it. */
export const sentMail = z.object({
  id: zId,
  threadId: zId,
  lineId: zId,
  lineAddress: z.string().nullable(),
  peer: z.string(),
  name: z.string().nullable(),
  subject: z.string().nullable(),
  body: z.string(),
  authorId: zId,
  cc: z.array(z.string()),
  at: z.iso.datetime(),
});

export const listSent = route({
  method: 'GET',
  path: '/v1/ext/conversations/sent',
  query: cursorQuery,
  response: page(sentMail),
  name: 'list_sent',
  description:
    'What the team sent one-to-one, newest first, a page at a time with a cursor: who it went to, from which address, its subject and first words, and the member who sent it. Use it for Sent.',
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

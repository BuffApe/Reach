import { cursorQuery, page, route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { hours, line, listedLine } from './line-contract.ts';
import {
  CAPABILITIES,
  DIRECTIONS,
  LINE_KINDS,
  MESSAGE_STATUSES,
  PURPOSES,
  SIGN_AS,
} from './vocabulary.ts';

// The line and the domains have their own files; every importer still finds them here.
export * from './domain-contract.ts';
export { line, listedLine } from './line-contract.ts';
// What the console's Workspaces list and page ask of channels (C-128).
export * from './sending-contract.ts';
// Keeping her provider for some inboxes (C-117).
export * from './split-contract.ts';
export * from './workspaces-contract.ts';

export const message = z.object({
  id: zId,
  lineId: zId,
  channel: z.enum(LINE_KINDS),
  direction: z.enum(DIRECTIONS),
  personId: zId.nullable(),
  peer: z.string(),
  subject: z.string(),
  body: z.string(),
  status: z.enum(MESSAGE_STATUSES),
  providerId: z.string().nullable(),
  /** What the send costs, in cents; a fraction of one for an email. */
  costCents: z.number(),
  /** Who sent it when it was not the line's owner: a teammate sending as them (C-113). */
  sentBy: zId.nullable(),
  createdAt: z.iso.datetime(),
});

/** A Message-ID as an email header carries it. */
const messageId = z.string().regex(/^<[^<>\s@,"]+@[^<>\s@,"]+>$/);

const CLOSED = 'Other packages ask through `useAction`; machines and the AI do not reach it';

export const addLine = route({
  method: 'POST',
  path: '/v1/ext/channels/lines',
  body: z.object({
    kind: z.enum(LINE_KINDS),
    address: z.string().trim().min(1).max(320),
    capabilities: z.enum(CAPABILITIES).optional(),
    purpose: z.enum(PURPOSES),
    hours: hours.optional(),
    privateCodes: z.boolean().default(false),
  }),
  response: z.object({ line }),
  name: 'add_line',
  action: { risk: 'low' },
  description:
    'Add a line the business talks through: its kind (an email address), the address, what it is for and, optionally, its hours. The caller becomes its owner. Use it once for each address.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const listLines = route({
  method: 'GET',
  path: '/v1/ext/channels/lines',
  query: cursorQuery,
  response: page(listedLine),
  name: 'list_lines',
  flow: true,
  description:
    "List the account's lines, newest first, a page at a time with a cursor, each saying whether it can reach anyone yet (an email line once its domain is ready). Use it to find the line to send on or to show where the business can be reached.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const getLine = route({
  method: 'GET',
  path: '/v1/ext/channels/lines/:id',
  params: z.object({ id: zId }),
  response: z.object({ line }),
  name: 'get_line',
  description:
    "Read one of the account's lines: its address, what it can do, what it is for, its hours and owner, and whether it keeps login codes private. Use it to show one line.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const updateLine = route({
  method: 'PATCH',
  path: '/v1/ext/channels/lines/:id',
  params: z.object({ id: zId }),
  body: z.object({
    purpose: z.enum(PURPOSES).optional(),
    /** A new schedule, or null for open at any time. */
    hours: hours.nullable().optional(),
    /** A shared address's sender name: any member may choose it; someone's own address has none. */
    signAs: z.enum(SIGN_AS).optional(),
  }),
  response: z.object({ line }),
  name: 'update_line',
  action: { risk: 'low' },
  description:
    "Change what a line is for or when it is open; only the fields sent change, and only the line's owner may. Send hours as null for any time. A shared address's sender name (`signAs`: the writer's name or the address's own) is the one thing any member may change. Use it when the owner names a line's purpose or sets its hours.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const listMessages = route({
  method: 'GET',
  path: '/v1/ext/channels/messages',
  query: cursorQuery.extend({
    lineId: zId.optional(),
    direction: z.enum(DIRECTIONS).optional(),
    personId: zId.optional(),
  }),
  response: page(message),
  name: 'list_messages',
  description:
    'List messages sent and received, newest first, a page at a time, optionally for one line, one direction or one person. A line that keeps login codes private shows them only to its owner.',
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const getMessage = route({
  method: 'GET',
  path: '/v1/ext/channels/messages/:id',
  params: z.object({ id: zId }),
  response: z.object({
    message: z.object({
      id: zId,
      lineId: zId,
      direction: z.enum(DIRECTIONS),
      /** Its subject (empty for none), so a reply goes out as "Re: <subject>" (C-139). */
      subject: z.string(),
    }),
  }),
  name: 'get_message',
  description:
    "Say that a message is this account's own and which way it went (in or out), with the line it is on and its subject, and nothing else. Answers 404 for a message that is not this account's, or on a line that keeps login codes private from the caller. Other packages ask it before they keep a reference to a message (C-023), and for the subject a reply answers (C-139).",
  carries: ['content'],
  closedBecause: CLOSED,
});

export const quote = route({
  method: 'GET',
  path: '/v1/ext/channels/quote',
  query: z.object({
    lineId: zId,
    count: z.coerce.number().int().min(1).max(1_000_000).default(1),
  }),
  response: z.object({
    costCents: z.number(),
    consent: z.enum(['email', 'text', 'call', 'push', 'in_app']),
  }),
  name: 'quote',
  description:
    'Say what sending a given number of messages on a line would cost, in cents, and the kind of consent that channel needs. Nothing is sent or charged. Use it before a send to show the price.',
  closedBecause: CLOSED,
});

export const send = route({
  method: 'POST',
  path: '/v1/ext/channels/send',
  body: z.object({
    lineId: zId,
    to: z.string().trim().min(1).max(320),
    subject: z.string().trim().max(300).default(''),
    body: z.string().min(1).max(100_000),
    personId: zId.optional(),
    layoutStyle: z.enum(['plain', 'bold', 'soft']).optional(),
    deliveryRef: z
      .string()
      .regex(/^flow-run-[0-9a-f-]{36}-[0-9]{1,2}$/)
      .optional(),
    fromName: z.string().trim().min(1).max(120).optional(),
    /**
     * The one-click unsubscribe address of a marketing or update email (C-139, RFC 8058): an https one
     * goes out as List-Unsubscribe with List-Unsubscribe-Post, for the mailbox's own button. None on
     * transactional mail. Development's loopback http address stays in the words only.
     */
    unsubscribe: z.url().max(900).optional(),
    replyTo: z.string().trim().min(1).max(320).optional(),
    /** Who else it went to (C-111), said in the mail. BuffCore's mail has no Cc header yet, so each person gets their own copy. */
    cc: z.array(z.string().trim().min(1).max(320)).max(100).optional(),
    /** The Message-ID this answers, and the conversation's, oldest first (`<local@domain>`). */
    inReplyTo: messageId.optional(),
    references: z.array(messageId).max(50).optional(),
  }),
  response: z.object({ message: message }),
  name: 'send',
  action: { risk: 'high' },
  // A flow her product starts sends, after the gate (C-135).
  flow: true,
  description:
    'Send a message on a line to an address, with an optional subject, a reference to the person, a name to show as the sender (an own address always shows its owner’s, a shared one the business’s unless it signs as the writer), a one-click unsubscribe address for marketing and update mail, an address for replies, who else it went to (Cc, said in the mail, one copy each) and the conversation it continues (the Message-ID it answers and the ones before it). The answer is the message with its status. It checks nothing about consent: the caller asks the gate first.',
  carries: ['content', 'contact'],
  closedBecause:
    'Sending goes through the sending gate; machines and the AI never call it directly',
});

/** A provider's call: its body goes to the adapter for the kind, which reads it. */
export const receive = route({
  method: 'POST',
  path: '/v1/ext/channels/receive/:kind',
  params: z.object({ kind: z.enum(LINE_KINDS) }),
  body: z.record(z.string(), z.unknown()),
  response: z.object({ status: z.enum(['stored', 'updated', 'ignored']) }),
  name: 'receive_from_provider',
  intake: true,
  description:
    "Take what a channel's provider posts: a message that arrived on one of the account's lines, or a report on an earlier send (delivered, opened, bounced, complained). Answers stored, updated or ignored.",
  carries: ['content', 'contact'],
  closedBecause:
    "A provider's call, made with a key scoped to this extension; the AI never makes it",
});

import { cursorQuery, page, route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { mail } from './mail-contract.ts';
import { item, note, replied, thread } from './thread-contract.ts';
import { DIRECTIONS, ITEM_KINDS, REPLY_KINDS, THREAD_STATUSES, VIEWS } from './vocabulary.ts';

export * from './alert-contract.ts';
export { countThreads } from './count-contract.ts';
// Drafts, writing to anyone and Sent (C-111).
export * from './draft-contract.ts';
export { FILE_KINDS, mail, mailBlock, mailFile } from './mail-contract.ts';
// "Remind me if no reply" (C-116): ending one.
export * from './reminder-contract.ts';
// How Sent opens for each member (C-144).
export * from './sent-view-contract.ts';

// The conversation, a line of its timeline and a private note live in `thread-contract.ts`.
export { item, note, thread } from './thread-contract.ts';

const CLOSED = 'People and other packages use it; machines and the AI cannot call it';
const ID = z.object({ id: zId });

export const open = route({
  method: 'POST',
  path: '/v1/ext/conversations/open',
  body: z.object({
    lineId: zId,
    /** The other party's address on that line. */
    peer: z.string().trim().min(1).max(320),
    personId: zId.optional(),
    kind: z.enum(ITEM_KINDS).default('message'),
    direction: z.enum(DIRECTIONS).default('in'),
    body: z.string().max(100_000).default(''),
    /** The channel's own ID for it: the same one again adds nothing. */
    reference: z.string().trim().min(1).max(200).optional(),
    at: z.iso.datetime().optional(),
    /** A message in from someone who asked not to be contacted on this channel: kept, and flagged. */
    noContact: z.boolean().optional(),
    /** How the email reads when there is more to it than its words: cleaned blocks, history, files (C-112). */
    mail: mail.optional(),
    /** The provider filed it as spam (C-112): a conversation it starts waits in Spam. */
    spam: z.boolean().optional(),
  }),
  response: z.object({ thread, item, added: z.boolean() }),
  name: 'open',
  action: { risk: 'low' },
  description:
    "Start a conversation from a message, a call or a voicemail, or add it to the one already open with that address on that line; a new message from them reopens a finished conversation and wakes a snoozed one. The same channel reference twice adds nothing and answers added false. A mail may come with how it reads (cleaned blocks, the history it repeats, its files, a sender nobody confirmed) and with the provider's spam verdict: a conversation that spam starts waits in Spam and buzzes nobody, while one already in the inbox keeps the mail in the inbox. Use it when something arrives or is sent.",
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const list = route({
  method: 'GET',
  path: '/v1/ext/conversations/threads',
  query: cursorQuery.extend({
    view: z.enum(VIEWS).default('mine'),
    /** Only the conversations on this line (an address's own view). */
    lineId: zId.optional(),
    /** Home's brief asks for mail/reply facts and counts team answers from this moment. */
    briefFrom: z.iso.datetime().optional(),
  }),
  response: page(thread).extend({
    /** The workspace's brief facts, on the first open page. */
    brief: z
      .object({
        receivedMail: z.boolean(),
        answered: z.array(z.object({ memberId: zId, count: z.number().int() })),
      })
      .optional(),
  }),
  name: 'list',
  description:
    "List conversations, newest first, a page at a time with a cursor, each with who it is with, who holds it and its newest words: mine (open and not snoozed, held by the caller, named in a teammate's note, the caller's reminder that came back with no reply, or unheld with an open 'For you?' suggestion for the caller), unassigned (open, not snoozed, held by nobody), open (open and not snoozed, held by anyone), snoozed, done or all (every one, snoozed and finished too, but not what is filed as spam) or spam (only what the provider filed as spam, which no other view holds); lineId keeps only one line's. Use it to fill an inbox, or pass briefFrom for Home's mail status, recent mentions and team activity.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** The update a conversation answers, by name (C-023): none when it answers nothing `flows` knows. */
const answers = z.object({ updateId: zId, subject: z.string() }).nullable();

export const getThread = route({
  method: 'GET',
  path: '/v1/ext/conversations/threads/:id',
  params: ID,
  response: z.object({
    thread,
    items: z.array(item),
    answers,
    /** The other members with a draft open on it now, for "Maya is replying" (C-111, C-114). */
    replying: z.array(zId),
    /** Another member's reply in the last ten minutes, last in the timeline: a second reply asks first (C-114). */
    replied: replied.nullable(),
  }),
  name: 'get_thread',
  description:
    "Read one conversation with its timeline, oldest first: messages, calls, voicemails, the AI's actions and the team's private notes. A call or a voicemail shows its words only to the owner and the holder. It also says which update the conversation answers, by name, when a reply linked it to one, which other members have a draft open on it (written to in the last ten minutes, not sent later), so the team sees who is replying, and which teammate replied in the last ten minutes with nothing since, so a second reply can ask first. Use it to show one conversation.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const take = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/take',
  params: ID,
  body: z.object({}),
  response: z.object({ thread }),
  name: 'take',
  action: { risk: 'low' },
  description:
    'Pick up a conversation nobody holds, so the caller holds it; the first to pick it up holds it. The owner may also take back one someone else holds, a teammate may not, and a watcher may not hold any. Use it for "I am on it".',
  closedBecause: CLOSED,
});

export const assign = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/assign',
  params: ID,
  body: z.object({
    /** The member to hand it to, or null to let go of it so nobody holds it (Undo of "I'm on it"). */
    memberId: zId.nullable(),
  }),
  response: z.object({ thread }),
  name: 'assign',
  action: { risk: 'low' },
  description:
    'Hand a conversation to another member of the workspace, who then holds it, or let it go with a null member so nobody holds it. Only its holder or the owner may, and only to an owner or a teammate, never a watcher. Mail to someone’s own address stays theirs and is never handed. Use it for a handover, to undo "I am on it", or for the owner to give one a person.',
  closedBecause: CLOSED,
});

export const updateThread = route({
  method: 'PATCH',
  path: '/v1/ext/conversations/threads/:id',
  params: ID,
  body: z.object({
    status: z.enum(THREAD_STATUSES).optional(),
    /** A time in the future to snooze until, or null to wake it now. */
    snoozedUntil: z.iso.datetime().nullable().optional(),
  }),
  response: z.object({ thread }),
  name: 'update_thread',
  action: { risk: 'low' },
  description:
    'Finish or reopen a conversation, or snooze it until a later time (or wake it with null); only the fields sent change. Only its holder or the owner may. Use it for done, for reopen and for snooze until Thursday.',
  closedBecause: CLOSED,
});

export const addNote = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/notes',
  params: ID,
  body: z.object({
    text: z.string().trim().min(1).max(20_000),
    /** The teammates the note names ("@Sam"): only an owner or a teammate of this workspace. */
    mentions: z.array(zId).max(20).default([]),
  }),
  response: z.object({ note }),
  name: 'note',
  action: { risk: 'low' },
  description:
    "Add a private note to a conversation: the team reads it, the other person never does. Any member may, a watcher too. It may name teammates (an owner or a teammate, never a watcher or anyone outside the workspace): the conversation is then in their For me and their phone buzzes, with a push that says only that they were mentioned, never the note's words. Use it to leave a word for whoever picks the conversation up next.",
  carries: ['content'],
  closedBecause: CLOSED,
});

export const search = route({
  method: 'GET',
  path: '/v1/ext/conversations/search',
  query: cursorQuery.extend({ q: z.string().trim().min(1).max(200) }),
  response: page(item),
  name: 'search',
  description:
    "Find items whose words contain the text, newest first, a page at a time with a cursor. A call's or voicemail's words are searched only for the owner and for conversations the caller holds. Use it to find what someone wrote.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

/** A reply as it is listed: who wrote it, what they wrote and what it was taken as. */
const linked = z.object({
  id: zId,
  personId: zId.nullable(),
  /** Their name when `contacts` has one. */
  name: z.string().nullable(),
  peer: z.string(),
  kind: z.enum(REPLY_KINDS),
  words: z.string(),
  at: z.iso.datetime(),
  /** The conversation it became; none for an unsubscribe or a stop. */
  threadId: zId.nullable(),
});

export const linkReply = route({
  method: 'POST',
  path: '/v1/ext/conversations/link_reply',
  body: z.object({
    /** The message that came in: `channels`' ID for it, which is also the item's reference. */
    messageId: zId,
    /** The email it answered, by `channels`' ID. */
    answers: zId,
    peer: z.string().trim().min(1).max(320),
    personId: zId.optional(),
    kind: z.enum(REPLY_KINDS),
    /** The first line they wrote. */
    words: z.string().trim().max(500).default(''),
    at: z.iso.datetime().optional(),
  }),
  response: z.object({ reply: linked, added: z.boolean() }),
  name: 'link_reply',
  action: { risk: 'low' },
  description:
    "Remember what a reply answered: the email it was an answer to, the update that email was a copy of (asked of flows when it is there) and what the reply was taken as (an unsubscribe or a stop, honored at once, or a conversation, which it names by the message's own reference). The same message twice adds nothing and answers added false. Use it when a reply comes in to something Reach sent.",
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const listReplies = route({
  method: 'GET',
  path: '/v1/ext/conversations/replies',
  query: z.object({ updateId: zId }),
  response: z.object({ replies: z.array(linked) }),
  name: 'list_replies',
  audit: 'sensitive-read',
  description:
    "The replies to one update, oldest first (the first hundred), each with who wrote it, their words and what it was taken as, and the conversation it became. Use it to show an update's replies.",
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const reply = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/reply',
  params: ID,
  body: z.object({
    text: z.string().trim().min(1).max(100_000),
    /** "Remind me if no reply" (C-116): a time to come back at if they have not answered by then. */
    remindAt: z.iso.datetime().nullable().default(null),
  }),
  response: z.object({
    /** False when the sending gate held or skipped it: nothing went, and `why` says so in plain words. */
    sent: z.boolean(),
    why: z.string().nullable(),
    item: item.nullable(),
  }),
  name: 'reply',
  action: { risk: 'high' },
  description:
    'Answer a conversation on the line and the channel it is on, to the person it is with. The sending gate checks it first (consent, cost): if it holds or skips the reply nothing goes and the answer says why. A reply that goes joins the timeline as an item out. With remindAt (a time that has not come yet) the caller is reminded if the person has not answered by then: the conversation comes back to their For me, saying since when, and their phone buzzes; a reply before then ends it quietly, and it never writes to the person. Only an owner or a teammate may; a watcher never answers. Use it when someone types a reply.',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const notSpam = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/not-spam',
  params: ID,
  body: z.object({}),
  response: z.object({ thread }),
  name: 'not_spam',
  action: { risk: 'low' },
  description:
    'Move a conversation out of Spam and into the inbox, and say mail from its sender is not spam (asked of contacts by key, when it is there), so their later mail comes in too. A conversation that is not in Spam changes nothing. Use it for "Not spam".',
  closedBecause: CLOSED,
});

export const showImages = route({
  method: 'POST',
  path: '/v1/ext/conversations/threads/:id/show-images',
  params: ID,
  body: z.object({}),
  response: z.object({ thread }),
  name: 'show_images',
  action: { risk: 'low' },
  description:
    'Always show the pictures of this sender\'s mail: it is remembered on the conversation, which is with one address. Pictures of mail from someone the team has never written to wait until someone asks. Use it for "Always show from this sender".',
  closedBecause: CLOSED,
});

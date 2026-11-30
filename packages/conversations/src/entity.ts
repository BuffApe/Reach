import { defineEntity, type InferEntity, markSensitive, p, primaryId } from '@buffcore/db';
import type { Mail } from './mail-contract.ts';
import { DIRECTIONS, ITEM_KINDS, REPLY_KINDS, THREAD_STATUSES } from './vocabulary.ts';

/**
 * A conversation: everything said between the business and one other party on one line. There is
 * one for each line and address, so a new message joins it (and reopens it when it was done). `lineId`
 * is the channel's line and `personId` the contact, both by reference; either may be unknown to the
 * package that owns it, so the conversation also keeps the address (`peer`) it is on.
 */
export const ThreadEntity = defineEntity({
  name: 'ConversationsThread',
  tableName: 'conversations_thread',
  uniques: [
    { name: 'conversations_thread_line_peer_unique', properties: ['accountId', 'lineId', 'peer'] },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    lineId: p.uuid(),
    peer: p.text(),
    personId: p.uuid().nullable().index(),
    status: p.enum(THREAD_STATUSES).default('open'),
    /** Out of the Mine and Unassigned views until then; null when not snoozed. */
    snoozedUntil: p.datetime().nullable(),
    /**
     * The other party asked not to be contacted on this channel, and wrote anyway: kept, and flagged so
     * the inbox can suggest a channel they agreed to. It follows their latest message in.
     */
    noContact: p.boolean().default(false),
    /** The provider filed it as spam (C-112): it is in Spam, not in the inbox, until someone says it is not. */
    spam: p.boolean().default(false),
    /** The team chose "Always show" for this sender (C-112): its pictures show. */
    showImages: p.boolean().default(false),
    /** A forward started it (C-111): the conversation whose mail it sent on. */
    forwardedFrom: p.uuid().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('ConversationsThread', { peer: 'contact' });

/** One thing that happened in a conversation. `reference` is the channel's own message (or call) ID. */
export const ItemEntity = defineEntity({
  name: 'ConversationsItem',
  tableName: 'conversations_item',
  uniques: [
    { name: 'conversations_item_reference_unique', properties: ['accountId', 'reference'] },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    threadId: p.uuid().index(),
    kind: p.enum(ITEM_KINDS),
    direction: p.enum(DIRECTIONS),
    body: p.text().default(''),
    reference: p.text().nullable(),
    /** How an email reads when there is more to it than its words: cleaned blocks, history, files (C-112). */
    mail: p.json<Mail>().nullable(),
    /** An email a member wrote (C-111): who on the team sent it, its subject, and who it was copied to (Cc; Bcc is never kept). */
    authorId: p.uuid().nullable().index(),
    subject: p.text().nullable(),
    copies: p.json<string[]>().nullable(),
    /** When it happened, which is not always when it was recorded. */
    at: p.datetime(),
  },
});
markSensitive('ConversationsItem', {
  body: 'content',
  mail: 'content',
  subject: 'content',
  copies: 'contact',
});

/** Who holds a conversation. One row at most for each, so two people cannot both hold it. */
export const HolderEntity = defineEntity({
  name: 'ConversationsHolder',
  tableName: 'conversations_holder',
  uniques: [{ name: 'conversations_holder_thread_unique', properties: ['threadId'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    threadId: p.uuid(),
    memberId: p.uuid().index(),
    since: p.datetime(),
  },
});

/**
 * A private note: the team's own words about a conversation, never sent to the other party. `mentions`
 * are the teammates it names ("@Sam", C-114): the conversation is in their For me and their phone buzzes.
 */
export const NoteEntity = defineEntity({
  name: 'ConversationsNote',
  tableName: 'conversations_note',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    threadId: p.uuid().index(),
    authorId: p.uuid(),
    text: p.text(),
    mentions: p.json<string[]>(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('ConversationsNote', { text: 'content' });

/**
 * What a reply answered (C-023): the message that came in (`messageId`, `channels`' own ID, which is
 * also the item's reference), the email it answered (`answeredId`), the update that email was a copy of
 * when `flows` is there to say, and what the reply was taken as. A reply that became a conversation
 * names it (`threadId`); an unsubscribe or a stop opens none. `words` is the first line they wrote.
 */
export const ReplyLinkEntity = defineEntity({
  name: 'ConversationsReplyLink',
  tableName: 'conversations_reply_link',
  uniques: [
    { name: 'conversations_reply_link_message_unique', properties: ['accountId', 'messageId'] },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    messageId: p.uuid(),
    answeredId: p.uuid(),
    /** Who wrote it, by address: what a reply shows when `contacts` has no name for them. */
    peer: p.text(),
    updateId: p.uuid().nullable().index(),
    threadId: p.uuid().nullable().index(),
    personId: p.uuid().nullable(),
    kind: p.enum(REPLY_KINDS),
    words: p.text().default(''),
    at: p.datetime(),
  },
});
markSensitive('ConversationsReplyLink', { peer: 'contact', words: 'content' });

export type Thread = InferEntity<typeof ThreadEntity>;
export type ReplyLink = InferEntity<typeof ReplyLinkEntity>;
export type Item = InferEntity<typeof ItemEntity>;
export type Holder = InferEntity<typeof HolderEntity>;
export type Note = InferEntity<typeof NoteEntity>;

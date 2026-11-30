import { zId } from '@buffcore/contracts';
import { z } from 'zod';
import { mail } from './mail-contract.ts';
import { DIRECTIONS, THREAD_STATUSES, TIMELINE_KINDS } from './vocabulary.ts';

const holder = z.object({ memberId: zId, since: z.iso.datetime() });

/** A conversation's newest words, as a row shows them: none when the caller may not hear them. */
const last = z.object({
  body: z.string(),
  direction: z.enum(DIRECTIONS),
  at: z.iso.datetime(),
});

/**
 * A conversation as the inbox lists it. `lineAddress` is null when `channels` is not there to say
 * it, and `name` when `contacts` has no name for the person: the row then shows `peer`.
 */
export const thread = z.object({
  id: zId,
  lineId: zId,
  lineAddress: z.string().nullable(),
  peer: z.string(),
  personId: zId.nullable(),
  name: z.string().nullable(),
  status: z.enum(THREAD_STATUSES),
  snoozedUntil: z.iso.datetime().nullable(),
  holder: holder.nullable(),
  last: last.nullable(),
  /** The provider filed it as spam (C-112): it is in Spam, not in the inbox, and it has no composer. */
  spam: z.boolean(),
  /** The team chose "Always show" for this sender: its pictures show. */
  showImages: z.boolean(),
  /** A forward started it (C-111): the conversation whose mail it sent on. */
  forwardedFrom: zId.nullable(),
  /**
   * Why it is the caller's to see when a teammate's note named them (C-114): who wrote it, its first
   * line and when. None when the caller holds it, or no note names them.
   */
  mention: z.object({ by: zId, words: z.string(), at: z.iso.datetime() }).nullable(),
  /** The other members with a draft open on it now: "Sam is replying", in its row too (C-114). */
  replying: z.array(zId),
  /**
   * The caller's reminder came back (C-116): nobody answered the email they sent on this day. None
   * when they have no reminder back on it.
   */
  noReplySince: z.iso.datetime().nullable(),
  /** Home's brief asks whether the last item was mail and a mention still needs an answer. */
  brief: z.object({ mail: z.boolean(), mentioned: z.boolean() }).optional(),
  createdAt: z.iso.datetime(),
});

/**
 * One line of a conversation's timeline. A call or a voicemail is `hidden` (no words, no reference)
 * from anyone but the owner and the holder; a private note has its author.
 */
export const item = z.object({
  id: zId,
  threadId: zId,
  kind: z.enum(TIMELINE_KINDS),
  direction: z.enum(DIRECTIONS),
  body: z.string(),
  hidden: z.boolean(),
  reference: z.string().nullable(),
  /** Who on the team wrote it (a note, or an email sent from the inbox, C-111); none for mail that came in. */
  authorId: zId.nullable(),
  /** The subject of an email a member sent; none for anything else. */
  subject: z.string().nullable(),
  /** Who an email a member sent was copied to (Cc; Bcc is never kept). */
  cc: z.array(z.string()),
  /** How an email reads, when there is more to it than its words (C-112): null for any other item. */
  mail: mail.nullable(),
  at: z.iso.datetime(),
});

export const note = z.object({
  id: zId,
  threadId: zId,
  authorId: zId,
  text: z.string(),
  /** The teammates it names ("@Sam"). */
  mentions: z.array(zId),
  createdAt: z.iso.datetime(),
});

/** The teammate who replied a moment ago, which a second reply asks about first (C-114). */
export const replied = z.object({ memberId: zId, at: z.iso.datetime() });

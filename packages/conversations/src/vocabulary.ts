/** Where a conversation is: waiting to be answered, or finished. A new message on a done one reopens it. */
export const THREAD_STATUSES = ['open', 'done'] as const;
export type ThreadStatus = (typeof THREAD_STATUSES)[number];

/** What an item is. A private note is its own record; it joins the timeline when one is read. */
export const ITEM_KINDS = ['message', 'call', 'voicemail', 'ai_action'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** What a timeline shows: the stored items and the private notes among them. */
export const TIMELINE_KINDS = [...ITEM_KINDS, 'note'] as const;

/** Which way an item went: `in` came from the other person; `out` is the business's (a person, a note, the AI). */
export const DIRECTIONS = ['in', 'out'] as const;
export type Direction = (typeof DIRECTIONS)[number];

/**
 * The views an inbox needs: what I hold, what nobody holds, everything open (`open`), what is
 * asleep, what is finished, and every one (`all`); and Spam (C-112), which holds what the provider
 * filed as spam and none of the others do.
 */
export const VIEWS = ['mine', 'unassigned', 'open', 'snoozed', 'done', 'all', 'spam'] as const;
export type View = (typeof VIEWS)[number];

/** Who a member is in a conversation (Q9). A watcher reads and adds private notes, and never answers. */
export const ROLES = ['owner', 'teammate', 'watcher'] as const;
export type Role = (typeof ROLES)[number];

/** What only the owner and the holder may hear or read: a call's audio, a voicemail's words. */
export const RESTRICTED_KINDS: readonly ItemKind[] = ['call', 'voicemail'];

/**
 * What a reply to something Reach sent was taken as (C-023): a stop or an unsubscribe, honored at once and
 * opening nothing, or a conversation. The front desk (C-018) adds the other kinds.
 */
export const REPLY_KINDS = ['unsubscribe', 'stop', 'conversation'] as const;
export type ReplyKind = (typeof REPLY_KINDS)[number];

/** Where a draft was started, so a phone's draft says so on the computer (C-111). */
export const DEVICES = ['phone', 'tablet', 'computer'] as const;
export type Device = (typeof DEVICES)[number];

/** The most one email can carry, its files together (C-098): 25 MB. */
export const FILE_LIMIT = 25 * 1024 * 1024;

/**
 * Where a reminder is (C-116): waiting for its time, back (it came due with no reply: the
 * conversation is in her For me, saying so), answered (someone replied first, so it never came
 * back) or cancelled (she ended it).
 */
export const REMINDER_STATUSES = ['waiting', 'back', 'answered', 'cancelled'] as const;
export type ReminderStatus = (typeof REMINDER_STATUSES)[number];

/** The job that brings reminders back: it runs on the worker at the time she chose. */
export const REMINDER_JOB = 'conversations.reminder';

/** How long an open draft counts as "is replying" on a thread (C-114). */
export const REPLYING_MINUTES = 10;

/** What only the Owner may do: nothing here yet. */
export const OWNER_ONLY = [] as const;

/**
 * What a Teammate may do besides reading: start, take, hand over, snooze, finish and answer
 * conversations, write to anyone and keep drafts (C-111), and add a private note. A Watcher holds only the note: it reads and adds private
 * notes, and never answers or holds a conversation (Q9).
 */
export const TEAMMATE = [
  'conversations.open',
  'conversations.link_reply',
  'conversations.reply',
  'conversations.take',
  'conversations.assign',
  'conversations.update_thread',
  'conversations.note',
  'conversations.alert',
  'conversations.set_alert_settings',
  'conversations.set_sent_view',
  'conversations.not_spam',
  'conversations.show_images',
  'conversations.write',
  'conversations.save_draft',
  'conversations.delete_draft',
  'conversations.cancel_reminder',
  // The AI's sort and drafts (C-022): answering what it asks, using its draft, putting a mail back.
  'conversations.answer_for',
  'conversations.answer_draft',
  'conversations.unfile',
  'conversations.retry_ai',
] as const;

/**
 * What a Watcher may do besides reading: add a private note, and change their own alert settings
 * (what buzzes their own phone is theirs, C-024) and how their own Sent opens (C-144).
 */
export const WATCHER = [
  'conversations.note',
  'conversations.set_alert_settings',
  'conversations.set_sent_view',
] as const;

export type Action = (typeof OWNER_ONLY)[number] | (typeof TEAMMATE)[number];

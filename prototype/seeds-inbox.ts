/**
 * The team inbox's states for the panel (C-020, C-021, C-114, C-116, C-023): the morning after the
 * CSV export update went, with every conversation on her four addresses, each state played from
 * there (`inbox-scripts.ts`).
 */
import { signerOf, usesIn } from './inbox-page.ts';
import { baseOf, type InboxState, playInbox, scripts } from './inbox-scripts.ts';
import type { Page } from './store.ts';
import { yesToday } from './write-scripts.ts';

export type { InboxState } from './inbox-scripts.ts';

const G = 'prototype.group.inbox';

/** The panel's words for each state. */
export const inboxStates = [
  { key: 'inbox-nothing', label: 'prototype.state.inboxNothing', group: G },
  { key: 'inbox-views', label: 'prototype.state.inboxViews', group: G },
  { key: 'inbox-for-me', label: 'prototype.state.inboxForMe', group: G },
  { key: 'inbox-shared', label: 'prototype.state.inboxShared', group: G },
  { key: 'inbox-select', label: 'prototype.state.inboxSelect', group: G },
  { key: 'inbox-thread', label: 'prototype.state.inboxThread', group: G },
  { key: 'inbox-mention', label: 'prototype.state.inboxMention', group: G },
  { key: 'inbox-sent', label: 'prototype.state.inboxSent', group: G },
  { key: 'inbox-replying', label: 'prototype.state.inboxReplying', group: G },
  { key: 'inbox-second-reply', label: 'prototype.state.inboxSecond', group: G },
  { key: 'inbox-long', label: 'prototype.state.inboxLong', group: G },
  { key: 'inbox-opted-out', label: 'prototype.state.inboxOptedOut', group: G },
  { key: 'inbox-reminder', label: 'prototype.state.inboxReminder', group: G },
  { key: 'inbox-race', label: 'prototype.state.inboxRace', group: G },
  { key: 'inbox-denied', label: 'prototype.state.inboxDenied', group: G },
  { key: 'inbox-watcher', label: 'prototype.state.inboxWatcher', group: G },
  { key: 'inbox-snooze-choices', label: 'prototype.state.inboxSnoozeChoices', group: G },
  { key: 'inbox-snoozed', label: 'prototype.state.inboxSnoozed', group: G },
  { key: 'inbox-search', label: 'prototype.state.inboxSearch', group: G },
  { key: 'inbox-empty-view', label: 'prototype.state.inboxEmpty', group: G },
  { key: 'inbox-offline', label: 'prototype.state.inboxOffline', group: G },
  { key: 'inbox-slow', label: 'prototype.state.inboxSlow', group: G },
  // Writing and reading mail (C-111, C-112, C-113, C-116)
  { key: 'inbox-write-empty', label: 'prototype.state.inboxWriteEmpty', group: G },
  { key: 'inbox-write-suggest', label: 'prototype.state.inboxWriteSuggest', group: G },
  { key: 'inbox-write-typing', label: 'prototype.state.inboxWriteTyping', group: G },
  { key: 'inbox-write-copies', label: 'prototype.state.inboxWriteCopies', group: G },
  { key: 'inbox-write-from', label: 'prototype.state.inboxWriteFrom', group: G },
  { key: 'inbox-write-as', label: 'prototype.state.inboxWriteAs', group: G },
  { key: 'inbox-write-uploading', label: 'prototype.state.inboxWriteUploading', group: G },
  { key: 'inbox-write-too-big', label: 'prototype.state.inboxWriteTooBig', group: G },
  { key: 'inbox-write-stop', label: 'prototype.state.inboxWriteStop', group: G },
  { key: 'inbox-write-later', label: 'prototype.state.inboxWriteLater', group: G },
  { key: 'inbox-write-scheduled', label: 'prototype.state.inboxWriteScheduled', group: G },
  { key: 'inbox-write-sent', label: 'prototype.state.inboxWriteSent', group: G },
  { key: 'inbox-write-failed', label: 'prototype.state.inboxWriteFailed', group: G },
  { key: 'inbox-write-offline', label: 'prototype.state.inboxWriteOffline', group: G },
  { key: 'inbox-write-remind', label: 'prototype.state.inboxWriteRemind', group: G },
  { key: 'inbox-write-reminded', label: 'prototype.state.inboxWriteReminded', group: G },
  { key: 'inbox-reply-all', label: 'prototype.state.inboxReplyAll', group: G },
  { key: 'inbox-reply-remind', label: 'prototype.state.inboxReplyRemind', group: G },
  { key: 'inbox-forward', label: 'prototype.state.inboxForward', group: G },
  { key: 'inbox-forwarded', label: 'prototype.state.inboxForwarded', group: G },
  { key: 'inbox-drafts', label: 'prototype.state.inboxDrafts', group: G },
  { key: 'inbox-sent-view', label: 'prototype.state.inboxSentView', group: G },
  { key: 'inbox-reply-files', label: 'prototype.state.inboxReplyFiles', group: G },
  { key: 'inbox-reply-copies', label: 'prototype.state.inboxReplyCopies', group: G },
  { key: 'inbox-reply-sent-files', label: 'prototype.state.inboxReplySentFiles', group: G },
  { key: 'inbox-reply-as', label: 'prototype.state.inboxReplyAs', group: G },
  { key: 'inbox-reminder-due', label: 'prototype.state.inboxReminderDue', group: G },
  { key: 'inbox-letter', label: 'prototype.state.inboxLetter', group: G },
  { key: 'inbox-letter-images', label: 'prototype.state.inboxLetterImages', group: G },
  { key: 'inbox-letter-whole', label: 'prototype.state.inboxLetterWhole', group: G },
  { key: 'inbox-quoted', label: 'prototype.state.inboxQuoted', group: G },
  { key: 'inbox-quoted-open', label: 'prototype.state.inboxQuotedOpen', group: G },
  { key: 'inbox-files', label: 'prototype.state.inboxFiles', group: G },
  { key: 'inbox-viewer', label: 'prototype.state.inboxViewer', group: G },
  { key: 'inbox-saved', label: 'prototype.state.inboxSaved', group: G },
  { key: 'inbox-spam', label: 'prototype.state.inboxSpam', group: G },
  { key: 'inbox-unconfirmed', label: 'prototype.state.inboxUnconfirmed', group: G },
  { key: 'inbox-not-spam', label: 'prototype.state.inboxNotSpam', group: G },
  { key: 'inbox-letter-offline', label: 'prototype.state.inboxLetterOffline', group: G },
  { key: 'inbox-thread-slow', label: 'prototype.state.inboxThreadSlow', group: G },
  // The AI's sort and drafts (C-022)
  { key: 'ai-sort-and-draft', label: 'prototype.state.aiSort', group: G },
  { key: 'ai-sort-and-draft-list', label: 'prototype.state.aiSortList', group: G },
  { key: 'ai-sort-and-draft-for-me', label: 'prototype.state.aiSortForMe', group: G },
  { key: 'ai-sort-and-draft-why', label: 'prototype.state.aiSortWhy', group: G },
  { key: 'ai-sort-and-draft-for-maya', label: 'prototype.state.aiSortFor', group: G },
  { key: 'ai-sort-and-draft-used', label: 'prototype.state.aiSortUsed', group: G },
  { key: 'ai-sort-and-draft-edit', label: 'prototype.state.aiSortEdit', group: G },
  { key: 'ai-sort-and-draft-sent', label: 'prototype.state.aiSortSent', group: G },
  { key: 'ai-sort-and-draft-remembered', label: 'prototype.state.aiSortRemembered', group: G },
  { key: 'ai-sort-and-draft-billing', label: 'prototype.state.aiSortBilling', group: G },
  { key: 'ai-sort-and-draft-unsure', label: 'prototype.state.aiSortUnsure', group: G },
  { key: 'ai-sort-and-draft-angry', label: 'prototype.state.aiSortAngry', group: G },
  { key: 'ai-sort-and-draft-for-sam', label: 'prototype.state.aiSortForSam', group: G },
  { key: 'ai-sort-and-draft-sam-replied', label: 'prototype.state.aiSortSamReplied', group: G },
  { key: 'ai-sort-and-draft-instructions', label: 'prototype.state.aiSortInstructions', group: G },
  { key: 'ai-sort-and-draft-kind', label: 'prototype.state.aiSortKind', group: G },
  { key: 'ai-sort-and-draft-follow-up', label: 'prototype.state.aiSortFollowUp', group: G },
  { key: 'ai-sort-and-draft-filed', label: 'prototype.state.aiSortFiled', group: G },
  { key: 'ai-sort-and-draft-filed-open', label: 'prototype.state.aiSortFiledOpen', group: G },
  { key: 'ai-sort-and-draft-spam', label: 'prototype.state.aiSortSpam', group: G },
  { key: 'ai-sort-and-draft-off', label: 'prototype.state.aiSortOff', group: G },
  { key: 'ai-sort-and-draft-loading', label: 'prototype.state.aiSortLoading', group: G },
  { key: 'ai-sort-and-draft-offline', label: 'prototype.state.aiSortOffline', group: G },
  { key: 'ai-sort-and-draft-error', label: 'prototype.state.aiSortError', group: G },
] as const;

export const isInboxState = (s: string): s is InboxState => Object.hasOwn(scripts, s);

/** A page for one state; `sent` is the workspace the day after the update went. */
export function seedInbox(state: InboxState, sent: Page): Page {
  const script = scripts[state];
  const { inbox, screen } = playInbox(script, signerOf(sent));
  // Sam writing as Maya: her yes is in force on Lines too (C-113), and what he sent is in her record.
  const grants = script.yes ? [...sent.sendAs.grants, yesToday] : sent.sendAs.grants;
  const sendAs = usesIn({ ...sent.sendAs, grants }, baseOf(script), inbox);
  return { ...sent, inbox, screen, net: script.net ?? sent.net, sendAs };
}

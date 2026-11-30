/**
 * The screen an inbox action lands on (C-020 to C-116), and where the new email goes back to when
 * it closes: the screen it was opened from. The page (`inbox-page.ts`) and the named states
 * (`inbox-scripts.ts`) both move through here, so they land in the same place.
 */
import type { Inbox, InboxAction } from './inbox-store.ts';
import type { Screen } from './store.ts';

/** The list a thread or the new email goes back to: search, or the view open. */
const listOf = (b: Inbox): Screen => (b.searching ? 'inbox-search' : 'inbox-view');

/** Where the new email lands: opened, closed (back where it came from), sent or undone. */
function writeScreen(a: InboxAction, before: Inbox, b: Inbox): Screen | undefined {
  if (b.writing && !before.writing) return 'inbox-new';
  if (!before.writing || b.writing) return undefined;
  // It closed: sent now opens the conversation it started; kept or scheduled goes back.
  if (a.type === 'inbox-write-send' || a.type === 'inbox-write-send-anyway') {
    if (b.open) return 'inbox-thread';
  }
  return before.writing.back ?? listOf(b);
}

/** The screen an action lands on, from the screen it was taken on. */
export function inboxScreen(a: InboxAction, b: Inbox, before?: Inbox): Screen | undefined {
  if (before && (before.writing || b.writing)) {
    const w = writeScreen(a, before, b);
    if (w) return w;
  }
  switch (a.type) {
    case 'inbox-view':
      return 'inbox-view';
    case 'inbox-back':
      return listOf(b);
    case 'inbox-views':
      return 'inbox';
    case 'inbox-open':
      return 'inbox-thread';
    case 'inbox-draft-open':
      return b.open ? 'inbox-thread' : undefined;
    case 'inbox-search':
      return 'inbox-search';
    case 'inbox-undo':
      return b.writing ? 'inbox-new' : undefined;
    case 'inbox-thread':
      if (a.act.kind !== 'done') return undefined;
      return b.open === null ? listOf(b) : undefined;
    case 'inbox-snooze':
    case 'inbox-bulk':
      // A thread done or snoozed closes; the list it came from stays.
      if (b.open !== null) return undefined;
      return listOf(b);
    default:
      return undefined;
  }
}

/** An action played on the inbox: the slice after it, and the screen it lands on. */
export function landInbox(
  a: InboxAction,
  before: Inbox,
  after: Inbox,
  screen: Screen,
): { inbox: Inbox; screen: Screen } {
  const next = inboxScreen(a, after, before) ?? screen;
  // The new email remembers the screen it opened over, to go back to it.
  const inbox =
    after.writing && !after.writing.back && screen !== 'inbox-new'
      ? { ...after, writing: { ...after.writing, back: screen } }
      : after;
  return { inbox, screen: next };
}

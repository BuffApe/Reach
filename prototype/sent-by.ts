/**
 * Sent by whom (C-144): Sent keeps everything her team and her product sent. She shows only her
 * team's or only her product's, and can make what she shows the way Sent opens each time.
 */
import type { Conversation } from './data/inbox.ts';
import { fromProduct, type ViewKey } from './inbox-model.ts';
import type { Inbox } from './inbox-store.ts';

export const SENT_BY = ['team', 'product'] as const;
export type SentKind = (typeof SENT_BY)[number];

export interface SentBy {
  /** Who sent what Sent shows now; `null` for everyone. */
  show: SentKind | null;
  /** What Sent opens on each time: everything, until she makes another her default. */
  opensOn: SentKind | null;
}

export const noSentBy: SentBy = { show: null, opensOn: null };

export type SentByAction =
  /** Show only what her team or her product sent, or `null` for all of it. */
  | { type: 'inbox-sent-by'; by: SentKind | null }
  /** Sent opens the way it shows now, each time; again, and it opens on all of it. */
  | { type: 'inbox-sent-default' };

export const isSentBy = (a: { type: string }): a is SentByAction =>
  a.type === 'inbox-sent-by' || a.type === 'inbox-sent-default';

export function reduceSentBy(b: Inbox, a: SentByAction): Inbox {
  if (a.type === 'inbox-sent-by') {
    return { ...b, sentBy: { ...b.sentBy, show: a.by }, kindMenu: false, selected: [] };
  }
  // The menu's check: checked, Sent opens on what it shows; unchecked, on everything.
  const { show, opensOn } = b.sentBy;
  return { ...b, sentBy: { ...b.sentBy, opensOn: opensOn === show ? null : show } };
}

/** A view opened, Sent on what she made its default. */
export const viewOf = (b: Inbox, view: ViewKey): Inbox => ({
  ...b,
  view,
  open: null,
  selected: [],
  searching: false,
  sentBy: { ...b.sentBy, show: b.sentBy.opensOn },
});

/** Is a conversation in Sent as she shows it: her product's, her team's, or either? */
export const shownBy = (by: SentKind | null, c: Conversation): boolean =>
  by === null || (by === 'product') === fromProduct(c);

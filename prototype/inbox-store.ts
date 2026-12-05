/**
 * The inbox slice of the prototype's store (C-020 to C-116): the conversations as the team left
 * them, the view and thread open, what is selected, who is looking, the reply or note being
 * written, the drafts and the new email open, how each mail is being read, the sheet open, the
 * search, and the last change with its Undo. Pure like the rest: what an action does to one
 * conversation is `inbox-acts.ts`, a new email `write-store.ts`, reading a mail `read-store.ts`.
 */
import { type AiAction, type InboxAi, noAi, reduceAi } from './ai-store.ts';
import { type Conversation, INBOX_NOW, type Mate } from './data/inbox.ts';
import { type Draft, morningDrafts, type Started } from './data/inbox-drafts.ts';
import { conversations } from './data/inbox-threads.ts';
import type { KindOrNew } from './data/kinds.ts';
import { act, type ConvAct } from './inbox-acts.ts';
import { many } from './inbox-many.ts';
import type { Viewer, ViewKey } from './inbox-model.ts';
import { noReading, type ReadAction, type Reading, reduceRead } from './read-store.ts';
import { canAnswer, sendOf } from './reply-send.ts';
import { type CopyField, isReply, type ReplyAction, reduceReply } from './reply-store.ts';
import * as by from './sent-by.ts';
import { type MayAs, never } from './write-model.ts';
import { reduceWrite, replyDraft, type WriteAction, type Writing } from './write-store.ts';

export { inboxScreen } from './inbox-lands.ts';

/** What a toast says happened; Undo takes the change back where there is one. */
export type InboxToast =
  | { kind: 'snoozed'; until: string; count: number }
  | { kind: 'done' | 'handed'; count: number; to?: Mate }
  | { kind: 'held' | 'took' | 'reminder' | 'kept' }
  | { kind: 'noted'; mentioned?: Mate }
  | { kind: 'denied'; holder: Mate }
  /** A new email or a forward went; `fresh` when its address just became a person. */
  | { kind: 'sent'; to: string; fresh?: boolean }
  | { kind: 'scheduled'; until: string }
  | { kind: 'not-spam'; name: string; count: number }
  | { kind: 'saved' | 'trusted'; name: string };

/** What Undo puts back: the conversations, the words and the drafts, and the composer if it closed. */
export type Snapshot = Pick<Inbox, 'convs' | 'draft' | 'drafts'> &
  Partial<Pick<Inbox, 'writing' | 'open' | 'read' | 'added'>>;

export interface Inbox {
  convs: readonly Conversation[];
  view: ViewKey;
  /** The thread open, on its own (a phone) or beside the list. */
  open: string | null;
  /** Rows chosen for a bulk action. */
  selected: readonly string[];
  as: Viewer;
  mode: 'reply' | 'note';
  draft: string;
  /** Reply all: the reply goes to everyone on the last mail (C-111). */
  replyAll: boolean;
  /** The reply's "Remind me if no reply": when it comes back (C-116). */
  remind: string | null;
  /** Every draft, saved as she types: new emails, forwards and replies (C-111). */
  drafts: readonly Draft[];
  /** The new email or forward open: `/inbox/new`. */
  writing: Writing | null;
  /** Addresses she wrote to that became people of their own, kind New (C-111, C-115). */
  added: readonly string[];
  /** How each mail is read: pictures shown, history open, a file open, senders let in (C-112). */
  read: Reading;
  /** She is asked before a second reply: a teammate replied a moment ago. */
  asking: boolean;
  /** Her reply just went: the composer says so, with Undo. */
  sent: boolean;
  /** She tried to pick up a conversation someone else got first. */
  raced: boolean;
  /** A teammate tried to take what someone else holds (Q9). */
  denied: boolean;
  sheet: ThreadSheet;
  /** The reply's Cc or Bcc line she types in, and what she typed there (C-111). */
  copying: { field: CopyField; typed: string };
  /** A long thread shows every email, not only the latest. */
  earlier: boolean;
  /** Search holds the list pane: a thread opened from it goes back to it. */
  searching: boolean;
  query: string;
  /** What she searched for; empty until she does. */
  searched: string;
  /** Only the people of one kind, and the menu to pick it open (C-115). */
  kind: KindOrNew | null;
  kindMenu: boolean;
  /** Sent by her team or her product, and what Sent opens on (C-144). */
  sentBy: by.SentBy;
  toast: InboxToast | null;
  /** What the last change took away, for Undo. */
  undo: Snapshot | null;
  now: string;
  /** What the AI sorted, drafted and suggested, and what she did with each (C-022). */
  ai: InboxAi;
}

/** What opens over a thread: its menu, snooze, the reminder, Cc and Bcc, a file, Send later. */
export type ThreadSheet = 'menu' | 'snooze' | 'remind' | 'copies' | 'attach' | 'later' | null;

/** Nothing has come in yet: every view is empty. */
export const noInbox: Inbox = {
  convs: [],
  view: 'for-me',
  open: null,
  selected: [],
  as: 'maya',
  mode: 'reply',
  draft: '',
  replyAll: false,
  remind: null,
  drafts: [],
  writing: null,
  added: [],
  read: noReading,
  asking: false,
  sent: false,
  raced: false,
  denied: false,
  sheet: null,
  copying: { field: 'cc', typed: '' },
  earlier: false,
  searching: false,
  query: '',
  searched: '',
  kind: null,
  kindMenu: false,
  sentBy: by.noSentBy,
  toast: null,
  undo: null,
  now: INBOX_NOW,
  ai: noAi,
};

/** The morning after the update went: every conversation on her four addresses, and her drafts. */
export const morning: Inbox = { ...noInbox, convs: conversations, drafts: morningDrafts };

export type InboxAction =
  | { type: 'inbox-view'; view: ViewKey }
  | { type: 'inbox-views' }
  | { type: 'inbox-open'; id: string }
  | { type: 'inbox-back' }
  | { type: 'inbox-select'; ids: string[] }
  | { type: 'inbox-bulk'; action: 'done' | 'hand' | 'snooze'; ids: string[] }
  | { type: 'inbox-sheet'; sheet: Inbox['sheet'] }
  | { type: 'inbox-snooze'; until: string }
  | { type: 'inbox-undo' }
  | { type: 'inbox-toast-gone' }
  | { type: 'inbox-mode'; mode: Inbox['mode'] }
  | { type: 'inbox-draft'; text: string; on?: Started }
  | { type: 'inbox-mention'; who: Mate }
  | { type: 'inbox-send' }
  | { type: 'inbox-send-anyway' }
  | { type: 'inbox-ask-cancel' }
  | { type: 'inbox-reply-all' }
  | { type: 'inbox-remind'; at: string | null }
  | { type: 'inbox-search' }
  | { type: 'inbox-query'; text: string }
  | { type: 'inbox-find' }
  | { type: 'inbox-earlier' }
  | { type: 'inbox-as'; as: Viewer }
  | { type: 'inbox-kind'; kind: KindOrNew | null }
  | { type: 'inbox-kind-menu'; open: boolean }
  /** Time passes: a journey's step days later, so a reminder can come due (C-116). */
  | { type: 'inbox-clock'; now: string }
  | { type: 'inbox-thread'; id: string; act: ConvAct }
  | AiAction
  | by.SentByAction
  | WriteAction
  | ReplyAction
  | ReadAction;

/** What Undo would put back now. */
export const snap = (b: Inbox): Snapshot => ({ convs: b.convs, draft: b.draft, drafts: b.drafts });

/** A fresh composer and no sheet: what opening or leaving a thread leaves behind. Drafts stay. */
export const fresh = (b: Inbox): Inbox => ({
  ...b,
  mode: b.as === 'watcher' ? 'note' : 'reply',
  draft: '',
  replyAll: false,
  remind: null,
  writing: null,
  read: { ...b.read, file: null },
  asking: false,
  sent: false,
  raced: false,
  denied: false,
  sheet: null,
  copying: { field: 'cc', typed: '' },
  earlier: false,
});

/** Who a reply signs as, by the address it goes from: the line's or the person's signature. */
export type Signer = (address: Conversation['to'], me: Mate) => string;

/**
 * A thread opened: read, with the reply she had started on it, if any. One she may only note (a
 * teammate's own address, with no yes in force) opens on Note.
 */
function opened(b: Inbox, id: string, mayAs: MayAs): Inbox {
  const mine = b.drafts.find((d) => d.conv === id && d.by === b.as);
  const start = fresh(b);
  return {
    ...start,
    mode: canAnswer(b, id, mayAs) ? start.mode : 'note',
    open: id,
    selected: [],
    draft: mine?.body ?? '',
    convs: b.convs.map((c) => (c.id === id ? { ...c, unread: false } : c)),
  };
}

/**
 * The slice's reducer. `mayAs` is the owners' yes in force (C-113): a reply or a new email goes from
 * a teammate's own address only under it.
 */
export function reduceInbox(b: Inbox, a: InboxAction, sign: Signer, mayAs: MayAs = never): Inbox {
  if (a.type.startsWith('inbox-write-') || a.type === 'inbox-new' || a.type === 'inbox-forward')
    return reduceWrite(b, a as WriteAction, sign, mayAs);
  if (isReply(a)) return reduceReply(b, a);
  if (a.type.startsWith('inbox-ai-')) return reduceAi(b, a as AiAction);
  if (by.isSentBy(a)) return by.reduceSentBy(b, a);
  if (a.type === 'inbox-draft-open') {
    const d = b.drafts.find((x) => x.id === a.id);
    return d?.conv ? opened(b, d.conv, mayAs) : reduceWrite(b, a, sign, mayAs);
  }
  switch (a.type) {
    case 'inbox-view':
      return by.viewOf(fresh(b), a.view);
    case 'inbox-views':
      return { ...fresh(b), open: null, selected: [], searching: false };
    case 'inbox-back':
      return { ...fresh(b), open: null, selected: [] };
    case 'inbox-open':
      return opened(b, a.id, mayAs);
    case 'inbox-select':
      return { ...b, selected: a.ids };
    case 'inbox-bulk':
      if (a.action === 'snooze') return { ...b, selected: a.ids, sheet: 'snooze' };
      return many(b, a.ids, a.action === 'done' ? { kind: 'done' } : { kind: 'hand' });
    case 'inbox-sheet':
      return { ...b, sheet: a.sheet };
    case 'inbox-snooze': {
      const ids = b.selected.length > 0 ? b.selected : b.open ? [b.open] : [];
      return many(b, ids, { kind: 'snooze', until: a.until });
    }
    case 'inbox-undo':
      return b.undo ? { ...b, ...b.undo, undo: null, toast: null, sent: false } : b;
    case 'inbox-toast-gone':
      return { ...b, toast: null, undo: null };
    case 'inbox-mode':
      return {
        ...b,
        mode: canAnswer(b, b.open, mayAs) ? a.mode : 'note',
        sent: false,
        asking: false,
      };
    case 'inbox-draft':
      return { ...b, draft: a.text, sent: false, drafts: replyDraft(b, a.text, a.on ?? 'phone') };
    case 'inbox-mention':
      return { ...b, mode: 'note', draft: withMention(b.draft, a.who) };
    case 'inbox-send':
    case 'inbox-send-anyway':
      return sendOf(b, a.type === 'inbox-send-anyway', sign, mayAs);
    case 'inbox-ask-cancel':
      return { ...b, asking: false };
    case 'inbox-reply-all':
      return { ...b, replyAll: !b.replyAll, mode: 'reply', sent: false };
    case 'inbox-remind':
      return { ...b, remind: a.at, sheet: null };
    case 'inbox-search':
      return { ...fresh(b), open: null, selected: [], searching: true };
    case 'inbox-query':
      return { ...b, query: a.text };
    case 'inbox-find':
      return { ...b, searched: b.query.trim() };
    case 'inbox-earlier':
      return { ...b, earlier: true };
    case 'inbox-kind':
      return { ...b, kind: a.kind, kindMenu: false, selected: [] };
    case 'inbox-kind-menu':
      return { ...b, kindMenu: a.open };
    case 'inbox-as':
      return fresh({ ...b, as: a.as });
    case 'inbox-clock':
      return { ...b, now: a.now, toast: null, undo: null };
    case 'inbox-thread':
      // Done and handed over say so with Undo, as they do for a selection.
      if (a.act.kind === 'done' || a.act.kind === 'hand') return many(b, [a.id], a.act);
      return act(b, a.id, a.act);
    default:
      return reduceRead(b, a as ReadAction);
  }
}

/** "@" typed at the end of a note becomes the teammate's name, ready for the words after it. */
function withMention(draft: string, who: Mate): string {
  const name = who === 'maya' ? 'Maya' : 'Sam';
  const base = draft.replace(/@[\p{L}]*$/u, '');
  return `${base}@${name} `;
}

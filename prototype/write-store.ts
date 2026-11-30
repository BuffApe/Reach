/**
 * The new email and its drafts (C-111, C-116), `/inbox/new`: who it goes to, from which address,
 * the subject, the words and the files, a later time or a reminder, all saved to its draft as she
 * types; closing keeps the draft. Sending is `write-send.ts`. Pure like the rest of the slice.
 */
import type { AddressId, Conversation, Mate } from './data/inbox.ts';
import type { Draft, Started } from './data/inbox-drafts.ts';
import { herFiles, startsUploading } from './data/inbox-mail.ts';
import { lastMessage, meOf } from './inbox-model.ts';
import type { Inbox, Signer } from './inbox-store.ts';
import type { Screen } from './store.ts';
import { type MayAs, never, resolve } from './write-model.ts';
import { sendDraft } from './write-send.ts';

/** The recipient line she is typing in. */
export type Field = 'to' | 'cc' | 'bcc';
export type WriteSheet = 'from' | 'later' | 'remind' | 'attach' | null;

/** The open composer: which draft it writes, and what is only on screen. */
export interface Writing {
  draft: string;
  field: Field;
  /** What she has typed in that line, before it is a person or an address. */
  typed: string;
  /** Cc and Bcc are open. */
  copies: boolean;
  sheet: WriteSheet;
  /** Someone on it asked us to stop emailing them: she decides before it goes. */
  asking: boolean;
  /** The provider said no: nothing went, and nothing was charged. */
  failed: boolean;
  /** The screen it opened over, to go back to. */
  back?: Screen;
}

export type WriteAction =
  | { type: 'inbox-new'; on?: Started }
  | { type: 'inbox-forward'; id: string; on?: Started }
  | { type: 'inbox-draft-open'; id: string }
  | { type: 'inbox-write-close' }
  | { type: 'inbox-write-field'; field: Field }
  | { type: 'inbox-write-type'; text: string }
  | { type: 'inbox-write-add'; who: string }
  | { type: 'inbox-write-remove'; field: Field; who: string }
  | { type: 'inbox-write-copies' }
  | { type: 'inbox-write-from'; from: AddressId }
  | { type: 'inbox-write-subject'; text: string }
  | { type: 'inbox-write-body'; text: string }
  | { type: 'inbox-write-attach'; file: string }
  /** The upload ends: a state's step, as the network would. */
  | { type: 'inbox-write-uploaded' }
  | { type: 'inbox-write-unattach'; file: string }
  | { type: 'inbox-write-sheet'; sheet: WriteSheet }
  | { type: 'inbox-write-later'; at: string | null }
  | { type: 'inbox-write-remind'; at: string | null }
  | { type: 'inbox-write-send' }
  | { type: 'inbox-write-send-anyway' }
  | { type: 'inbox-write-ask-cancel' }
  /** The provider said no: a state's step. */
  | { type: 'inbox-write-failed' };

/** A draft id not taken yet, the same every time the same steps are played. */
function nextId(b: Inbox): string {
  const taken = new Set(b.drafts.map((d) => d.id));
  let n = b.drafts.length + 1;
  while (taken.has(`draft-${n}`)) n++;
  return `draft-${n}`;
}

const blank = (b: Inbox, me: Mate, started: Started): Draft => ({
  id: nextId(b),
  by: me,
  from: me,
  to: [],
  cc: [],
  bcc: [],
  subject: '',
  body: '',
  files: [],
  remindAt: null,
  sendAt: null,
  started,
  at: b.now,
});

const writing = (draft: string): Writing => ({
  draft,
  field: 'to',
  typed: '',
  copies: false,
  sheet: null,
  asking: false,
  failed: false,
});

/** A draft opened in the composer, over or beside whatever was open. */
const start = (b: Inbox, d: Draft): Inbox => ({
  ...b,
  drafts: b.drafts.some((x) => x.id === d.id) ? b.drafts : [...b.drafts, d],
  writing: { ...writing(d.id), copies: d.cc.length + d.bcc.length > 0 },
  sheet: null,
  selected: [],
  toast: null,
  undo: null,
});

/** Forward a conversation's latest email: from the address it came to, its files kept. */
function forward(b: Inbox, id: string, me: Mate, started: Started): Inbox {
  const c = b.convs.find((x) => x.id === id);
  if (!c) return b;
  const files = lastMessage(c)?.files ?? [];
  const from = c.to === 'maya' || c.to === 'sam' ? me : c.to;
  const subject = `Fwd: ${c.subject.replace(/^(Re|Fwd):\s*/u, '')}`;
  return start(b, { ...blank(b, me, started), forward: id, from, subject, files });
}

/** The draft open, changed, and dated now: saved as she types. */
function change(b: Inbox, f: (d: Draft) => Draft): Inbox {
  const w = b.writing;
  if (!w) return b;
  return {
    ...b,
    writing: { ...w, failed: false, asking: false },
    drafts: b.drafts.map((d) => (d.id === w.draft ? { ...f(d), at: b.now } : d)),
  };
}

const without = (list: readonly string[], who: string) => list.filter((x) => x !== who);

/** What she changes on the draft itself. */
function edit(b: Inbox, a: WriteAction): Inbox {
  const w = b.writing;
  if (!w) return b;
  switch (a.type) {
    case 'inbox-write-add': {
      const who = resolve(a.who);
      const on = change(b, (d) =>
        d[w.field].includes(who) ? d : { ...d, [w.field]: [...d[w.field], who] },
      );
      return { ...on, writing: on.writing && { ...on.writing, typed: '' } };
    }
    case 'inbox-write-remove':
      return change(b, (d) => ({ ...d, [a.field]: without(d[a.field], a.who) }));
    case 'inbox-write-from':
      return { ...change(b, (d) => ({ ...d, from: a.from })), writing: { ...w, sheet: null } };
    case 'inbox-write-subject':
      return change(b, (d) => ({ ...d, subject: a.text }));
    case 'inbox-write-body':
      return change(b, (d) => ({ ...d, body: a.text }));
    case 'inbox-write-attach': {
      const f = herFiles.find((x) => x.id === a.file);
      if (!f) return b;
      const on = change(b, (d) =>
        d.files.some((x) => x.id === f.id)
          ? d
          : { ...d, files: [...d.files, { ...f, uploading: startsUploading(f) || undefined }] },
      );
      return { ...on, writing: on.writing && { ...on.writing, sheet: null } };
    }
    case 'inbox-write-uploaded':
      return change(b, (d) => ({ ...d, files: d.files.map(({ uploading: _, ...f }) => f) }));
    case 'inbox-write-unattach':
      return change(b, (d) => ({ ...d, files: d.files.filter((f) => f.id !== a.file) }));
    case 'inbox-write-later':
      return { ...change(b, (d) => ({ ...d, sendAt: a.at })), writing: { ...w, sheet: null } };
    case 'inbox-write-remind':
      return { ...change(b, (d) => ({ ...d, remindAt: a.at })), writing: { ...w, sheet: null } };
    default:
      return b;
  }
}

/** What is only on screen: the line she types in, what she typed, Cc and Bcc, a sheet. */
function screenOf(b: Inbox, w: Writing, a: WriteAction): Inbox {
  switch (a.type) {
    case 'inbox-write-field':
      return { ...b, writing: { ...w, field: a.field, copies: w.copies || a.field !== 'to' } };
    case 'inbox-write-type':
      return { ...b, writing: { ...w, typed: a.text } };
    case 'inbox-write-copies':
      return { ...b, writing: { ...w, copies: true } };
    case 'inbox-write-sheet':
      return { ...b, writing: { ...w, sheet: a.sheet } };
    case 'inbox-write-ask-cancel':
      return { ...b, writing: { ...w, asking: false } };
    case 'inbox-write-failed':
      return { ...b, writing: { ...w, failed: true, asking: false } };
    default:
      return edit(b, a);
  }
}

/** Closing keeps the draft, and says so; one with nothing in it is let go. */
function close(b: Inbox): Inbox {
  const d = b.drafts.find((x) => x.id === b.writing?.draft);
  if (!d) return { ...b, writing: null };
  const empty =
    d.to.length + d.cc.length + d.bcc.length === 0 &&
    !d.subject.trim() &&
    !d.body.trim() &&
    d.files.length === 0;
  if (empty) return { ...b, writing: null, drafts: b.drafts.filter((x) => x !== d) };
  return { ...b, writing: null, toast: { kind: 'kept' }, undo: null };
}

export function reduceWrite(b: Inbox, a: WriteAction, sign: Signer, mayAs: MayAs = never): Inbox {
  const me = meOf(b.as);
  // A watcher reads and writes notes; she writes no email.
  if (me === null) return b;
  switch (a.type) {
    case 'inbox-new':
      return start(b, blank(b, me, a.on ?? 'phone'));
    case 'inbox-forward':
      return forward(b, a.id, me, a.on ?? 'phone');
    case 'inbox-draft-open': {
      const d = b.drafts.find((x) => x.id === a.id && x.by === me);
      return d ? start({ ...b, open: null }, d) : b;
    }
    case 'inbox-write-close':
      return close(b);
    case 'inbox-write-send':
    case 'inbox-write-send-anyway':
      return sendDraft(b, a.type === 'inbox-write-send-anyway', sign, mayAs);
    default:
      return b.writing ? screenOf(b, b.writing, a) : b;
  }
}

/** A new draft of her reply to a conversation: from the address it came to, to the person. */
export function newReply(
  b: Inbox,
  c: Conversation,
  me: Mate,
  started: Started,
  body: string,
): Draft {
  const subject = `Re: ${c.subject.replace(/^Re:\s*/u, '')}`;
  return { ...blank(b, me, started), conv: c.id, from: c.to, to: [c.with], subject, body };
}

/** A reply's draft carries more than its words: whom she copied, files, a time. */
const carries = (d: Draft) => d.cc.length + d.bcc.length + d.files.length > 0 || d.sendAt !== null;

/** The reply she types on a thread, saved as a draft of that conversation as she types. */
export function replyDraft(b: Inbox, text: string, started: Started): readonly Draft[] {
  const me = meOf(b.as);
  const c = b.convs.find((x) => x.id === b.open);
  if (me === null || !c || b.mode !== 'reply') return b.drafts;
  const mine = b.drafts.find((d) => d.conv === c.id && d.by === me);
  if (text.trim() === '' && !(mine && carries(mine)))
    return mine ? b.drafts.filter((d) => d !== mine) : b.drafts;
  if (mine) return b.drafts.map((d) => (d === mine ? { ...d, body: text, at: b.now } : d));
  return [...b.drafts, newReply(b, c, me, started, text)];
}

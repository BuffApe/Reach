/**
 * Reading mail (C-112): the pictures she chose to show, the senders whose pictures always show, the
 * mails shown whole, the history she opened, the file open in the viewer, and the senders she let
 * out of Spam. Pure like the rest of the inbox slice; reading sends nothing to anyone.
 */
import type { Conversation } from './data/inbox.ts';
import { byName } from './data/roster.ts';
// Types only from the slice: `inbox-store.ts` builds its empty state from `noReading` here.
import type { Inbox } from './inbox-store.ts';

export interface Reading {
  /** Mails whose pictures she showed, by message. */
  images: readonly string[];
  /** Senders whose pictures always show, by address. */
  trusted: readonly string[];
  /** Mails too big to show whole that she opened all of. */
  whole: readonly string[];
  /** Replies whose earlier history she opened. */
  quoted: readonly string[];
  /** The file open in the app's viewer. */
  file: { message: string; file: string } | null;
  /** Senders she marked not spam: their later mail comes in too. */
  notSpam: readonly string[];
}

export const noReading: Reading = {
  images: [],
  trusted: [],
  whole: [],
  quoted: [],
  file: null,
  notSpam: [],
};

export type ReadAction =
  | { type: 'inbox-images'; message: string }
  | { type: 'inbox-trust'; address: string }
  | { type: 'inbox-whole'; message: string }
  | { type: 'inbox-quoted'; message: string }
  | { type: 'inbox-file'; message: string; file: string }
  | { type: 'inbox-file-close' }
  | { type: 'inbox-not-spam'; ids: readonly string[] };

/** Who a conversation's mail comes from: its own address, their address in People, or who it is with. */
export const senderOf = (c: Conversation): string => c.address ?? byName(c.with)?.email ?? c.with;

const add = (list: readonly string[], id: string) => (list.includes(id) ? list : [...list, id]);
const flip = (list: readonly string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

/** A file of a message, wherever it is. */
function fileOf(b: Inbox, message: string, file: string) {
  for (const c of b.convs) {
    const m = c.messages.find((x) => x.id === message);
    const f = m?.files?.find((x) => x.id === file);
    if (f) return f;
  }
  return undefined;
}

export function reduceRead(b: Inbox, a: ReadAction): Inbox {
  const r = b.read;
  switch (a.type) {
    case 'inbox-images':
      return { ...b, read: { ...r, images: add(r.images, a.message) } };
    case 'inbox-trust': {
      const who = b.convs.find((c) => senderOf(c) === a.address);
      return {
        ...b,
        read: { ...r, trusted: add(r.trusted, a.address) },
        toast: { kind: 'trusted', name: who?.with ?? a.address },
        undo: null,
      };
    }
    case 'inbox-whole':
      return { ...b, read: { ...r, whole: add(r.whole, a.message) } };
    case 'inbox-quoted':
      return { ...b, read: { ...r, quoted: flip(r.quoted, a.message) } };
    case 'inbox-file': {
      const f = fileOf(b, a.message, a.file);
      if (!f) return b;
      // Images and PDFs open in the app's viewer; any other file is saved where she keeps files.
      if (f.kind === 'image' || f.kind === 'pdf') return { ...b, read: { ...r, file: a } };
      return { ...b, toast: { kind: 'saved', name: f.name }, undo: null };
    }
    case 'inbox-file-close':
      return { ...b, read: { ...r, file: null } };
    case 'inbox-not-spam':
      return notSpam(b, a.ids);
  }
}

/** Not spam: back where its mail lands, and that address's later mail comes in too, with Undo. */
function notSpam(b: Inbox, ids: readonly string[]): Inbox {
  const moved = b.convs.filter((c) => ids.includes(c.id) && c.state === 'spam');
  if (moved.length === 0) return b;
  const first = moved[0] as Conversation;
  return {
    ...b,
    convs: b.convs.map((c) => (moved.includes(c) ? { ...c, state: 'open' } : c)),
    read: { ...b.read, notSpam: moved.reduce((l, c) => add(l, senderOf(c)), b.read.notSpam) },
    selected: [],
    toast: { kind: 'not-spam', name: first.with, count: moved.length },
    undo: { convs: b.convs, draft: b.draft, drafts: b.drafts, read: b.read },
  };
}

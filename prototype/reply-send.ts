/**
 * Sending what she wrote on a thread (C-020, C-111, C-113, C-114, C-116): a note, which only the
 * team sees; or a reply, from the address the mail came to when she may send from it, signed, with
 * its Cc and its files, asked about first when a teammate replied a moment ago, and kept in Drafts
 * until its time when she picked Send later. A reply from a teammate's own address goes as them,
 * under their yes, with their signature: "Sent by Sam as Maya".
 */
import { type Conversation, type InboxMessage, type Mate, mates } from './data/inbox.ts';
import type { Draft } from './data/inbox-drafts.ts';
import { lastMessage, mentions, meOf, recentMateReply } from './inbox-model.ts';
import { type Inbox, type Signer, type Snapshot, snap } from './inbox-store.ts';
import { asOf, type MayAs, ownerOf, replyFrom, tooBig } from './write-model.ts';

/** The teammate a note mentions, other than the one writing it: his phone buzzes (C-024). */
function mentionedIn(body: string, by: Mate | null): Mate | undefined {
  return (Object.keys(mates) as Mate[]).find((m) => m !== by && mentions(body, m));
}

/** One conversation changed; the rest as they were. */
const change = (b: Inbox, id: string, f: (c: Conversation) => Conversation): Inbox => ({
  ...b,
  convs: b.convs.map((c) => (c.id === id ? f(c) : c)),
});

/** A note on the conversation: only the team sees it. */
function noted(b: Inbox, c: Conversation, words: string, me: Mate | null, undo: Snapshot): Inbox {
  const note = {
    id: `${c.id}-n${c.notes.length + 1}`,
    by: me ?? ('ali' as const),
    body: words,
    at: b.now,
  };
  return {
    ...change(b, c.id, (x) => ({ ...x, notes: [...x.notes, note] })),
    draft: '',
    toast: { kind: 'noted', mentioned: mentionedIn(words, me) },
    undo,
  };
}

/** Her reply's draft on this conversation: its Cc, its files and its time. */
export const replyOf = (b: Inbox, conv: string, me: Mate): Draft | undefined =>
  b.drafts.find((d) => d.conv === conv && d.by === me);

/** A file still going up, or over the limit, holds the reply. */
export const replyHeld = (d: Draft | undefined): boolean =>
  Boolean(d?.files.some((f) => f.uploading || tooBig(f)));

/** May she answer this conversation, rather than only note it? */
export function canAnswer(b: Inbox, id: string | null, mayAs: MayAs): boolean {
  const me = meOf(b.as);
  const c = b.convs.find((x) => x.id === id);
  return me !== null && c !== undefined && replyFrom(c.to, me, mayAs) !== null;
}

/** The email her reply is: from the address, as its owner when it is theirs, with Cc and files. */
function messageOf(b: Inbox, c: Conversation, me: Mate, d: Draft | undefined, sign: Signer) {
  const from = c.to;
  const as = asOf(from, me);
  const signature = sign(from, as ?? me);
  const words = b.draft.trim();
  // Reply all: everyone else on their last mail gets it too (C-111); then whom she added.
  const all = b.replyAll ? (lastMessage(c)?.cc ?? []) : [];
  const cc = [...new Set([...all, ...(d?.cc ?? [])])];
  const message: InboxMessage = {
    id: `${c.id}-m${c.messages.length + 1}`,
    from: me,
    as,
    body: signature ? `${words}\n\n${signature}` : words,
    at: b.now,
    // Bcc is never kept on the mail the others see.
    cc: cc.length ? cc : undefined,
    files: d?.files.length ? d.files.map(({ uploading: _, ...f }) => f) : undefined,
  };
  return message;
}

/** Send what she wrote: a note to the team, or a reply to the person. */
export function sendOf(b: Inbox, anyway: boolean, sign: Signer, mayAs: MayAs): Inbox {
  const c = b.convs.find((x) => x.id === b.open);
  const words = b.draft.trim();
  const me = meOf(b.as);
  if (!c || words === '') return b;
  const undo = snap(b);
  if (b.mode === 'note' || me === null) return noted(b, c, words, me, undo);
  // Only from an address she may send from: a teammate's own needs his yes in force (C-113).
  if (replyFrom(c.to, me, mayAs) === null) return b;
  const d = replyOf(b, c.id, me);
  if (replyHeld(d)) return b;
  // A teammate replied a moment ago: ask before a second reply (C-114).
  if (!anyway && recentMateReply(c, me, b.now)) return { ...b, asking: true };
  const left = { draft: '', replyAll: false, remind: null, asking: false, undo };
  // Send later: it waits in Drafts until its time.
  if (d?.sendAt) return { ...b, ...left, toast: { kind: 'scheduled', until: d.sendAt } };
  const message = messageOf(b, c, me, d, sign);
  return {
    ...change(b, c.id, (x) => ({
      ...x,
      messages: [...x.messages, message],
      // Answering picks it up, if nobody had; mail to someone's own address stays theirs.
      holder: x.holder ?? ownerOf(x.to) ?? me,
      replying: x.replying === me ? undefined : x.replying,
      // Her reminder (C-116); one that came back is done once she follows up.
      remindAt: b.remind ?? (x.remindAt && x.remindAt > b.now ? x.remindAt : undefined),
    })),
    ...left,
    drafts: b.drafts.filter((x) => x !== d),
    sent: true,
    toast: null,
  };
}

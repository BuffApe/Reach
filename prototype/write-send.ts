/**
 * Sending the new email or a forward (C-111, C-113, C-116): asked first when someone on it asked
 * us to stop, kept in Drafts until its time when she picked Send later, else a new conversation
 * from the address she chose, signed, with Undo for a few seconds. A forward keeps its files and
 * links back to the first conversation; an address no one in People had becomes a person, kind New.
 */
import type { Conversation, InboxMessage, Mate } from './data/inbox.ts';
import type { Draft } from './data/inbox-drafts.ts';
import { lastMessage, meOf } from './inbox-model.ts';
import { type Inbox, type Signer, snap } from './inbox-store.ts';
import {
  asOf,
  fromChoices,
  isAddress,
  isNew,
  type MayAs,
  ownerOf,
  ready,
  stopsIn,
} from './write-model.ts';

/** The first email of the conversation a draft starts. */
function messageOf(b: Inbox, d: Draft, id: string, me: Mate, sign: Signer): InboxMessage {
  const as = asOf(d.from, me);
  const signature = sign(d.from, as ?? me);
  const words = d.body.trim();
  const others = [...d.to.slice(1), ...d.cc];
  const fwd = d.forward ? b.convs.find((c) => c.id === d.forward) : undefined;
  const sentOn = fwd ? lastMessage(fwd) : undefined;
  return {
    id: `${id}-m1`,
    from: me,
    as,
    body: signature ? `${words}\n\n${signature}` : words,
    at: b.now,
    // Bcc is never kept on the mail the others see.
    cc: others.length > 0 ? others : undefined,
    files: d.files.length > 0 ? d.files.map(({ uploading: _, ...f }) => f) : undefined,
    quoted: sentOn?.body,
    forwarded: sentOn ? true : undefined,
  };
}

/** The conversation a sent draft starts: hers to follow, with its reminder if she set one. */
function conversationOf(b: Inbox, d: Draft, me: Mate, sign: Signer): Conversation {
  const id = `conversation-new-${b.convs.length + 1}`;
  const first = d.to[0] ?? '';
  return {
    id,
    with: first,
    address: isAddress(first) ? first : undefined,
    to: d.from,
    subject: d.subject.trim(),
    messages: [messageOf(b, d, id, me, sign)],
    notes: [],
    events: [],
    // Replies to someone's own address are theirs, even when a teammate wrote as them.
    holder: ownerOf(d.from) ?? me,
    unread: false,
    state: 'open',
    remindAt: d.remindAt ?? undefined,
    forwardedFrom: d.forward,
  };
}

export function sendDraft(b: Inbox, anyway: boolean, sign: Signer, mayAs: MayAs): Inbox {
  const w = b.writing;
  const d = b.drafts.find((x) => x.id === w?.draft);
  const me = meOf(b.as);
  if (!w || !d || me === null || !ready(d)) return b;
  // Only from an address she may send from: a teammate's own needs his yes in force (C-113).
  if (!fromChoices(me, mayAs).includes(d.from)) return b;
  // Someone on it asked us to stop: she is told, and she decides.
  if (!anyway && stopsIn(d).length > 0) return { ...b, writing: { ...w, asking: true } };
  const undo = { ...snap(b), writing: w, open: b.open, added: b.added };
  // Send later: it waits in Drafts until its time.
  if (d.sendAt) return { ...b, writing: null, toast: { kind: 'scheduled', until: d.sendAt }, undo };
  const conv = conversationOf(b, d, me, sign);
  const first = conv.with;
  const fresh = isNew(first) && !b.added.includes(first);
  return {
    ...b,
    convs: [conv, ...b.convs],
    drafts: b.drafts.filter((x) => x.id !== d.id),
    writing: null,
    open: conv.id,
    added: fresh ? [...b.added, first] : b.added,
    toast: { kind: 'sent', to: first, fresh },
    undo,
  };
}

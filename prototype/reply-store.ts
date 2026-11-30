/**
 * What a reply carries beyond its words (C-111, J10 step 3): Cc and Bcc, the files she adds and
 * a later time, kept on her draft of that conversation as she changes them, as the new email keeps
 * them on its own. Sending is `reply-send.ts`. Pure like the rest of the slice.
 */
import { type Mate, mates } from './data/inbox.ts';
import type { Draft, Started } from './data/inbox-drafts.ts';
import { herFiles, startsUploading } from './data/inbox-mail.ts';
import { meOf } from './inbox-model.ts';
import type { Inbox } from './inbox-store.ts';
import { replyOf } from './reply-send.ts';
import { resolve } from './write-model.ts';
import { newReply } from './write-store.ts';

/** The copy line she is typing in. */
export type CopyField = 'cc' | 'bcc';

export type ReplyAction =
  | { type: 'inbox-cc-field'; field: CopyField }
  | { type: 'inbox-cc-type'; text: string }
  | { type: 'inbox-cc-add'; who: string }
  | { type: 'inbox-cc-remove'; field: CopyField; who: string }
  | { type: 'inbox-reply-attach'; file: string }
  /** The upload ends: a state's step, as the network would. */
  | { type: 'inbox-reply-uploaded' }
  | { type: 'inbox-reply-unattach'; file: string }
  | { type: 'inbox-reply-later'; at: string | null };

const REPLY_TYPES: ReadonlySet<string> = new Set([
  'inbox-reply-attach',
  'inbox-reply-uploaded',
  'inbox-reply-unattach',
  'inbox-reply-later',
]);

export const isReply = (a: { type: string }): a is ReplyAction =>
  a.type.startsWith('inbox-cc-') || REPLY_TYPES.has(a.type);

/** A teammate is copied by name; anyone else as People has them, or the address as typed. */
const whoOf = (who: string): string =>
  Object.values(mates).find((m) => m.name.toLowerCase() === who.trim().toLowerCase())?.name ??
  resolve(who);

/** Her draft of the open conversation, changed and dated now; made when she had none yet. */
function onDraft(b: Inbox, me: Mate, f: (d: Draft) => Draft, on: Started = 'phone'): Inbox {
  const c = b.convs.find((x) => x.id === b.open);
  if (!c) return b;
  const mine = replyOf(b, c.id, me);
  const d = mine ?? newReply(b, c, me, on, b.draft);
  const next = { ...f(d), at: b.now };
  return {
    ...b,
    sent: false,
    drafts: mine ? b.drafts.map((x) => (x === mine ? next : x)) : [...b.drafts, next],
  };
}

const without = (list: readonly string[], who: string) => list.filter((x) => x !== who);

export function reduceReply(b: Inbox, a: ReplyAction): Inbox {
  const me = meOf(b.as);
  if (me === null || b.mode !== 'reply') return b;
  switch (a.type) {
    case 'inbox-cc-field':
      return { ...b, copying: { field: a.field, typed: '' } };
    case 'inbox-cc-type':
      return { ...b, copying: { ...b.copying, typed: a.text } };
    case 'inbox-cc-add': {
      const who = whoOf(a.who);
      const field = b.copying.field;
      const on = onDraft(b, me, (d) =>
        d[field].includes(who) ? d : { ...d, [field]: [...d[field], who] },
      );
      return { ...on, copying: { field, typed: '' } };
    }
    case 'inbox-cc-remove':
      return onDraft(b, me, (d) => ({ ...d, [a.field]: without(d[a.field], a.who) }));
    case 'inbox-reply-attach': {
      const f = herFiles.find((x) => x.id === a.file);
      if (!f) return b;
      const up = { ...f, uploading: startsUploading(f) || undefined };
      const on = onDraft(b, me, (d) =>
        d.files.some((x) => x.id === f.id) ? d : { ...d, files: [...d.files, up] },
      );
      return { ...on, sheet: null };
    }
    case 'inbox-reply-uploaded':
      return onDraft(b, me, (d) => ({ ...d, files: d.files.map(({ uploading: _, ...f }) => f) }));
    case 'inbox-reply-unattach':
      return onDraft(b, me, (d) => ({ ...d, files: d.files.filter((f) => f.id !== a.file) }));
    case 'inbox-reply-later':
      return { ...onDraft(b, me, (d) => ({ ...d, sendAt: a.at })), sheet: null };
  }
}

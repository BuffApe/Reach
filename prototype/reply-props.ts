/**
 * The reply composer's props from the store (C-020, C-111, C-113, C-114, C-116): from the address
 * the mail came to when she may send from it (as its owner, under their yes), or only a note when
 * it is a teammate's own address with no yes; to the person or everyone; whom she copied, her
 * files and a later time, as her draft of the conversation keeps them; signed, its cost, and the
 * ask before a second reply.
 */
import type { ThreadComposerProps } from '../apps/app/src/screens/inbox-types.ts';
import type { ReplyCopies, ReplySheetChoices } from '../apps/app/src/screens/reply-types.ts';
import type { WriteRecipient } from '../apps/app/src/screens/write-types.ts';
import { type Conversation, type Mate, mates, watcher } from './data/inbox.ts';
import type { Draft, Started } from './data/inbox-drafts.ts';
import { FILE_LIMIT, herFiles } from './data/inbox-mail.ts';
import { byName } from './data/roster.ts';
import { costCents } from './data/update.ts';
import { namesOf } from './folder-rows.ts';
import { agoLabel, clockOf, dateOf, snoozeTimes, whenLabel } from './inbox-format.ts';
import { lastMessage, meOf, recentMateReply } from './inbox-model.ts';
import { faceOf } from './inbox-rows.ts';
import type { Inbox, Signer } from './inbox-store.ts';
import { sizeOf } from './mail-props.ts';
import { replyOf } from './reply-send.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { asOf, type MayAs, ownerOf, replyFrom, suggestions } from './write-model.ts';
import { filesOf, laterDaysOf, recipientOf } from './write-props.ts';

/** Someone she copied: a teammate by face and name, else as the new email shows them. */
function copiedOf(who: string): WriteRecipient {
  const mate = Object.values(mates).find((m) => m.name === who);
  return mate ? { key: who, label: who, person: mate } : recipientOf(who);
}

/** Whom "Cc" offers as she types: the team by name, then her people and the address. */
function copySuggestions(typed: string, taken: readonly string[], me: Mate | null): string[] {
  const q = typed.trim().toLowerCase();
  if (q.length < 2) return [];
  const team = Object.values(mates)
    .filter((m) => m.id !== me && !taken.includes(m.name))
    .filter((m) =>
      m.name
        .toLowerCase()
        .split(/\s+/u)
        .some((w) => w.startsWith(q)),
    )
    .map((m) => m.name);
  return [...team, ...suggestions(typed, taken)];
}

/** Cc and Bcc on her reply, and what each control does. */
function copiesOf(b: Inbox, d: Draft | undefined, c: Common, dispatch: Dispatch): ReplyCopies {
  const cc = d?.cc ?? [];
  const bcc = d?.bcc ?? [];
  const taken = [...(d?.to ?? []), ...cc, ...bcc];
  return {
    cc: cc.map(copiedOf),
    bcc: bcc.map(copiedOf),
    names: cc.length + bcc.length > 0 ? namesOf(c, [...cc, ...bcc]) : undefined,
    field: b.copying.field,
    typed: b.copying.typed,
    suggestions: copySuggestions(b.copying.typed, taken, meOf(b.as)).map(copiedOf),
    onField: (field) => dispatch({ type: 'inbox-cc-field', field }),
    onType: (text) => dispatch({ type: 'inbox-cc-type', text }),
    onAdd: (who) => dispatch({ type: 'inbox-cc-add', who }),
    onRemove: (field, who) => dispatch({ type: 'inbox-cc-remove', field, who }),
  };
}

/** What the reply's sheets offer: her files, and the times Send later can be. */
export const replySheetsOf = (b: Inbox, c: Common, dispatch: Dispatch): ReplySheetChoices => ({
  attachChoices: herFiles.map((f) => ({ id: f.id, label: f.name, sub: sizeOf(c, f.bytes) })),
  laterChoices: snoozeTimes(b.now).map((id) => ({ id, label: whenLabel(c, id, b.now) })),
  laterDays: laterDaysOf(c, b.now),
  limit: sizeOf(c, FILE_LIMIT),
  onAttachFile: (file) => dispatch({ type: 'inbox-reply-attach', file }),
  onLaterAt: (at) => dispatch({ type: 'inbox-reply-later', at }),
});

/** A person by first name; a company or an address as it is. */
const firstOf = (name: string) => (byName(name) ? (name.split(' ')[0] ?? name) : name);

/** Where it goes from, and as whom: or, on a teammate's own address with no yes, only a note. */
function fromOf(x: Conversation, me: Mate | null, mayAs: MayAs) {
  if (me === null) return { from: `${x.to}@`, fromWho: watcher, canReply: false };
  const from = replyFrom(x.to, me, mayAs);
  const as = from ? asOf(from, me) : undefined;
  const owner = ownerOf(x.to);
  return {
    from: `${x.to}@`,
    fromWho: mates[as ?? me],
    fromAs: as ? mates[as].first : undefined,
    fromBy: as ? mates[me] : undefined,
    onlyOwner:
      from === null && owner ? { name: mates[owner].first, address: `${x.to}@` } : undefined,
    canReply: from !== null,
  };
}

type ReplyActions = Pick<
  ThreadComposerProps,
  | 'onRemind'
  | 'onCopies'
  | 'onAttach'
  | 'onUnattach'
  | 'onLater'
  | 'onMode'
  | 'onBody'
  | 'onSend'
  | 'onSendAnyway'
  | 'onAskCancel'
  | 'onUndo'
  | 'onMention'
>;

/** What each control of the reply composer does: every one an action on the slice. */
const replyActions = (dispatch: Dispatch, on: Started): ReplyActions => ({
  onRemind: () => dispatch({ type: 'inbox-sheet', sheet: 'remind' }),
  onCopies: () => dispatch({ type: 'inbox-sheet', sheet: 'copies' }),
  onAttach: () => dispatch({ type: 'inbox-sheet', sheet: 'attach' }),
  onUnattach: (file) => dispatch({ type: 'inbox-reply-unattach', file }),
  onLater: () => dispatch({ type: 'inbox-sheet', sheet: 'later' }),
  onMode: (mode) => dispatch({ type: 'inbox-mode', mode }),
  onBody: (text) => dispatch({ type: 'inbox-draft', text, on }),
  onSend: () => dispatch({ type: 'inbox-send' }),
  onSendAnyway: () => dispatch({ type: 'inbox-send-anyway' }),
  onAskCancel: () => dispatch({ type: 'inbox-ask-cancel' }),
  onUndo: () => dispatch({ type: 'inbox-undo' }),
  onMention: (key) => dispatch({ type: 'inbox-mention', who: key as Mate }),
});

/** The composer: from the address it came to, signed, its cost, and the ask before a second reply. */
export function composerOf(
  x: Conversation,
  b: Inbox,
  sign: Signer,
  c: Common,
  dispatch: Dispatch,
  on: Started,
  mayAs: MayAs,
): ThreadComposerProps {
  const me = meOf(b.as);
  const recent = me ? recentMateReply(x, me, b.now) : undefined;
  const cc = lastMessage(x)?.cc ?? [];
  const d = me ? replyOf(b, x.id, me) : undefined;
  const files = d ? filesOf(d, c) : [];
  const who = fromOf(x, me, mayAs);
  const sheet = b.sheet;
  // Her yes, while it holds: until when, the hour alone today (C-113).
  const until = me && who.fromAs ? mayAs(x.to, me)?.until : undefined;
  return {
    ...who,
    fromUntil: until
      ? dateOf(c, until) === dateOf(c, b.now)
        ? clockOf(c, until)
        : whenLabel(c, until, b.now)
      : undefined,
    mode: who.canReply ? b.mode : 'note',
    body: b.draft,
    to: faceOf(x.with),
    // A person by first name; a newsletter, a company or an address has none ("Reply…").
    toFirst: byName(x.with) ? firstOf(x.with) : undefined,
    // Reply all names them as the composer's line has room for: people by first name.
    toAll: b.replyAll && cc.length > 0 ? namesOf(c, [x.with, ...cc].map(firstOf)) : undefined,
    signature: me ? sign(x.to, asOf(x.to, me) ?? me) : undefined,
    cost: c.money(costCents((b.replyAll ? 1 + cc.length : 1) + (d?.cc.length ?? 0))),
    sent: b.sent,
    asking:
      b.asking && recent
        ? { who: mates[recent.by], first: mates[recent.by].first, ago: agoLabel(c, recent.ago) }
        : undefined,
    mentionable: Object.values(mates)
      .filter((m) => m.id !== me)
      .map((m) => ({ ...m, key: m.id })),
    optedOut: byName(x.with)?.consent.email.state === 'stopped',
    remindOn: b.remind ? whenLabel(c, b.remind, b.now) : undefined,
    copies: copiesOf(b, d, c, dispatch),
    files,
    held: files.some((f) => f.state === 'too-big')
      ? 'too-big'
      : files.some((f) => f.state === 'uploading')
        ? 'uploading'
        : undefined,
    sendAt: d?.sendAt ? whenLabel(c, d.sendAt, b.now) : undefined,
    open:
      sheet === 'copies' || sheet === 'attach' || sheet === 'later' || sheet === 'remind'
        ? sheet
        : undefined,
    ...replyActions(dispatch, on),
  };
}

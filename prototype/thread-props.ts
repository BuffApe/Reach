/**
 * A thread's props from the store (C-020 to C-116): its timeline (`thread-entries.ts`), who holds
 * it and who may do what (Q9), what it answers, a reminder that came back, a person who asked not
 * to be emailed, Spam, a forward's first conversation, reply all and forward, the file open, and
 * the composer with its signature, its cost and "Remind me if no reply".
 */
import type { Holding } from '../apps/app/src/screens/inbox-types.ts';
import type { ThreadViewProps } from '../apps/app/src/screens/ThreadView.tsx';
import { foldOf } from '../apps/app/src/screens/thread-fold.ts';
import { threadAiOf } from './ai-props.ts';
import { type Conversation, mates } from './data/inbox.ts';
import type { Started } from './data/inbox-drafts.ts';
import { byName } from './data/roster.ts';
import { updateSend } from './data/sends.ts';
import { namesOf } from './folder-rows.ts';
import type { ConvAct } from './inbox-acts.ts';
import { dateOf, dayName, snoozeTimes, whenLabel } from './inbox-format.ts';
import { fromProduct, lastMessage, meOf, otherOf, reminderDue } from './inbox-model.ts';
import type { Inbox, Signer } from './inbox-store.ts';
import { fileViewOf } from './mail-props.ts';
import { composerOf, replySheetsOf } from './reply-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { entriesOf, personOf } from './thread-entries.ts';
import { type MayAs, never, ownerOf } from './write-model.ts';
import { remindChoicesOf, remindDatesOf } from './write-props.ts';

/** It came to someone else's own address: theirs, by first name. */
function ownOf(x: Conversation, me: ReturnType<typeof meOf>): string | undefined {
  const owner = ownerOf(x.to);
  return owner && owner !== me ? mates[owner].first : undefined;
}

function holdingOf(x: Conversation, b: Inbox): Holding {
  const me = meOf(b.as);
  if (!x.holder) return { kind: 'nobody' };
  if (x.holder === me) return { kind: 'me', who: mates[me] };
  return { kind: 'mate', who: mates[x.holder], first: mates[x.holder].first };
}

/** What the thread says about it: what it answers, a reminder back, an opt-out, Spam, a forward. */
function linesOf(x: Conversation, b: Inbox, c: Common) {
  const stopped = byName(x.with)?.consent.email;
  const last = lastMessage(x);
  const first = x.forwardedFrom ? b.convs.find((y) => y.id === x.forwardedFrom) : undefined;
  return {
    replyingTo: x.answersUpdate ? updateSend.name : undefined,
    noReplySince: reminderDue(x, b.now) && last ? dayName(c, last.at, b.now) : undefined,
    optOut: stopped?.state === 'stopped' && stopped.at ? { on: dateOf(c, stopped.at) } : undefined,
    spam: x.state === 'spam',
    // Her product's one email (C-137): no holder, Done or Reply box until someone replies.
    fromProduct: fromProduct(x),
    forwardedFrom: first?.subject,
    others: last?.cc?.length ? namesOf(c, last.cc) : undefined,
    replyAll: b.replyAll,
    file: fileViewOf(b, x, c),
  };
}

/** What a tap on a mail does (C-112): its pictures, always from this sender, all of it, its history, a file. */
const mailActions = (dispatch: Dispatch): ThreadViewProps['mail'] => ({
  onImages: (message) => dispatch({ type: 'inbox-images', message }),
  onTrust: (address) => dispatch({ type: 'inbox-trust', address }),
  onWhole: (message) => dispatch({ type: 'inbox-whole', message }),
  onQuoted: (message) => dispatch({ type: 'inbox-quoted', message }),
  onFile: (message, file) => dispatch({ type: 'inbox-file', message, file }),
});

/** The open thread's props, with its actions; `sign` gives a reply its signature. */
export function threadOf(
  b: Inbox,
  sign: Signer,
  c: Common,
  dispatch: Dispatch,
  on: Started = 'phone',
  mayAs: MayAs = never,
): ThreadViewProps | undefined {
  const x = b.convs.find((y) => y.id === b.open);
  if (!x) return undefined;
  const me = meOf(b.as);
  const thread = (act: ConvAct) => () => dispatch({ type: 'inbox-thread', id: x.id, act });
  // A phone opens on the newest emails; a computer folds a long thread's older ones (INBOX-01).
  const shown = foldOf(entriesOf(x, b, c), { phone: on === 'phone', whole: b.earlier });
  return {
    ...linesOf(x, b, c),
    ai: threadAiOf(b, x, c, dispatch),
    subject: x.subject || c.t('app.inbox.noSubject'),
    person: personOf(x, b, c, {
      open: (id) => dispatch({ type: 'inbox-open', id }),
      page: (id) => dispatch({ type: 'people-open', id }),
    }),
    address: `${x.to}@`,
    entries: shown.entries,
    earlier: shown.earlier,
    replying: x.replying && x.replying !== me ? mates[x.replying] : undefined,
    holding: holdingOf(x, b),
    role: b.as === 'watcher' ? 'watcher' : b.as === 'maya' ? 'owner' : 'teammate',
    raced: b.raced,
    denied: b.denied,
    // Mail to her own address stays hers: it is not handed on (J10).
    handTo: me && !ownerOf(x.to) ? mates[otherOf(me)].first : undefined,
    own: ownOf(x, me),
    composer: composerOf(x, b, sign, c, dispatch, on, mayAs),
    ...replySheetsOf(b, c, dispatch),
    sheet: b.sheet,
    snoozeOptions: snoozeTimes(b.now).map((id) => ({ id, label: whenLabel(c, id, b.now) })),
    remindChoices: remindChoicesOf(c, b.now),
    remindDates: remindDatesOf(c, b.now),
    mail: mailActions(dispatch),
    load: c.load,
    offline: c.offline,
    onRetry: c.onRetry,
    onBack: () => dispatch({ type: 'inbox-back' }),
    onEarlier: () => dispatch({ type: 'inbox-earlier' }),
    onHold: thread({ kind: 'hold' }),
    onTake: thread({ kind: 'take' }),
    onHand: thread({ kind: 'hand' }),
    onDone: thread({ kind: 'done' }),
    onSheet: (sheet) => dispatch({ type: 'inbox-sheet', sheet }),
    onSnooze: (until) => dispatch({ type: 'inbox-snooze', until }),
    onUpdate: () => dispatch({ type: 'send-results' }),
    onCancelReminder: thread({ kind: 'cancel-reminder' }),
    onRemind: (at) => dispatch({ type: 'inbox-remind', at }),
    onNotSpam: () => dispatch({ type: 'inbox-not-spam', ids: [x.id] }),
    onForwardedFrom: () => dispatch({ type: 'inbox-open', id: x.forwardedFrom ?? x.id }),
    onReplyAll: () => dispatch({ type: 'inbox-reply-all' }),
    onForward: () => dispatch({ type: 'inbox-forward', id: x.id, on }),
    onFileClose: () => dispatch({ type: 'inbox-file-close' }),
  };
}

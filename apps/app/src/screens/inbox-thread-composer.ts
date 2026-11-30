/**
 * The composer under a thread (C-020), as `/inbox/[id]` hands it to the view: Reply or Note, who it
 * goes from and to, whom she copied, the files, the cost. What the screen does when she sends, and
 * what it knows of the conversation, is `inbox-thread.ts`; this says only how those become props.
 * What belongs to later changes (Send later) is left out, which hides its control.
 */

import type { Member } from './inbox-data.ts';
import { faceOfMember, localOf } from './inbox-entries.ts';
import type { useReplyExtras } from './inbox-reply.ts';
import { noop } from './inbox-thread-parts.ts';
import { type Mentionable, mentioned, mentionsIn, type SecondReply } from './inbox-thread-team.ts';
import type { ThreadComposerProps, ThreadPerson } from './inbox-types.ts';
import { emailRate } from './rate.ts';

/** What the composer is made from: what she has typed, who she is, who it goes to, and her moves. */
export interface ComposerWork {
  mode: 'reply' | 'note';
  body: string;
  me: Member;
  /** The address the mail came to, as the thread names it; none until it is read. */
  lineAddress: string | null;
  person: ThreadPerson;
  locale: string;
  /** The person asked not to be emailed: the quiet line says so before she sends. */
  stopped: boolean;
  extras: ReturnType<typeof useReplyExtras>;
  /** The teammates "@" can mention in a note (C-114). */
  team: readonly Mentionable[];
  /** Whether a teammate replied a moment ago, which a second reply asks about first (C-114). */
  second: SecondReply;
  onMode: (mode: 'reply' | 'note') => void;
  onBody: (body: string) => void;
  /** A private note, naming those "@" picked. */
  onNote: (text: string, mentions: string[]) => void;
  /** The reply goes (and the question before it is closed). */
  onReply: () => void;
  /** "Remind me if no reply" (C-116): the day it would come back, once picked, and the bell. */
  remind: { on?: string; open: () => void };
}

/** A watcher only writes notes; everyone else answers too. */
export const canReplyAs = (me: Member): boolean => me.role !== 'watcher';

export function composerOf(w: ComposerWork): ThreadComposerProps {
  const { extras, person } = w;
  const canReply = canReplyAs(w.me);
  return {
    mode: canReply ? w.mode : 'note',
    body: w.body,
    from: localOf(w.lineAddress),
    fromWho: faceOfMember(w.me),
    to: { name: person.name },
    // A bare address has no first name: the hint says "Reply…".
    toFirst: person.first.includes('@') ? undefined : person.first,
    cost: emailRate(w.locale),
    canReply,
    mentionable: w.team,
    asking: w.second.asking,
    optedOut: w.stopped,
    toAll: extras.replyAll && extras.others ? `${person.name}, ${extras.others}` : undefined,
    copies: extras.copies,
    files: extras.shown,
    held: extras.held,
    onAttach: canReply ? () => void extras.onAttach() : undefined,
    onCopies: canReply ? extras.onCopies : undefined,
    onLater: undefined,
    remindOn: w.remind.on,
    onRemind: canReply ? w.remind.open : undefined,
    onUnattach: extras.onUnattach,
    onMode: w.onMode,
    onBody: w.onBody,
    // A note goes to the team; a reply asks first when a teammate just replied (C-114).
    onSend: () => {
      if (w.mode === 'note' || !canReply) w.onNote(w.body.trim(), mentionsIn(w.body, w.team));
      else if (!w.second.ask()) w.onReply();
    },
    onSendAnyway: w.onReply,
    onAskCancel: w.second.close,
    onUndo: noop,
    onMention: (key) => {
      const picked = w.team.find((m) => m.key === key);
      if (picked) w.onBody(mentioned(w.body, picked.first));
    },
  };
}

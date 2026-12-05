import type { ReactNode } from 'react';
import type { FacePerson } from '../components/Face.tsx';
import type { CheckStatus } from '../components/GateRow.tsx';

/** Reply goes to the person; Note stays with the team. */
export type ComposerMode = 'reply' | 'note';

/** Where it stands. Scheduling is not a status: it is a choice made while `editing`. */
export type ComposerStatus = 'editing' | 'sending' | 'sent' | 'failed' | 'offline';

/**
 * How it sits where it is used:
 * - `card`: inline at the foot of a thread pane, or in a page: a panel of its own, radius 12;
 * - `sheet`: docked on a phone's bottom edge, radius 16 at the top, in three rows: Reply and Note
 *   with From, then "+" before the field's box with Send at its end, then the quiet line;
 * - `open`: the new email's sheet holds it: the subject is a line, the body fills the room left,
 *   and the quiet line and Send sit at the foot.
 */
export type ComposerShape = 'card' | 'sheet' | 'open';

export interface ComposerAttachment {
  id: string;
  name: string;
  /** Its size, formatted by the caller. */
  size?: string;
  /** Still going up, or over the size limit: said on it, before sending. Left out: ready. */
  state?: 'uploading' | 'too-big';
  /** What its state means, in the caller's words ("Uploading", "Over the 25 MB limit"). */
  note?: string;
}

/** One end of where it goes: a face and a word ("maya@", "Priya Nair"). */
export interface ComposerEnd {
  label: string;
  person?: FacePerson;
  /** A small face on theirs: who writes as them (Sam, writing as Maya). */
  badge?: FacePerson;
}

/** The words of the composer, through the caller's `t()`. */
export interface ComposerWords {
  reply: string;
  note: string;
  from: string;
  to: string;
  /** A note says who sees it: "Only the team sees this". */
  private: string;
  /** The names of the icon buttons, read aloud: "Add a file", "Remove", "Send later". */
  attach: string;
  remove: string;
  later: string;
  /** "Remind me if no reply", read aloud on the bell; needed with `onRemind`. */
  remind?: string;
  /** The sheet's "+", read aloud and over its choices ("Add to your reply"); needed for a sheet. */
  more?: string;
  /** Closes the "+" choices ("Close"). */
  close?: string;
  /** "Cc and Bcc", on the From and To line; needed with `onCopies`. */
  copies?: string;
  /** "Cc", the phone's sheet's short "Cc and Bcc"; read aloud whole. */
  copiesShort?: string;
  /** The send button: "Send", "Post note" or "Review before sending", as the caller decides. */
  send: string;
  /** Its key on a computer ("⌘↵"); left out on a phone. */
  sendKey?: string;
  sending: string;
  sent: string;
  undo: string;
  /** Why it didn't go, and that Send tries again: Send is the one retry, so there is no "Try again". */
  failed: string;
  /** Not drawn (INBOX-07): Send is the one retry. */
  retry?: string;
  offline: string;
}

export interface ComposerProps {
  /** Left out: a card. */
  shape?: ComposerShape;
  mode: ComposerMode;
  /** Reply and Note, a segmented control. Leave out for a composer that only writes (an update). */
  onMode?: (mode: ComposerMode) => void;
  /** Who it goes out as, and who gets it: one line, each changeable. Not shown for a note. */
  from?: ComposerEnd;
  onFrom?: () => void;
  to?: ComposerEnd;
  onTo?: () => void;
  /** "Cc and Bcc" at the end of the From and To line; once someone is copied, who ("Cc Sam"). */
  onCopies?: () => void;
  copied?: string;
  /** An email update's subject, on its own line with no label. Not for a reply or a note. */
  subject?: string;
  subjectHint?: string;
  onSubject?: (subject: string) => void;
  body: string;
  /** The words in the empty field ("Reply to Priya…"). There is no label over it. */
  bodyHint: string;
  /**
   * How tall the field starts, in lines: 2 for a reply. It grows with her words (`WritingField`); an
   * open one's fills the room left.
   */
  bodyRows?: number;
  /**
   * An open one on a page that scrolls (an update's draft, in its task): the body grows to show
   * every line, and the task's bar holds the one primary, so there is no foot.
   */
  inPage?: boolean;
  /** An open composer: how it will end, as it arrives ("Signed: Maya · Lumen Notes"), under the body. */
  signature?: string;
  onBody: (body: string) => void;
  attachments?: readonly ComposerAttachment[];
  onAttach?: () => void;
  onRemove?: (id: string) => void;
  /** Send later. Not for a note. */
  onLater?: () => void;
  /** Said in the quiet line once it is scheduled ("Goes out tomorrow at 10 AM"). */
  scheduledNote?: string;
  /** "Remind me if no reply" (C-116): the bell, for a mail she sends. Not for a note. */
  onRemind?: () => void;
  /** Said in the quiet line once a reminder is set ("Reminds you Monday if no reply"). */
  remindNote?: string;
  /** Send waits: a file is still going up or is too big. The quiet line says why. */
  held?: boolean;
  /** The sheet open over it, from its button in the foot: that button shows it is open. */
  open?: 'attach' | 'later' | 'remind';
  /** The quiet line: what the checks found ("All checks pass") and the cost ("at most $0.01"). */
  checks?: string;
  checksStatus?: CheckStatus;
  /** Nothing to pass yet ("Add who it goes to."): the words with no glyph. */
  checksPlain?: boolean;
  cost?: string;
  status?: ComposerStatus;
  /** A question that sending waits on, in the foot's place, so what she wrote stays in view. */
  ask?: ReactNode;
  onSend: () => void;
  onUndo?: () => void;
  /** Not drawn (INBOX-07): after a failure, Send sends again. */
  onRetry?: () => void;
  words: ComposerWords;
}

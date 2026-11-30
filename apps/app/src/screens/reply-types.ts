/**
 * The composer under a thread (C-020, C-111, C-113, C-114, C-116): Reply or Note, who it goes from
 * and to, whom she copied, the files, a later time, the cost, and the asks. Names and addresses
 * are data; times, sizes and money arrive formatted with `Intl`; the app's words come through
 * `t()` in the views.
 */
import type { ComposerAttachment } from '../../../../design/components/Composer.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import type { LaterDay, WriteChoice, WriteRecipient } from './write-types.ts';

/** Cc and Bcc on a reply, as the new email has them (C-111): who is on each, and what she types. */
export interface ReplyCopies {
  cc: readonly WriteRecipient[];
  bcc: readonly WriteRecipient[];
  /** Everyone copied, Cc and Bcc, as a list formatted with `Intl`; none while nobody is. */
  names?: string;
  field: 'cc' | 'bcc';
  typed: string;
  /** Whom she might mean, as she types: her people and the team. */
  suggestions: readonly WriteRecipient[];
  onField: (field: 'cc' | 'bcc') => void;
  onType: (text: string) => void;
  onAdd: (who: string) => void;
  onRemove: (field: 'cc' | 'bcc', who: string) => void;
}

export interface ThreadComposerProps {
  mode: 'reply' | 'note';
  body: string;
  /** The address a reply goes from: the one the mail came to. */
  from: string;
  /** Whose face it goes out with: hers, or the owner's when she sends as them. */
  fromWho: FacePerson;
  /** It goes as a teammate, from their own address, under their yes: their first name (C-113). */
  fromAs?: string;
  /** Who writes as them: a small face on theirs (Sam's, on Maya's). */
  fromBy?: FacePerson;
  /** Their yes holds until then, formatted ("6:00 PM"); left out when it has no end. */
  fromUntil?: string;
  /** Someone else's own address with no yes: only they answer from it, so she can only note. */
  onlyOwner?: { name: string; address: string };
  to: FacePerson;
  /** A person's first name, for the field's hint; left out for a company, a newsletter or an address. */
  toFirst?: string;
  /** How a reply ends, as it will arrive ("Maya · Lumen Notes"). */
  signature?: string;
  /** Formatted with `Intl`: what one reply costs at most. */
  cost: string;
  /** A watcher only writes notes, and so does a teammate on someone's own address. */
  canReply: boolean;
  /** Her reply just went: "Sent", with Undo. */
  sent?: boolean;
  /** A teammate replied a moment ago: asked before a second reply. */
  asking?: { who: FacePerson; first: string; ago: string };
  /** Teammates "@" can mention, offered while a note ends with "@". */
  mentionable?: readonly (FacePerson & { key: string; first: string })[];
  /** The person asked not to be emailed: the quiet line says so before she sends. */
  optedOut?: boolean;
  /** Reply all: everyone it goes to, by name, formatted as a list (C-111). */
  toAll?: string;
  /** "Remind me if no reply" (C-116): the day it comes back, once set, formatted. */
  remindOn?: string;
  onRemind?: () => void;
  copies: ReplyCopies;
  files: readonly ComposerAttachment[];
  /** A file is still going up or too big: Send waits, and the line says so. */
  held?: 'uploading' | 'too-big';
  /** Send later: when it goes, formatted. */
  sendAt?: string;
  /** The sheet open over the composer, from one of its controls. */
  open?: 'copies' | 'attach' | 'later' | 'remind';
  /** Cc and Bcc, a file and Send later: left out until they work, which hides their controls. */
  onCopies?: () => void;
  onAttach?: () => void;
  onUnattach: (file: string) => void;
  onLater?: () => void;
  onMode: (mode: 'reply' | 'note') => void;
  onBody: (body: string) => void;
  onSend: () => void;
  onSendAnyway: () => void;
  onAskCancel: () => void;
  onUndo: () => void;
  onMention: (key: string) => void;
}

/** The reply's sheets' choices: the files she has, and the times Send later offers. */
export interface ReplySheetChoices {
  attachChoices: readonly WriteChoice[];
  laterChoices: readonly WriteChoice[];
  /** "Pick a time": the days, then the hours, she can send at besides the quick times. */
  laterDays?: readonly LaterDay[];
  /** The most one email carries, formatted ("25 MB"). */
  limit: string;
  onAttachFile: (id: string) => void;
  onLaterAt: (at: string | null) => void;
}

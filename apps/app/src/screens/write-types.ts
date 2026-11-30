/**
 * The new email's view props (C-111, C-113, C-116), `/inbox/new`: who it goes to, from which
 * address, the subject, the words and the files, what the checks found, and the choices its sheets
 * offer. Names, addresses and what she wrote are data; times, sizes and money arrive formatted
 * with `Intl`; every word of the app's own comes through `t()` in the views.
 */
import type { ComposerAttachment } from '../../../../design/components/Composer.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import type { InboxLoad } from './inbox-types.ts';

export type WriteField = 'to' | 'cc' | 'bcc';
export type WriteSheetKey = 'from' | 'later' | 'remind' | 'attach' | null;

/** Someone it goes to: a person in People (a face and a name) or an address she typed. */
export interface WriteRecipient {
  key: string;
  label: string;
  person?: FacePerson;
  /** An address no one in People has: sending makes them a person, kind New. */
  isNew?: boolean;
  /** They asked us to stop emailing them. */
  stopped?: boolean;
}

/** One address she can send from: her own, a shared one, or a teammate's with his yes. */
export interface WriteFrom {
  id: string;
  address: string;
  kind: 'own' | 'shared' | 'as';
  /** A teammate's address: whose, by first name, and until when their yes lasts, formatted. */
  owner?: string;
  until?: string;
}

/** A choice in a sheet: its words already formatted ("Monday, 8:00 AM"). */
export interface WriteChoice {
  id: string;
  label: string;
  sub?: string;
}

/** A day Send later's "Pick a time" offers, in one line ("Tue, Nov 24"), with its hours as moments. */
export interface LaterDay extends WriteChoice {
  times: readonly WriteChoice[];
}

export interface WriteViewProps extends InboxLoad {
  /** "New email", or a forward of a conversation's subject. */
  forwarding?: { name: string; day: string; files: number };
  from: WriteFrom;
  fromWho: FacePerson;
  fromChoices: readonly WriteFrom[];
  to: readonly WriteRecipient[];
  cc: readonly WriteRecipient[];
  bcc: readonly WriteRecipient[];
  field: WriteField;
  typed: string;
  /** Whom she might mean, as she types in a line. */
  suggestions: readonly WriteRecipient[];
  /** Cc and Bcc are open. */
  copies: boolean;
  subject: string;
  body: string;
  files: readonly ComposerAttachment[];
  /** What one email to all of them costs at most, formatted. */
  cost: string;
  /** The most one email can carry, its files together, formatted ("25 MB"). */
  limit: string;
  /** Who on it asked us to stop, with since when, formatted. */
  stopped: readonly { name: string; on?: string }[];
  /** She tapped Send and someone on it asked us to stop: she decides. */
  asking: boolean;
  status: 'editing' | 'failed' | 'offline';
  /** Send waits: nobody on it, nothing written, or a file still going up or too big. */
  ready: boolean;
  /** A file is still going up or too big: Send waits, and the line says so. */
  held?: 'uploading' | 'too-big';
  /** Send later: when it goes, formatted. */
  sendAt?: string;
  /** Remind me if no reply: the day it comes back, formatted (C-116). */
  remindOn?: string;
  /** How it will end, as it arrives. */
  signature?: string;
  sheet: WriteSheetKey;
  laterChoices: readonly WriteChoice[];
  /** "Pick a time": the days, then the hours, she can send at besides the quick times. */
  laterDays?: readonly LaterDay[];
  remindChoices: readonly WriteChoice[];
  remindDates: readonly WriteChoice[];
  attachChoices: readonly WriteChoice[];
  onClose: () => void;
  onField: (field: WriteField) => void;
  onType: (text: string) => void;
  onAdd: (who: string) => void;
  onRemove: (field: WriteField, who: string) => void;
  onCopies: () => void;
  onFrom: (id: string) => void;
  onSubject: (text: string) => void;
  onBody: (text: string) => void;
  onAttach: (id: string) => void;
  onUnattach: (id: string) => void;
  onSheet: (sheet: WriteSheetKey) => void;
  onLater: (at: string | null) => void;
  onRemind: (at: string | null) => void;
  onSend: () => void;
  onSendAnyway: () => void;
  onAskCancel: () => void;
}

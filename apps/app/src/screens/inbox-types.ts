/**
 * The team inbox's view props (C-020, C-021, C-114, C-116): its places (views, addresses and
 * folders), its rows, a thread's entries and who holds it, the composer, and what a toast says.
 * Names, subjects and what people wrote are data; times and counts arrive formatted with `Intl`;
 * every word of the app's own comes through `t()` in the views. How a mail reads (C-112) is
 * `ThreadMail`; the new email (C-111) is `write-types.ts`.
 */
import type { ConsentState } from '../../../../design/components/ConsentGrid.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import type { MailBlock, MailImages } from '../../../../design/components/MailBody.tsx';
import type { Load } from './PageFrame.tsx';
import type { RecentRow } from './PersonRecent.tsx';

/** What a file is: images and PDFs open in the app's viewer; the others are saved. */
export type FileKind = 'pdf' | 'image' | 'sheet' | 'video' | 'file';

/** One attachment of a mail: its name, kind and size, formatted with `Intl`. */
export interface ThreadFile {
  id: string;
  name: string;
  kind: FileKind;
  size: string;
  /** Open in the viewer now. */
  open?: boolean;
}

/** How one email reads (C-112): its clean parts, its pictures, its history, its files, its sender. */
export interface ThreadMail {
  blocks: readonly MailBlock[];
  images?: MailImages;
  /** Too big to show whole: the parts shown before "Show the whole message". */
  clipAt?: number;
  quoted?: string;
  quotedOpen?: boolean;
  /** What `quoted` holds is a mail she forwarded. */
  forwarded?: boolean;
  files?: readonly ThreadFile[];
  /** The domain the provider couldn't confirm it came from. */
  unconfirmed?: string;
  /** The sender's address: "Always show from this sender" remembers it. */
  sender: string;
}

/** What a tap on a mail does: show its pictures, always from this sender, all of it, its history, a file. */
export interface MailActions {
  onImages: (message: string) => void;
  onTrust: (sender: string) => void;
  onWhole: (message: string) => void;
  onQuoted: (message: string) => void;
  onFile: (message: string, file: string) => void;
  /** A link in a mail: the one tapped, by its ID in that mail. It opens the address it shows. */
  onLink?: (message: string, link: string) => void;
}

/** A file open in the app's viewer: an image, or a PDF's pages. */
export interface FileView {
  name: string;
  kind: 'pdf' | 'image';
  /** Its kind and size, formatted. */
  size: string;
}

/** One of the inbox's places: a view or folder (its word through `t()`), or an address (its own). */
export interface InboxPlace {
  key: string;
  group: 'views' | 'addresses' | 'folders';
  /** An address's word ("maya@"), and its owner's face; a shared one has no owner. */
  address?: string;
  owner?: FacePerson;
  /** How many it holds, formatted with `Intl`; left out when it holds none. */
  count?: string;
}

/** Someone on the team, at the foot of the views column. */
export interface InboxMate extends FacePerson {
  key: string;
  first: string;
  /** The one looking: "You". */
  you?: boolean;
  /** Writing back to someone now: their first name ("Replying to Dana"). */
  replyingTo?: string;
}

/** One conversation in a list: who and what, the last line, when, and who holds it. */
export interface InboxRow {
  id: string;
  name: string;
  hue?: number;
  subject: string;
  /** The subject is a stand-in (the address it came to) until subjects arrive with the mail (C-074). */
  standIn?: boolean;
  snippet: string;
  time: string;
  holder?: FacePerson;
  /** What they are to the business (C-115), beside their name; none for a sender who isn't a person. */
  kind?: string;
  /** A teammate writing back now, by first name. */
  replying?: string;
  unread?: boolean;
  /** A teammate's note mentioned you: why it is yours to see. */
  mention?: { by: string; words: string };
  /** Her reminder came back: no reply since this day, formatted ("Monday"). */
  noReplySince?: string;
  /** Snoozed: when it comes back, formatted. */
  backAt?: string;
  /** In Sent: who on the team sent it, by first name, and as whom (C-111, C-113). */
  sentBy?: { name: string; as?: string; you?: boolean };
  /** In Sent: her product sent it with one call (C-137), the template's name. */
  product?: string;
  /** In Drafts: where it was started, and when it goes if she picked Send later (C-111). */
  draft?: { started: 'phone' | 'tablet' | 'computer'; sendAt?: string };
  /** What the AI sorted it as (C-022): its kind, not sure, or filed quietly; or that it thinks it is hers. */
  sort?: { kind: string; filed: boolean; unsure: boolean; forYou: boolean };
}

/** What the screen around a list or a thread shares: how its data is, and the way back. */
export interface InboxLoad {
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
}

/** What a toast says happened, in `t()`'s words, and whether Undo takes it back. */
export interface InboxToastProps {
  kind:
    | 'snoozed'
    | 'done'
    | 'handed'
    | 'held'
    | 'took'
    | 'reminder'
    | 'noted'
    | 'denied'
    | 'sent'
    | 'not-sent'
    | 'sent-new'
    | 'scheduled'
    | 'kept'
    | 'not-spam'
    | 'saved'
    | 'trusted';
  count?: number;
  /** A time, formatted ("Monday, 8:00 AM"), or a teammate's first name. */
  when?: string;
  name?: string;
  undo?: boolean;
}

/** One thing in a thread: an email, a note, or who picked it up. */
export type ThreadEntry =
  | {
      kind: 'message';
      id: string;
      /** `them`: the person wrote it; `team`: someone on the team sent it. */
      from: 'them' | 'team';
      who: FacePerson;
      body: string;
      time: string;
      /** Its day, formatted: a phone's bubbles group within one day. */
      day?: string;
      /** The address it came to or went from ("hello@"). */
      address: string;
      /** A sender who isn't in People: their own address, said with where it came. */
      sender?: string;
      /** Sent from a teammate's address with his yes: by whom, as whom (first names). */
      sentAs?: { by: string; as: string };
      /** Her product sent it with one call (C-137): the template's name. */
      product?: string;
      /** Who else it went to, by name, formatted as a list. */
      cc?: string;
      /** How it reads, when there is more to it than words (C-112). */
      mail?: ThreadMail;
    }
  | {
      kind: 'note';
      id: string;
      who: FacePerson;
      /** The author's first name ("Sam"), as the note's head says them. */
      first?: string;
      body: string;
      /** Its day and time ("Today, 8:10 AM"). */
      time: string;
      /** The time alone ("8:10 AM"), said when the email above was the same day. */
      clock?: string;
      /** Its day, formatted as an email's `day` is, to compare with it. */
      day?: string;
    }
  | {
      kind: 'holder';
      id: string;
      event: 'held' | 'handed' | 'took';
      who: FacePerson;
      /** First names: who did it, and who it went to or came from. */
      by: string;
      other?: string;
      you?: boolean;
    };

/** Who holds a thread, as the bar under its head says it, with their face (hers too). */
export type Holding =
  | { kind: 'nobody' }
  | { kind: 'me'; who: FacePerson }
  | { kind: 'mate'; who: FacePerson; first: string };

/** The person the thread is with, beside it on a wide computer and in a phone's bar. */
export interface ThreadPerson extends FacePerson {
  first: string;
  /** What they are to the business, and where ("Investor", "Harbor Lane Capital"). */
  kind?: string;
  org?: string;
  email?: string;
  /** Formatted: the day their first email came. */
  since?: string;
  /** Formatted with `Intl`: how many conversations with them. */
  conversations?: string;
  /** What they said about email, in `t()`'s words by the route. */
  consent?: string;
  /** Under About on a computer (C-145): their newest conversations, as their page lists them. */
  recent?: PanelRecent;
  /** What they agreed to hear about, as their page says it (C-145); nothing yet, left out. */
  agreed?: readonly PanelAgreed[];
}

/** The person panel's Recent (C-145): up to three of their page's rows, and the way to the rest. */
export interface PanelRecent {
  rows: readonly RecentRow[];
  /** "See all 6", when they have more than the rows show; it opens their page. */
  more?: string;
  onOpen?: (id: string) => void;
  onMore?: () => void;
}

/** One thing they agreed to (or the stop that answers all), with where and when under it. */
export interface PanelAgreed {
  key: string;
  state: ConsentState;
  label: string;
  source?: string;
}

export type { ThreadComposerProps } from './reply-types.ts';

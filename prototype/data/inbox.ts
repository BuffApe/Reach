/**
 * The team inbox's sample data (C-020 to C-116, journeys 3 and 10): Maya's and Sam's own addresses,
 * the two shared ones, and what each person is; the conversations on them, the morning after the
 * CSV export update went out, are in `inbox-threads.ts`. The people are hers (`people.ts`,
 * `roster.ts`). What people wrote is theirs, not the app's. Made up, never real.
 */
import type { FacePerson } from '../../design/components/Face.tsx';
import type { MailFile, MailPart } from './inbox-mail.ts';
import { maya } from './maya.ts';
import { sam } from './team.ts';

/** The morning of journey 10: Friday, Nov 20, 2026, at 8:20 AM in New York, the day after the update went. */
export const INBOX_NOW = '2026-11-20T13:20:00Z';

/** Who is on the team: Maya, the owner, and Sam, her co-founder. */
export type Mate = 'maya' | 'sam';

/** The team's faces, as look C draws them: solid, each on their own hue. */
export const mates: Readonly<Record<Mate, FacePerson & { id: Mate; first: string }>> = {
  maya: { id: 'maya', name: maya.name, first: maya.firstName, hue: maya.hue, team: true },
  sam: { id: 'sam', name: sam.name, first: 'Sam', hue: 205, team: true },
};

/**
 * The watcher she invited on More › Team (ali@): an advisor who reads every conversation and adds
 * notes, and never replies or holds one (J7, C-021).
 */
export const watcher = { id: 'ali', name: 'Ali', first: 'Ali', team: true } as const;

/** Who can write a note: the team, and the watcher. */
export type Author = Mate | typeof watcher.id;

/** Her addresses on lumennotes.example: each founder's own, then the two the team shares. */
export type AddressId = 'maya' | 'sam' | 'hello' | 'support';
export const addresses: readonly { id: AddressId; local: string; owner: Mate | null }[] = [
  { id: 'maya', local: 'maya', owner: 'maya' },
  { id: 'sam', local: 'sam', owner: 'sam' },
  { id: 'hello', local: 'hello', owner: null },
  { id: 'support', local: 'support', owner: null },
];
export const INBOX_DOMAIN = 'lumennotes.example';

/**
 * One email in a conversation: from the person (`them`) or from someone on the team. `body` is its
 * plain words, which a row and search read; the rest is what C-111 and C-112 add.
 */
export interface InboxMessage {
  id: string;
  from: 'them' | Mate;
  body: string;
  at: string;
  /** It came as HTML: what was safe to keep of it, as clean parts (C-112). */
  parts?: readonly MailPart[];
  /** The earlier mail it repeats under its own words, folded until she opens it (C-112). */
  quoted?: string;
  /** What `quoted` holds is a mail she forwarded, not the history of this one (C-111). */
  forwarded?: boolean;
  files?: readonly MailFile[];
  /** The provider couldn't confirm it came from this domain (C-098, C-112). */
  unconfirmed?: string;
  /** Too big to show whole: how many parts show before "Show the whole message". */
  clipAt?: number;
  /** Who else it went to, by name in People or by address (C-111). Bcc is never kept here. */
  cc?: readonly string[];
  /** Sent from a teammate's own address, with their yes (C-113): "Sent by Sam as Maya". */
  as?: Mate;
  /**
   * Her product sent it with one call (C-137): the template's name. Its conversation is that one
   * email, in Sent only, and a person's Recent lists it apart from their conversations.
   */
  product?: string;
}

/** What only the team sees. "@Sam" in the words mentions him. */
export interface InboxNote {
  id: string;
  by: Author;
  body: string;
  at: string;
}

/** Who picked it up, handed it over or took it back, and when. */
export interface HolderEvent {
  id: string;
  kind: 'held' | 'handed' | 'took';
  by: Mate;
  /** Handed to, or taken from. */
  other?: Mate;
  at: string;
}

export interface Conversation {
  id: string;
  /** Who it is with: a person in her list, by name. */
  with: string;
  /** The address it came to; a reply goes from here. */
  to: AddressId;
  subject: string;
  messages: readonly InboxMessage[];
  notes: readonly InboxNote[];
  events: readonly HolderEvent[];
  holder: Mate | null;
  unread: boolean;
  /**
   * `open` in the views; `snoozed` until a time; `done` when nothing is left to do; `spam` when the
   * provider marked it so (C-112).
   */
  state: 'open' | 'snoozed' | 'done' | 'spam';
  /** The sender's address, for one who isn't in People (a newsletter, a sender in Spam). */
  address?: string;
  /** It began as a forward of this conversation, and links back to it (C-111). */
  forwardedFrom?: string;
  snoozedUntil?: string;
  /** Someone on the team has a reply open on it now. */
  replying?: Mate;
  /** A reminder she set on her last message: when it is due (C-116). */
  remindAt?: string;
  /** It answers the CSV export update (C-023). */
  answersUpdate?: boolean;
  /** Nobody holds it, and the AI thinks it is this teammate's (C-022): in their For me, asked. */
  suggestedFor?: Mate;
}

/** Where each person works, as the thread's person panel shows it; their kind is on their record (C-115). */
export const orgs: Readonly<Record<string, string>> = {
  'Priya Nair': 'Harbor Lane Capital',
  'Wen Zhao': 'Zhao Studio',
  'Omar Haddad': 'Haddad & Co',
  'Tomas Rivera': 'Rivera Studio',
  'Nadia Haddad': 'Haddad & Co',
};

/** What a teammate sends while she watches "Sam is replying" (C-114): it lands, and she is asked first. */
export const mateReplies: Readonly<Record<string, { from: Mate; body: string }>> = {
  'conversation-dana-weekly': {
    from: 'sam',
    body: "Good idea, Dana. I've asked for a Friday reminder, and the weekly export comes in January.\n\nSam",
  },
  // While Maya reads the AI's draft to Kofi (C-022), Sam answers him from his own phone.
  'conversation-kofi-twice': {
    from: 'sam',
    body: "Kofi, I'm so sorry. I'm refunding the extra charge now, and I'll write once it's done.\n\nSam",
  },
};

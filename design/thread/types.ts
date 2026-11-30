// The thread's shapes, shared by `Timeline` and `MessageBubble` (design/components/).
import type { ReactNode } from 'react';
import type { Channel } from '../components/ConversationRow.tsx';
import type { FacePerson } from '../components/Face.tsx';

export type { Channel };

/** How a message is drawn: an open mail block or a folded line (a computer), or a bubble (a phone). */
export type MessageShape = 'mail' | 'folded' | 'bubble';

export interface MessageBubbleProps {
  /** Who wrote it: a face and a name. */
  who?: FacePerson;
  /** `in` came from the person; `out` was sent by the team or Reach. */
  direction: 'in' | 'out';
  /** The words: an email body, a text, or a voicemail's transcript. */
  body: string;
  /** When, formatted with `Intl`. */
  time: string;
  channel?: Channel;
  /** "Email", "Text" or "Voicemail", through `t()`: said for a text or a voicemail. */
  channelLabel?: string;
  /** Who it went to ("to maya@"), under the name in a mail block. */
  to?: string;
  /** Email only: the subject line. */
  subject?: string;
  /**
   * The mail as the app drew it (cleaned HTML, folded history, attachments: `MailBody`), in place
   * of `body`. On a phone it is given only for mail with pictures or laid-out blocks (a newsletter),
   * which takes the whole width, as a letter does, never a bubble.
   */
  content?: ReactNode;
  /** On a phone, one line over such a mail, outside its card: the pictures that wait. */
  above?: ReactNode;
  /**
   * On a phone, a caption under the bubble for what it can't say itself: "Sent by Sam as Maya",
   * "Cc Sam Okafor".
   */
  said?: string;
  /**
   * On a phone, what a plain mail carries under its bubble, on its own side: the history it
   * repeats as a caption, and its files as rows. A plain mail stays a bubble; only mail with
   * pictures or laid-out blocks takes the full width (`content`).
   */
  under?: ReactNode;
  /** A computer's newest mail block: its quiet tools at the end of its head (Reply all, Forward). */
  tools?: ReactNode;
  /** Voicemail only: its length, formatted by the caller. */
  duration?: string;
  /** The line it came in on or went out from ("Sales line"), through `t()`. */
  line?: string;
  /** Voicemail only: a short summary of what was said, above the transcript. */
  summary?: string;
  /** Left out: a bubble on a phone, a mail block on a computer. */
  shape?: MessageShape;
  /** A bubble that ends its group: it shows the face and the tail. */
  last?: boolean;
  /** A folded line opens with a tap. */
  onPress?: () => void;
}

/** How sure the AI is, as a look: the words come from the caller. */
export type Confidence = 'high' | 'medium' | 'low';

/**
 * One thing that happened. A message is a `MessageBubble`; a note is the team's card; "Sam is
 * replying" is live dots and words; the rest (a call, an event, a stage change, what the AI did,
 * who holds it, a day) are one quiet line with a glyph. Every word is the caller's.
 */
export type TimelineItem =
  | ({
      kind: 'message';
      id: string;
      open?: boolean;
      /** Its day: bubbles on different days never share a group, so each day shows its time. */
      day?: string;
    } & MessageBubbleProps)
  | {
      kind: 'note';
      id: string;
      who: FacePerson;
      /** A teammate by first name ("Sam"), as the rail says them; else `who.name`. */
      name?: string;
      body: string;
      /** The clock time when the stamp above already says the day ("8:10 AM"). */
      time: string;
    }
  | { kind: 'replying'; id: string; who: FacePerson; label: string }
  | { kind: 'call'; id: string; label: string; detail?: string; channelLabel: string; time: string }
  | { kind: 'event'; id: string; label: string; time: string }
  | { kind: 'stage'; id: string; label: string; time: string }
  | {
      kind: 'ai';
      id: string;
      label: string;
      detail: string;
      confidenceLabel: string;
      confidence: Confidence;
      time: string;
    }
  | { kind: 'holder'; id: string; label: string; who?: FacePerson }
  | { kind: 'day'; id: string; label: string };

/** The words of the timeline's own states, through the caller's `t()`. */
export interface TimelineWords {
  /** On every note: "Only the team sees this". */
  private: string;
  loading: string;
  loadingBody: string;
  emptyTitle: string;
  emptyBody: string;
  errorTitle: string;
  errorBody: string;
  retry: string;
}

export interface TimelineProps {
  items: readonly TimelineItem[];
  /** `mail` (a computer: mail blocks, older ones folded) or `chat` (a phone: bubbles). */
  layout?: 'mail' | 'chat';
  status?: 'ready' | 'loading' | 'empty' | 'error';
  words: TimelineWords;
  onRetry?: () => void;
  /** A long thread shows the latest and keeps the rest a tap away ("Show earlier"). */
  earlierLabel?: string;
  onEarlier?: () => void;
}

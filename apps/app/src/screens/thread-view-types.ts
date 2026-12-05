/**
 * A thread's view props (C-020, C-021, C-114, C-116, C-023, C-111, C-112), `/inbox/[id]`: its
 * timeline, who holds it and who may do what, what it answers, a reminder back, a person who asked
 * not to be emailed, Spam, a forward's first conversation, reply all and forward, the file open,
 * and the composer.
 */
import type { FacePerson } from '../../../../design/components/Face.tsx';
import type {
  FileView,
  Holding,
  InboxLoad,
  MailActions,
  ThreadComposerProps,
  ThreadEntry,
  ThreadPerson,
} from './inbox-types.ts';
import type { ReplySheetChoices } from './reply-types.ts';
import type { ThreadRole } from './ThreadLines.tsx';
import type { ThreadAiProps } from './thread-ai-types.ts';
import type { WriteChoice } from './write-types.ts';

/** What opens over a thread: its menu, snooze, the reminder, Cc and Bcc, a file, Send later. */
export type ThreadSheetKey = 'menu' | 'snooze' | 'remind' | 'copies' | 'attach' | 'later' | null;

export interface ThreadViewProps extends InboxLoad, ReplySheetChoices {
  subject: string;
  person: ThreadPerson;
  /** The address it came to ("hello@"): a reply goes from here. */
  address: string;
  entries: readonly ThreadEntry[];
  /** How many older emails a long thread keeps folded away, until she asks. */
  earlier?: number;
  /** A teammate writing back now. */
  replying?: FacePerson & { first: string };
  holding: Holding;
  role: ThreadRole;
  raced?: boolean;
  denied?: boolean;
  /** The teammate "Hand to" hands to, by first name; none for mail to her own address. */
  handTo?: string;
  /** It came to a teammate's own address: theirs, by first name, and nobody else's to hold. */
  own?: string;
  /** It answers an update: its name, which opens the update's results (C-023). */
  replyingTo?: string;
  /** Her reminder came back: nobody replied since this day (C-116). */
  noReplySince?: string;
  /** They asked not to be emailed: since when, and a channel they did agree to, if any. */
  optOut?: { on: string; agreed?: string };
  /** The provider filed it as spam (C-112): said first, with "Not spam". */
  spam?: boolean;
  /**
   * One email her product sent, and nobody has replied (C-137): nobody holds it, so it has no
   * holder bar, no Done and no Reply box until someone replies.
   */
  fromProduct?: boolean;
  /** It began as a forward: the first conversation's subject, which opens it (C-111). */
  forwardedFrom?: string;
  /** Others on the newest email, by name: Reply all answers them too (C-111). */
  others?: string;
  replyAll?: boolean;
  /** The file open in the app's viewer (C-112). */
  file?: FileView;
  composer: ThreadComposerProps;
  /** What the AI sorted, suggested and drafted (C-022); none for a watcher. */
  ai?: ThreadAiProps;
  sheet: ThreadSheetKey;
  snoozeOptions: readonly { id: string; label: string }[];
  /** "Remind me if no reply": its choices and dates, formatted (C-116). */
  remindChoices: readonly WriteChoice[];
  remindDates: readonly WriteChoice[];
  mail: MailActions;
  onBack: () => void;
  onEarlier: () => void;
  onHold: () => void;
  onTake: () => void;
  onHand: () => void;
  onDone: () => void;
  onSheet: (sheet: ThreadSheetKey) => void;
  onSnooze: (id: string) => void;
  onUpdate: () => void;
  onCancelReminder: () => void;
  onRemind: (at: string | null) => void;
  onNotSpam: () => void;
  onForwardedFrom: () => void;
  onReplyAll: () => void;
  onForward: () => void;
  onFileClose: () => void;
}

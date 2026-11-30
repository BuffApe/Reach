/**
 * What the AI says on a thread (C-022), `/inbox/[id]`: what it sorted the mail as, how sure, why
 * and what that cost; who it is for and a kind for a new person, as questions with Yes and No;
 * the mail it filed; its draft, which goes only by her own Send; and how it is (off, writing,
 * failed). Every kind is Suggest until the dial (C-075).
 */
import type { DraftConfidence } from '../../../../design/components/DraftCard.tsx';

export type AiSure = DraftConfidence;

export interface ThreadAiProps {
  /** `off` until she teaches it her business; `drafting` while a draft is on its way. */
  status: 'on' | 'off' | 'drafting' | 'failed';
  /**
   * The owner switched it off (C-032): who, and when ("8:20 AM"). What it did stays on the thread,
   * its waiting draft included; nothing new is sorted, drafted or asked.
   */
  switchedOff?: { name: string; time: string };
  /** What it decided the mail is: one of the fixed kinds, unless it is not sure. */
  sort?: {
    kind: string;
    sure: AiSure;
    why: string;
    open: boolean;
    /** Filed quietly: a notification or spam, out of the views. Nobody replies to it. */
    filed: boolean;
    /** What sorting it (and drafting, when there is a draft) cost, formatted: "$0.01". */
    cost: string;
    drafted: boolean;
    /**
     * Its kind's dial (C-075), by name and setting; Off, it offers no draft. Ask first (`ask`), its
     * one tap sends, so the thread says so before the button.
     */
    dial?: { label: string; setting: string; off: boolean; ask?: boolean };
  };
  /** Who it thinks the mail is for: her ("me") or a teammate, by first name. */
  forMate?: { name: string; me: boolean; why: string };
  /** A kind for someone still New (C-115), asked instead of said, until she answers. */
  kind?: { name: string; kind: string; sure: AiSure; why: string };
  /**
   * Its draft, on Suggest as every kind is until the dial (C-075): "Use this draft" puts it in her
   * reply, and only her Send sends it. `answered`: a teammate replied first, so it says so. `held`:
   * a teammate holds the mail, so it says who, quietly, with no draft to use (never her accent).
   */
  draft?: {
    state: 'ready' | 'unsure' | 'used' | 'drafting' | 'answered' | 'held';
    body?: string;
    sure: AiSure;
    why?: string;
    /** Who it goes to, by first name. */
    to: string;
    /** What it sorted the mail as, when its caption says more ("angry", "billing"). */
    kind?: string;
    /** The teammate who answered first, and when: "Sam answered Kofi 1 minute ago". */
    answered?: { name: string; when: string };
    /** The teammate who holds the mail, by first name: "Sam has it now." */
    holder?: string;
    /** A reminder came due with no reply: it wrote the nudge (C-116). Not an answer to keep. */
    followUp: boolean;
    remembered: boolean;
    /** Its kind is on Ask first (C-075): a finished reply, and her one tap sends it ("Send to Tomas"). */
    ask?: boolean;
  };
  /** Her reply went from its draft: kept for next time, or not yet. */
  sent?: {
    remembered: boolean;
    /** Keeping an answer is not on Off (C-075): "Remember this answer" is offered. Absent reads as offered. */
    offered?: boolean;
  };
  onWhy: () => void;
  /** Suggest: the draft goes into her reply, and she sends it. */
  onUse: () => void;
  /** Ask first: her one tap sends the draft as her reply. */
  onSend?: () => void;
  /** Opens its kind's dial on More › The AI. */
  onDial?: () => void;
  onUnuse: () => void;
  /** Edit first: the words go into her reply, and the card goes. */
  onEdit: () => void;
  onDismiss: () => void;
  /** Not sure: she writes it herself. */
  onWrite: () => void;
  onRemember: () => void;
  onFor: (yes: boolean) => void;
  onKind: (yes: boolean) => void;
  onUnfile: () => void;
  onTeach: () => void;
  onRetry: () => void;
}

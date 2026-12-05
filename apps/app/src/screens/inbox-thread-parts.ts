/**
 * What one conversation's props carry that never changes with the conversation (C-020): a handler that
 * does nothing yet, the most one email carries, and the composer's copies while Cc and Bcc wait for
 * their change.
 */
import type { ThreadComposerProps } from './inbox-types.ts';
import type { Work } from './write-work.ts';

/** What a forward needs of the conversation it sends on: whose email, of which day, with how many files. */
export type Forwarding = { name: string; day: string; files: number };

/** What the layout does for a thread that goes beyond it: open a forward, open another conversation. */
export interface ThreadGoes {
  onForward: (work: Work, forwarding: Forwarding) => void;
  onOpen: (id: string) => void;
  /** "See all" beside the thread (C-145): the person's own page. */
  onPerson?: (personId: string) => void;
  /** "Teach it": what Reach knows, where the AI learns. */
  onTeach?: () => void;
  /** "See the dial" (C-075): the dial of the kind this mail follows, on More › The AI. */
  onDial?: (kind: string) => void;
}

export const noop = () => undefined;

/** The most one email carries, formatted ("25 MB"): the gate row's words use it. */
export const limitOf = (locale: string) =>
  new Intl.NumberFormat(locale, { style: 'unit', unit: 'megabyte' }).format(25);

/** No one in Cc or Bcc, and nothing to type: the composer hides those controls until they work. */
export const NO_COPIES: ThreadComposerProps['copies'] = {
  cc: [],
  bcc: [],
  field: 'cc',
  typed: '',
  suggestions: [],
  onField: noop,
  onType: noop,
  onAdd: noop,
  onRemove: noop,
};

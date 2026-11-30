/**
 * The AI's dial (C-075), in More › The AI: a setting for each kind of decision, kept with the
 * inbox's AI because every step of it reads them (`knowledge.dial.get`); the one whose dial is
 * open; and a move that didn't save. Only the owner moves a dial or opens one (Q9), and only
 * online. A mail flagged as about the law or a child takes that kind's locked dial. Pure.
 */
import type { DialSetting } from '../design/components/Dial.tsx';
import { cautiousStart, choosable, type DialKind, type DialRec } from './data/ai-dial.ts';
import type { Mate } from './data/inbox.ts';
import type { AiFlag, SortKind } from './data/inbox-ai.ts';
import type { Inbox } from './inbox-store.ts';

export interface AiDial {
  /** The kind whose dial is open, in a sheet. */
  open: DialKind | null;
  /** A move that didn't save: the dial stays where it was, and says so. */
  failed: { kind: DialKind; setting: DialSetting } | null;
}

export const noDial: AiDial = { open: null, failed: null };

export type DialAction =
  | { type: 'ai-dial-open'; kind: DialKind }
  | { type: 'ai-dial-close' }
  | { type: 'ai-dial-set'; kind: DialKind; setting: DialSetting }
  | { type: 'ai-dial-failed'; kind: DialKind; setting: DialSetting }
  | { type: 'ai-dial-gone' };

export const isDial = (a: { type: string }): a is DialAction => a.type.startsWith('ai-dial-');

/** The workspace's dials: as she set them, or the cautious start. */
export const dialsOf = (b: Inbox): readonly DialRec[] => b.ai.dials ?? cautiousStart;

/** The setting a kind has now. */
export const settingOf = (dials: readonly DialRec[], kind: DialKind): DialSetting =>
  dials.find((x) => x.kind === kind)?.setting ?? 'suggest';

/** The dial that governs one mail: a flag (a child, then the law) wins over its kind. */
export const kindOfMail = (kind: SortKind, flags: readonly AiFlag[] = []): DialKind =>
  flags.includes('minor') ? 'minor' : flags.includes('legal') ? 'legal' : kind;

/** Who may change the dials now: the owner, online. */
export interface Mover {
  me: Mate | null;
  now: string;
}

/** The dials after a move, and the dial's state; `undefined` when the move changes nothing. */
export function moved(
  dials: readonly DialRec[],
  a: Extract<DialAction, { type: 'ai-dial-set' }>,
  by: Mover,
): readonly DialRec[] | undefined {
  if (!by.me || !choosable(a.kind).includes(a.setting)) return undefined;
  return dials.map((x) =>
    x.kind === a.kind ? { ...x, setting: a.setting, changedBy: by.me, changedAt: by.now } : x,
  );
}

/** The dial's own state: open, closed, a move that didn't save. A move itself is `moved`. */
export function reduceDial(d: AiDial, a: DialAction, may: boolean): AiDial {
  switch (a.type) {
    case 'ai-dial-open':
      // Anyone but the owner, or offline, reads the list; no dial opens.
      return may ? { ...d, open: a.kind, failed: null } : d;
    case 'ai-dial-close':
      return { ...d, open: null };
    case 'ai-dial-set':
      return { ...d, failed: null };
    case 'ai-dial-failed':
      return { ...d, failed: { kind: a.kind, setting: a.setting } };
    case 'ai-dial-gone':
      return { ...d, failed: null };
  }
}

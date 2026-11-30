/**
 * The AI's dial for each kind of decision (C-075, `knowledge_dial`), as a workspace starts: the
 * cautious start. Spam and automated notifications are filed quietly (Alone, which for filing sends
 * nothing); every reply is Suggest; remembering an answer is Suggest. Money, angry mail, press, the
 * law and anything about a child are locked: they stay with a person, a draft at most. A mail the
 * sort flags as about the law or a child takes that kind's dial whatever its own kind is. Every
 * dial shows its four settings; in the first release nothing goes Alone but filing. Made up, never
 * real.
 */
import type { DialSetting } from '../../design/components/Dial.tsx';
import type { Mate } from './inbox.ts';
import { workspace } from './maya.ts';

/** The kinds of decision, in the order the screen lists them. */
export const DIAL_KINDS = [
  'spam',
  'notification',
  'sales-lead',
  'support',
  'candidate',
  'personal',
  'billing',
  'angry',
  'press',
  'legal',
  'minor',
  'remember',
] as const;
export type DialKind = (typeof DIAL_KINDS)[number];

/** How the screen groups them: filing mail, replies, the locked ones, and remembering answers. */
export type DialGroup = 'sort' | 'reply' | 'locked' | 'memory';

/** Stays with a person whatever the dial: a draft at most, and a person sends it (Q9). */
export const LOCKED: readonly DialKind[] = ['billing', 'angry', 'press', 'legal', 'minor'];

export const groupOf = (kind: DialKind): DialGroup =>
  kind === 'spam' || kind === 'notification'
    ? 'sort'
    : kind === 'remember'
      ? 'memory'
      : LOCKED.includes(kind)
        ? 'locked'
        : 'reply';

/** One `knowledge_dial` row: the kind, its setting, locked, how sure for Alone, and who moved it. */
export interface DialRec {
  id: string;
  /** The workspace's key. */
  workspace: string;
  kind: DialKind;
  setting: DialSetting;
  locked: boolean;
  /** Below this, Alone suggests instead (C-076); 0 to 1. */
  threshold: number;
  /** Who moved it last, and when; nobody for the cautious start. */
  changedBy: Mate | null;
  changedAt: string | null;
}

export const SETTINGS: readonly DialSetting[] = ['off', 'suggest', 'ask', 'alone'];

/**
 * What a kind may be set to now. Filing goes to Alone; a reply or an answer to keep stops at Ask
 * first until Alone comes (C-076); a locked kind stops at Suggest, so a person writes the last word.
 */
export const choosable = (kind: DialKind): readonly DialSetting[] => {
  const group = groupOf(kind);
  if (group === 'sort') return SETTINGS;
  return group === 'locked' ? ['off', 'suggest'] : ['off', 'suggest', 'ask'];
};

/** Why a setting can't be chosen: it comes later, or the kind is locked. */
export const blockedOf = (kind: DialKind, setting: DialSetting): 'later' | 'locked' | undefined =>
  choosable(kind).includes(setting) ? undefined : groupOf(kind) === 'locked' ? 'locked' : 'later';

export const cautiousStart: readonly DialRec[] = DIAL_KINDS.map((kind, i) => ({
  id: `01928c6e-7000-7000-8000-000000000${(700 + i).toString()}`,
  workspace: workspace.id,
  kind,
  setting: groupOf(kind) === 'sort' ? 'alone' : 'suggest',
  locked: LOCKED.includes(kind),
  threshold: 0.9,
  changedBy: null,
  changedAt: null,
}));

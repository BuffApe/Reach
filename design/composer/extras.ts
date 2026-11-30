import type { IconName } from '@buffcore/ui';
import type { ComposerProps } from './types.ts';

/** One of what a mail can take beyond its words: a file, a later time, the reminder. */
export interface Extra {
  key: 'attach' | 'later' | 'remind';
  icon: IconName;
  label: string;
  onPress: () => void;
}

/** What this mail can take beyond its words, in order; none for a note. */
export function extrasOf(p: ComposerProps): Extra[] {
  if (p.mode === 'note') return [];
  const all: (Extra | null)[] = [
    p.onAttach ? { key: 'attach', icon: 'plus', label: p.words.attach, onPress: p.onAttach } : null,
    p.onLater ? { key: 'later', icon: 'clock', label: p.words.later, onPress: p.onLater } : null,
    p.onRemind
      ? { key: 'remind', icon: 'bell', label: p.words.remind ?? '', onPress: p.onRemind }
      : null,
  ];
  return all.filter((x): x is Extra => x !== null);
}

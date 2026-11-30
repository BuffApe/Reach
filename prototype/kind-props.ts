/**
 * A person's kind as the screens show it (C-115): its word, the picker's kinds, the AI's suggestion
 * and the Undo on their screen; the chips on People; the kinds the inbox can show alone.
 */
import type { PersonKind } from '../apps/app/src/screens/KindPicker.tsx';
import { KINDS, type KindOrNew } from './data/kinds.ts';
import { type Person, tags } from './data/people.ts';
import { type Kinds, kindNow, suggestionFor } from './kinds-store.ts';
import type { Common } from './screen-common.ts';

/** Every kind and New last, the order the chips and the inbox's menu list them. */
const ORDER: readonly KindOrNew[] = [...KINDS, 'new'];

export const kindWord = (c: Common, k: KindOrNew) => c.t(`app.kind.${k}`);

/** A sender's kind in words, or none when they aren't one of her people. */
export function kindOfName(c: Common, name: string): string | undefined {
  const k = c.kindOf(name);
  return k ? kindWord(c, k) : undefined;
}

/** The kind on a person's screen: its chip, every kind to pick, the suggestion, the change made. */
export function personKindOf(k: Kinds, id: string, c: Common): PersonKind {
  const now = kindNow(k, id);
  const s = suggestionFor(k, id);
  return {
    id: now,
    label: kindWord(c, now),
    options: KINDS.map((x) => ({ id: x, label: kindWord(c, x) })),
    picking: k.picking,
    suggestion: s ? { id: s.id, kind: s.kind, label: kindWord(c, s.kind), why: s.why } : undefined,
    changed: k.last?.id === id ? kindWord(c, k.last.now) : undefined,
  };
}

/** People's chips: everyone, each kind someone has (New last), then the tags. */
export function peopleChips(list: readonly Person[], k: Kinds, c: Common) {
  const have = new Set(list.map((p) => kindNow(k, p.id)));
  return [
    { id: 'all', label: c.t('app.people.tagAll') },
    ...ORDER.filter((x) => have.has(x)).map((x) => ({
      id: `kind:${x}`,
      label: c.t(`app.kinds.${x}`),
    })),
    ...tags.map((x) => ({ id: `tag:${x}`, label: x })),
  ];
}

/** Is a person in the chip she chose: a kind, or a tag? */
export function inChip(p: Person, chip: string | null, k: Kinds): boolean {
  if (!chip) return true;
  if (chip.startsWith('kind:')) return kindNow(k, p.id) === chip.slice('kind:'.length);
  return p.tags.includes(chip.startsWith('tag:') ? chip.slice('tag:'.length) : chip);
}

/** The kinds of the people she talks to, for the inbox's menu: only those someone is. */
export function inboxKinds(names: readonly string[], c: Common) {
  const have = new Set(names.map((n) => c.kindOf(n)));
  return ORDER.filter((x) => have.has(x)).map((x) => ({ id: x, label: kindWord(c, x) }));
}

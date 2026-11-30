/**
 * Kinds (C-115): what a member picked for a person over what the import set, the AI's suggestions
 * turned down, the picker open on a person, and the last change for its Undo. A kind only sorts
 * people: nobody is reached, and consent stays as it was. Pure like the rest.
 */
import { type Kind, type KindOrNew, kindSuggestions } from './data/kinds.ts';
import { everyone } from './data/roster.ts';

export interface Kinds {
  /** What a member picked, by person id; New again when an Undo takes a first kind back. */
  chosen: Readonly<Record<string, KindOrNew>>;
  /** The AI's suggestions a member turned down, by id: they don't come back. */
  declined: readonly string[];
  /** The kinds are open on the person shown, to pick one. */
  picking: boolean;
  /** The change just made, so its toast can take it back. */
  last: { id: string; was: KindOrNew; now: Kind } | null;
}

export const noKinds: Kinds = { chosen: {}, declined: [], picking: false, last: null };

export type KindsAction =
  | { type: 'kinds-pick'; open: boolean }
  | { type: 'kinds-set'; id: string; kind: Kind }
  | { type: 'kinds-decline'; id: string }
  | { type: 'kinds-undo' };

const byId = new Map(everyone.map((p) => [p.id, p]));
const byName = new Map(everyone.map((p) => [p.name, p]));

/** A person's kind now: what a member picked, else what the import set, else New. */
export const kindNow = (k: Kinds, id: string): KindOrNew =>
  k.chosen[id] ?? byId.get(id)?.kind ?? 'new';

/** By name, as the inbox knows a sender: none for one who isn't her person (a newsletter, PayPal). */
export function kindByName(k: Kinds, name: string): KindOrNew | undefined {
  const p = byName.get(name);
  return p ? kindNow(k, p.id) : undefined;
}

/** The AI's suggestion waiting on someone: only while they are New and nobody turned it down. */
export const suggestionFor = (k: Kinds, id: string) =>
  kindNow(k, id) === 'new'
    ? kindSuggestions.find((s) => s.person === id && !k.declined.includes(s.id))
    : undefined;

/** Offline nothing changes: the picker doesn't open, and a kind is neither set nor turned down. */
export function reduceKinds(k: Kinds, a: KindsAction, offline: boolean): Kinds {
  if (offline) return { ...k, picking: false };
  switch (a.type) {
    case 'kinds-pick':
      return { ...k, picking: a.open };
    case 'kinds-set': {
      const was = kindNow(k, a.id);
      if (was === a.kind) return { ...k, picking: false };
      const chosen = { ...k.chosen, [a.id]: a.kind };
      return { ...k, chosen, picking: false, last: { id: a.id, was, now: a.kind } };
    }
    case 'kinds-decline':
      return k.declined.includes(a.id) ? k : { ...k, declined: [...k.declined, a.id] };
    case 'kinds-undo':
      return k.last ? { ...k, chosen: { ...k.chosen, [k.last.id]: k.last.was }, last: null } : k;
  }
}

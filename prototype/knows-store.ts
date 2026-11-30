/**
 * What Reach knows (C-030), a slice of the prototype's store: what it learned from her website,
 * what she added (a document, a fact in a sentence), what she changed, and what she just erased
 * (it can be brought back for a few seconds). Pure like the rest.
 */
import { firstItems, type Item, lastDraft, sampleDocument } from './data/knows.ts';
import type { Profile, Screen } from './store.ts';

export interface Knows {
  /** What she added, oldest first. */
  added: readonly Item[];
  /** Her own words for an item, by id. */
  edited: Readonly<Record<string, string>>;
  /** Erased for good, unless she takes it back in time. */
  gone: readonly string[];
  /** The item open now. */
  selected: string | null;
  /** The words she is typing over an item's, or null when she isn't editing. */
  draft: string | null;
  /** The fact she is writing. */
  fact: string;
  /** The item just erased: its Undo is on screen. */
  undo: string | null;
}

export const noKnows: Knows = {
  added: [],
  edited: {},
  gone: [],
  selected: null,
  draft: null,
  fact: '',
  undo: null,
};

export type KnowsAction =
  | { type: 'knows-open'; id: string }
  | { type: 'knows-edit' }
  | { type: 'knows-draft'; text: string }
  | { type: 'knows-save' }
  | { type: 'knows-cancel' }
  | { type: 'knows-erase' }
  | { type: 'knows-undo' }
  | { type: 'knows-dismiss' }
  | { type: 'knows-fact-open' }
  | { type: 'knows-fact'; text: string }
  | { type: 'knows-fact-save' }
  | { type: 'knows-document' };

const NOW = '2026-11-17T10:00:00Z';

/** What Reach knows now: what the site gave, then what she added, her words over any she changed. */
export function itemsOf(k: Knows, profile: Profile | null): Item[] {
  const first = profile ? firstItems(profile) : [];
  return [...first, ...k.added]
    .filter((x) => !k.gone.includes(x.id))
    .map((x) => (k.edited[x.id] === undefined ? x : { ...x, text: k.edited[x.id] ?? x.text }));
}

/** The items the last draft used that are still known, in the order it used them. */
export function usedLast(items: readonly Item[]): Item[] {
  return lastDraft.used.flatMap((id) => items.filter((x) => x.id === id));
}

export function reduceKnows(k: Knows, a: KnowsAction, items: readonly Item[]): Knows {
  const open = items.find((x) => x.id === k.selected);
  switch (a.type) {
    case 'knows-open':
      return { ...k, selected: a.id, draft: null, undo: null };
    case 'knows-edit':
      return open ? { ...k, draft: open.text } : k;
    case 'knows-draft':
      return k.draft === null ? k : { ...k, draft: a.text };
    case 'knows-save': {
      const text = (k.draft ?? '').trim();
      if (!open || text === '') return k;
      return { ...k, edited: { ...k.edited, [open.id]: text }, draft: null };
    }
    case 'knows-cancel':
      return { ...k, draft: null };
    case 'knows-erase':
      return open ? { ...k, gone: [...k.gone, open.id], undo: open.id, draft: null } : k;
    case 'knows-undo':
      return k.undo === null
        ? k
        : { ...k, gone: k.gone.filter((id) => id !== k.undo), selected: k.undo, undo: null };
    case 'knows-dismiss':
      return { ...k, undo: null };
    case 'knows-fact-open':
      return { ...k, fact: '', undo: null };
    case 'knows-fact':
      return { ...k, fact: a.text };
    case 'knows-fact-save': {
      const text = k.fact.trim();
      if (text === '') return k;
      const item: Item = {
        id: `fact-${k.added.length + 1}`,
        kind: 'fact',
        title: '',
        text,
        source: 'sentence',
        detail: '',
        at: NOW,
      };
      return { ...k, added: [...k.added, item], fact: '', selected: item.id };
    }
    case 'knows-document':
      return k.added.some((x) => x.id === sampleDocument.id) || k.gone.includes(sampleDocument.id)
        ? { ...k, gone: k.gone.filter((id) => id !== sampleDocument.id), undo: null }
        : { ...k, added: [...k.added, sampleDocument], undo: null };
  }
}

/** The screen an action lands on: an item opens it; a fact or a document lands on the list or the item. */
export function knowsScreen(a: KnowsAction, k: Knows): Screen | undefined {
  switch (a.type) {
    case 'knows-open':
      return 'knows-item';
    case 'knows-fact-open':
      return 'knows-fact';
    case 'knows-fact-save':
      return k.fact.trim() === '' ? undefined : 'knows-item';
    case 'knows-document':
    case 'knows-erase':
    case 'knows-undo':
      return a.type === 'knows-undo' ? 'knows-item' : 'knows';
    default:
      return undefined;
  }
}

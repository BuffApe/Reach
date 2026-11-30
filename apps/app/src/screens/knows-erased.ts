import { useSyncExternalStore } from 'react';

/** What `knowledge` is asked to remember again when she takes an erase back. */
export interface Again {
  type: 'document';
  kind: 'website' | 'price' | 'policy' | 'tone' | 'file' | 'fact';
  title: string;
  text: string;
  source: string;
}

/**
 * What she just erased, for the few seconds Undo is offered (C-030). It is already gone: Undo keeps
 * the words, and puts them back as a new thing. It lives here, not on a screen, because she erases
 * on one screen (the item) and the list she lands on offers the Undo.
 */
export interface Erased {
  /** Tells one erase from the next, so each gets its own few seconds. */
  id: string;
  label: string;
  again: Again;
}

let current: Erased | null = null;
let count = 0;
const listeners = new Set<() => void>();

/** Offer Undo for this, or stop offering it (null). */
export function setErased(next: { label: string; again: Again } | null) {
  count += 1;
  current = next ? { id: `erased-${count}`, ...next } : null;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useErased = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

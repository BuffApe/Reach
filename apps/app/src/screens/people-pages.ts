import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { audience, KINDS_OR_NEW } from 'contacts-extension/contract';
import { useEffect, useRef, useState } from 'react';

/** One person as the list reads them. */
export type Listed = RouteOutput<typeof audience>['items'][number];

/** The most people one call gives. */
const PAGE = 100;

/**
 * What a chip asks for: everyone ("all"), one kind (`kind:investor`, or `kind:new` for people nobody
 * has sorted) or one tag (`tag:paying`).
 */
export function queryOfChip(
  chip: string,
): { kind: (typeof KINDS_OR_NEW)[number] } | { tag: string } | Record<string, never> {
  const kind = KINDS_OR_NEW.find((id) => chip === `kind:${id}`);
  if (kind) return { kind };
  if (chip.startsWith('tag:')) return { tag: chip.slice('tag:'.length) };
  return {};
}

/**
 * Everyone who matches a search and a chip, a hundred at a time: each page is asked for as soon as
 * the one before it has arrived, so the list fills in from the newest and a business with three
 * hundred people sees all three hundred, with no control to press. What is on screen stays until the
 * first page of a new search is there. `version` is how many people there are: when it changes (a
 * merge, an undo, someone new), the list starts over so it never shows what is gone. Nothing is
 * asked until `version` is known.
 */
export function useEveryone(q: string, chip: string, version: number | undefined) {
  const { api } = useShell();
  const client = useRef(api);
  client.current = api;
  const [again, setAgain] = useState(0);
  const [state, setState] = useState<{ items: Listed[]; load: 'loading' | 'ready' | 'error' }>({
    items: [],
    load: 'loading',
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `version` and `again` only restart the load
  useEffect(() => {
    if (version === undefined) return;
    let live = true;
    (async () => {
      const items: Listed[] = [];
      let cursor: string | undefined;
      try {
        do {
          const page = await client.current.call(audience, {
            query: {
              limit: PAGE,
              ...(cursor ? { cursor } : {}),
              ...(q ? { q } : {}),
              ...queryOfChip(chip),
            },
          });
          if (!live) return;
          items.push(...page.items);
          cursor = page.nextCursor ?? undefined;
          setState({ items: [...items], load: 'ready' });
        } while (cursor);
      } catch {
        if (live) setState((now) => ({ ...now, load: 'error' }));
      }
    })();
    return () => {
      live = false;
    };
  }, [q, chip, version, again]);

  return {
    ...state,
    retry: () => {
      setState((now) => ({ ...now, load: 'loading' }));
      setAgain((n) => n + 1);
    },
  };
}

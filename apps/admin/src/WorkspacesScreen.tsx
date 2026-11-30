import { useAdmin } from '@buffcore/admin-shell';
import { listWorkspaces } from 'reach-extension/contract';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import { type WorkspaceRow, WorkspacesView } from './WorkspacesView.tsx';

/** How many workspaces a page holds, and how long a pause in typing is before the search is asked. */
const PAGE = 50;
const TYPING_MS = 250;

type Answer = z.infer<typeof listWorkspaces.response>;

interface Read {
  rows: WorkspaceRow[];
  total: number;
  readAt: string;
  next: string | null;
  load?: 'loading' | 'error';
  error?: unknown;
}

const none: Read = { rows: [], total: 0, readAt: new Date(0).toISOString(), next: null };

/**
 * The workspaces, read from the route in the order it gives (newest activity first): a search
 * asks the route again rather than filtering the rows already here, so what the list says is what
 * the route did. `more` adds the next page after the last one.
 */
export function useWorkspaceList(query: string) {
  const { api } = useAdmin();
  const [read, setRead] = useState<Read>({ ...none, load: 'loading' });
  // Only the newest question is answered: a slow answer to an old search is dropped.
  const asked = useRef(0);

  const ask = useCallback(
    async (q: string, cursor?: string) => {
      const mine = ++asked.current;
      if (!cursor) setRead((was) => ({ ...was, load: 'loading' }));
      try {
        const answer: Answer = await api.call(listWorkspaces, {
          query: { q, limit: PAGE, ...(cursor ? { cursor } : {}) },
        });
        if (mine !== asked.current) return;
        setRead((was) => ({
          rows: [...(cursor ? was.rows : []), ...answer.items],
          total: answer.total,
          readAt: answer.readAt,
          next: answer.nextCursor,
        }));
      } catch (error) {
        if (mine === asked.current) setRead((was) => ({ ...was, load: 'error', error }));
      }
    },
    [api],
  );

  useEffect(() => {
    const timer = setTimeout(() => void ask(query), TYPING_MS);
    return () => clearTimeout(timer);
  }, [ask, query]);

  return {
    ...read,
    retry: () => void ask(query),
    more: () => read.next && void ask(query, read.next),
  };
}

/** Where a workspace opens: BuffCore's account page, which the Lines and Balance tabs join. */
export const accountPath = (id: string) => `/people/accounts?account=${encodeURIComponent(id)}`;

/** Workspaces on the console (C-128): the list, searched through the route. */
export function WorkspacesScreen() {
  const [query, setQuery] = useState('');
  const list = useWorkspaceList(query);
  return (
    <WorkspacesView
      rows={list.rows}
      total={list.total}
      query={query}
      onSearch={setQuery}
      // BuffCore gives a product no way to move to its account page but the address.
      onOpen={(id) => window.location.assign(accountPath(id))}
      now={list.readAt}
      {...(list.load ? { load: list.load } : {})}
      error={list.error}
      onRetry={list.retry}
      hasMore={list.next !== null}
      onMore={list.more}
    />
  );
}

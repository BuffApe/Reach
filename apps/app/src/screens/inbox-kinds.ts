/**
 * What each sender is to the business (C-115), in the inbox: the kind beside each row, and the one
 * "Kind" chip that shows only one kind. A sender is read from `contacts` by their person ID; someone
 * who is not one of her people has no kind to show. A kind only sorts: nothing here reaches anyone.
 */
import { useShell } from '@buffcore/app-shell';
import { useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { getKinds, KINDS_OR_NEW } from 'contacts-extension/contract';
import { useState } from 'react';
import type { InboxKindFilter } from './InboxKinds.tsx';

/** A kind, or New for a person nobody has sorted yet. */
export type KindId = (typeof KINDS_OR_NEW)[number];

/** The most people one ask names (the server's own limit). */
const ASKED = 100;

/**
 * The kind of each of these conversations' people, as one ask. It answers a kind for someone who is
 * one of her people (New while nobody has sorted them) and nothing for anyone else, or while it loads.
 */
export function useSenderKinds(items: readonly { personId: string | null }[]) {
  const { api } = useShell();
  const ids = [...new Set(items.flatMap((x) => x.personId ?? []))].slice(0, ASKED);
  const read = useRoute(
    api,
    getKinds,
    { query: { ids: ids.join(',') } },
    { enabled: ids.length > 0 },
  );
  const known = new Map((read.data?.items ?? []).map((x) => [x.id, x.kind ?? 'new'] as const));
  return (x: { personId: string | null }): KindId | undefined =>
    x.personId ? known.get(x.personId) : undefined;
}

/**
 * The Kind chip of a place: the kinds somebody in it is (New last), the one chosen and whether its
 * menu is open. Changing place clears it. Sent and Drafts have none (`off`), since they are what the
 * team wrote, not who wrote in.
 */
export function useKindFilter(key: string, present: readonly (KindId | undefined)[], off: boolean) {
  const t = useT();
  const [state, setState] = useState<{ key: string; kind: KindId | null; open: boolean }>({
    key,
    kind: null,
    open: false,
  });
  const here = state.key === key ? state : { key, kind: null, open: false };
  const have = new Set(present);
  if (here.kind) have.add(here.kind);
  const filter: InboxKindFilter | undefined = off
    ? undefined
    : {
        options: KINDS_OR_NEW.filter((id) => have.has(id)).map((id) => ({
          id,
          label: t(`app.kind.${id}`),
        })),
        value: here.kind ?? undefined,
        open: here.open,
      };
  return {
    chosen: here.kind,
    filter,
    onKind: (kind: string | null) =>
      setState({ key, kind: KINDS_OR_NEW.find((id) => id === kind) ?? null, open: false }),
    // A choice closes its menu in the same breath, so this builds on the latest state, not this render's.
    onKindMenu: (open: boolean) =>
      setState((now) => ({ key, kind: now.key === key ? now.kind : null, open })),
  };
}

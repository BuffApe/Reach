/**
 * What the AI sorted each row's mail as (C-022), beside the rows of a place: its kind, "Not sure", what it
 * filed, or "For you?". One ask for the rows read, from `conversations`; none while the AI is off or
 * has not sorted a row, or while it loads, and then a row reads as it always did.
 */
import { useShell } from '@buffcore/app-shell';
import { useRoute } from '@buffcore/sdk/react';
import { listAi, SORTS_ASKED_MAX } from '../../../../packages/conversations/src/ai-contract.ts';
import type { InboxRow } from './inbox-types.ts';

/** The row's sort, for a conversation by ID. */
export function useRowSorts(ids: readonly string[], off: boolean) {
  const { api } = useShell();
  const asked = ids.slice(0, SORTS_ASKED_MAX);
  const read = useRoute(
    api,
    listAi,
    { query: { ids: asked.join(',') } },
    { enabled: !off && asked.length > 0 },
  );
  const known = new Map((read.data?.items ?? []).map((x) => [x.id, x] as const));
  return (id: string): InboxRow['sort'] => {
    const x = known.get(id);
    return x
      ? { kind: x.kind, filed: x.filed, unsure: x.sure === 'low', forYou: x.forYou }
      : undefined;
  };
}

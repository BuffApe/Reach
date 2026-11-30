import type { RouteOutput } from '@buffcore/contracts';
import { ApiCallError, type Client } from '@buffcore/sdk';
import { aiState } from 'knowledge-extension/contract';
import { listAi, SORTS_ASKED_MAX } from '../../../../packages/conversations/src/ai-contract.ts';
import { listRecord } from '../../../../packages/conversations/src/ai-record-contract.ts';
import { FILED_KINDS } from '../../../../packages/conversations/src/ai-vocabulary.ts';
import { list } from '../../../../packages/conversations/src/contract.ts';
import { briefLists, needsMe, waitsTooLong, yesterdayStart } from './brief-rules.ts';
import { type Listed, PAGE } from './inbox-data.ts';

type Page = RouteOutput<typeof list>;
type Sort = RouteOutput<typeof listAi>['items'][number];
type ClientCalls = Pick<Client, 'call'>;

/** Extensions can be absent in some hosts. Other failures still reach Home's retry state. */
async function optional<T>(request: Promise<T>): Promise<T | undefined> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiCallError && error.status === 404) return undefined;
    throw error;
  }
}

async function threadsIn(
  api: ClientCalls,
  view: 'open' | 'mine',
  briefFrom: string,
  signal: AbortSignal,
) {
  let cursor: string | undefined;
  let brief: Page['brief'];
  const items = new Map<string, Listed>();
  do {
    if (signal.aborted) break;
    const request = api.call(list, { query: { view, briefFrom, limit: PAGE, cursor } });
    const page = cursor ? await request : await optional(request);
    brief ??= page?.brief;
    for (const row of page?.items ?? []) items.set(row.id, row);
    cursor = page?.nextCursor ?? undefined;
  } while (cursor);
  return { items: [...items.values()], brief };
}

async function sortsFor(api: ClientCalls, ids: readonly string[], signal: AbortSignal) {
  const sorts = new Map<string, Sort>();
  for (let i = 0; i < ids.length; i += SORTS_ASKED_MAX) {
    if (signal.aborted) break;
    const batch = ids.slice(i, i + SORTS_ASKED_MAX);
    const page = await optional(api.call(listAi, { query: { ids: batch.join(',') } }));
    for (const row of page?.items ?? []) sorts.set(row.id, row);
  }
  return sorts;
}

export function liveBriefLists(
  open: readonly Listed[],
  mine: readonly Listed[],
  sorts: ReadonlyMap<string, Sort>,
  now: number,
  memberId: string,
  canReply: boolean,
) {
  return briefLists(
    open,
    canReply ? mine : [],
    (row) => {
      const sort = sorts.get(row.id);
      const machine = sort ? sort.filed || FILED_KINDS.includes(sort.kind) : false;
      const incoming = row.brief?.mail !== false && row.last?.direction === 'in';
      const at = incoming ? row.last?.at : undefined;
      return waitsTooLong(now, at, machine) ? at : undefined;
    },
    (row) =>
      needsMe({
        asked: sorts.get(row.id)?.forYou === true && row.holder === null,
        reminded: row.noReplySince !== null,
        mentioned: row.brief?.mentioned ?? row.mention !== null,
        mine: row.holder?.memberId === memberId,
        incoming: row.brief?.mail !== false && row.last?.direction === 'in',
      }),
  );
}

/** A complete read to cache together. The record's totals cover the period independently of its rows. */
export async function readBrief(api: ClientCalls, now: number, signal: AbortSignal) {
  const since = yesterdayStart(now).toISOString();
  const [open, mine, record, state] = await Promise.all([
    threadsIn(api, 'open', since, signal),
    threadsIn(api, 'mine', since, signal),
    optional(api.call(listRecord, { query: { weekFrom: since, limit: 1 } })),
    optional(api.call(aiState, {})),
  ]);
  const ids = [...new Set([...open.items, ...mine.items].map(({ id }) => id))];
  const sorts = await sortsFor(api, ids, signal);
  return { open, mine, record, state, sorts, now };
}

export type BriefData = Awaited<ReturnType<typeof readBrief>>;

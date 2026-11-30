import { useAction as askPackage, type Ctx } from '@buffcore/server';
import { z } from 'zod';
import type { Thread } from './entity.ts';
import { type ItemKind, RESTRICTED_KINDS } from './vocabulary.ts';

/** What `contacts` answers for a person: their name, which it may not have. */
const found = z.object({ name: z.string().nullable() });

/**
 * The names of the people these conversations are with, by person ID, asked of `contacts` by key.
 * Without `contacts` (or a person it does not know) there is no name: the row shows the address.
 */
export async function namesOf(
  ctx: Ctx,
  rows: readonly { personId?: string | null }[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const ids = [...new Set(rows.flatMap((row) => row.personId ?? []))];
  for (const id of ids) {
    const asked = await askPackage(ctx, 'contacts.find', { query: { id } });
    if (!('done' in asked)) return names;
    const name = found.safeParse(asked.done).data?.name;
    if (name) names.set(id, name);
  }
  return names;
}

/** A conversation's newest item, as a row shows it: its words, which way it went and when. */
export interface Last {
  body: string;
  direction: 'in' | 'out';
  kind: ItemKind;
  at: string;
}

/**
 * The newest item of each conversation, by conversation ID. A call, or a voicemail's words, shows no
 * words where the caller may not hear it (`hears`), the same as the timeline does.
 */
export async function lastItems(
  ctx: Ctx,
  rows: readonly Thread[],
  hears: (threadId: string) => boolean,
): Promise<Map<string, Last>> {
  if (!rows.length) return new Map();
  const ids = rows.map((row) => row.id);
  const found = await ctx.em.execute<
    {
      thread_id: string;
      kind: ItemKind;
      direction: 'in' | 'out';
      body: string;
      at: Date;
    }[]
  >(
    `select distinct on (thread_id) thread_id, kind, direction, body, at
       from conversations_item
      where thread_id in (${ids.map(() => '?').join(', ')})
      order by thread_id, id desc`,
    ids,
  );
  return new Map(
    found.map((row) => [
      row.thread_id,
      {
        body: RESTRICTED_KINDS.includes(row.kind) && !hears(row.thread_id) ? '' : row.body,
        direction: row.direction,
        kind: row.kind,
        at: new Date(row.at).toISOString(),
      },
    ]),
  );
}

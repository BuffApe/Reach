import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';

/** What `contacts` answers to `contacts.find` for one person asked for by id: their name. */
const found = z.object({ name: z.string().min(1).nullable() });

/**
 * The names `contacts` gives for these people, by id. A person it doesn't name (it isn't there, or
 * doesn't know them, or answers something else) is left out, never an error: knowledge works alone.
 */
export async function namesOf(
  ctx: Ctx,
  ids: readonly (string | null)[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (const id of new Set(ids)) {
    if (!id) continue;
    const answer = await askPackage(ctx, 'contacts.find', { query: { id } });
    if (!('done' in answer)) continue;
    const person = found.safeParse(answer.done);
    if (person.success && person.data.name) names.set(id, person.data.name);
  }
  return names;
}

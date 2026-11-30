import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';

const lineList = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      address: z.string(),
      // Someone's own address (C-113): `ownerId` is its member. Older answers carry neither.
      ownerId: z.string().nullable().optional(),
      personal: z.boolean().optional(),
    }),
  ),
  nextCursor: z.string().nullable(),
});

const PAGE = 100;

/** One of the workspace's lines: its address, and the member whose own address it is (none for a shared one). */
export interface LineInfo {
  address: string;
  personalOwner: string | null;
}

/**
 * The workspace's lines, by line ID, as `channels` lists them, or null when there is no `channels`
 * to ask (or it does not offer its lines): the lines are then unknown.
 */
export async function lineInfoOf(ctx: Ctx): Promise<Map<string, LineInfo> | null> {
  const found = new Map<string, LineInfo>();
  let cursor: string | undefined;
  do {
    const listed = await askPackage(ctx, 'channels.list_lines', {
      query: { limit: PAGE, ...(cursor ? { cursor } : {}) },
    });
    if (!('done' in listed)) return cursor ? found : null;
    const page = lineList.parse(listed.done);
    for (const line of page.items) {
      const personalOwner = line.personal && line.ownerId ? line.ownerId : null;
      found.set(line.id, { address: line.address, personalOwner });
    }
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return found;
}

/**
 * The workspace's lines, by line ID with their addresses, as `channels` lists them, or null when
 * there is no `channels` to ask: the lines are then unknown.
 */
export async function linesOf(ctx: Ctx): Promise<Map<string, string> | null> {
  const info = await lineInfoOf(ctx);
  return info && new Map([...info].map(([id, line]) => [id, line.address]));
}

/**
 * The addresses of the workspace's lines, by line ID. Without `channels` this is empty, so a
 * conversation simply has no address to show for its line.
 */
export async function addressesOf(ctx: Ctx): Promise<Map<string, string>> {
  return (await linesOf(ctx)) ?? new Map();
}

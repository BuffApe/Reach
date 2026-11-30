import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';

const lineList = z.object({
  items: z.array(z.object({ id: z.string(), kind: z.string(), address: z.string() })),
  nextCursor: z.string().nullable(),
});

const PAGE = 100;

/**
 * The workspace's lines, page by page, as `channels` lists them. It yields nothing when `channels`
 * isn't there, so a caller that needs a line asks for one and gets the missing answer there.
 */
export async function* linesOf(ctx: Ctx) {
  let cursor: string | undefined;
  do {
    const listed = await askPackage(ctx, 'channels.list_lines', {
      query: { limit: PAGE, ...(cursor ? { cursor } : {}) },
    });
    if (!('done' in listed)) return;
    const page = lineList.parse(listed.done);
    yield* page.items;
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
}

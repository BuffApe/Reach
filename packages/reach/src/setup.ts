import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';
import { firstEmailOf, supportOf } from './first-email.ts';
import { profileOf } from './site.ts';

/** The one step home offers next. A step comes in with the change that builds it. */
export type SetupStep = 'website' | 'first-email' | 'people' | 'domain';

/** What `contacts` answers to `contacts.audience` with one person asked for: how many are in. */
const audience = z.object({ total: z.number().int().nonnegative() });

/**
 * How many people are in, or null when `contacts` isn't there (or doesn't say): a step that needs
 * a package that isn't there is skipped, never broken.
 */
async function peopleIn(ctx: Ctx): Promise<number | null> {
  const answer = await askPackage(ctx, 'contacts.audience', { query: { limit: 1 } });
  if (!('done' in answer)) return null;
  const counted = audience.safeParse(answer.done);
  return counted.success ? counted.data.total : null;
}

/** What `channels` answers to `channels.list_domains`: each domain and where it stands. */
const domains = z.object({ items: z.array(z.object({ status: z.string() })) });

/**
 * Whether her own domain is ready, or null when `channels` isn't there (or doesn't say): a step
 * that needs a package that isn't there is skipped, never broken.
 */
async function domainReady(ctx: Ctx): Promise<boolean | null> {
  const answer = await askPackage(ctx, 'channels.list_domains', { query: { limit: 100 } });
  if (!('done' in answer)) return null;
  const listed = domains.safeParse(answer.done);
  return listed.success ? listed.data.items.some((domain) => domain.status === 'ready') : null;
}

/** What `flows` offers Home to say about sending (C-016): paused, or an update that could not go out. */
const sending = z.object({
  tile: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.enum(['paused', 'gaveUp']), updateId: z.string() }),
      z.object({ kind: z.literal('paused-by-reach') }),
    ])
    .nullable(),
});

/**
 * The tile `flows` offers Home, asked by key (no import between them), or null when `flows` isn't there (or has
 * nothing to say): Home then says nothing about sending. When Reach's team holds the pause the tile carries where
 * to write to them: the host's setting, which only Reach knows (C-130).
 */
async function sendingTile(ctx: Ctx) {
  const answer = await askPackage(ctx, 'flows.home_tile', {});
  if (!('done' in answer)) return null;
  const read = sending.safeParse(answer.done);
  if (!read.success || !read.data.tile) return null;
  const tile = read.data.tile;
  return tile.kind === 'paused-by-reach' ? { ...tile, support: supportOf(ctx) } : tile;
}

/**
 * What is done and the one next step, from what exists: the site read, the first email sent, people
 * in (when `contacts` is on) and her own domain (when `channels` has one that is ready). The steps
 * run in the order a founder takes them; when none is left to offer, there is no next step.
 */
export async function setupFor(ctx: Ctx, accountId: string) {
  const siteRead = Boolean(await profileOf(ctx, accountId));
  const emailSent = Boolean((await firstEmailOf(ctx, accountId))?.sentAt);
  const people = await peopleIn(ctx);
  const domain = await domainReady(ctx);
  const next: SetupStep | null = !siteRead
    ? 'website'
    : !emailSent
      ? 'first-email'
      : people === 0
        ? 'people'
        : domain === false
          ? 'domain'
          : null;
  return {
    siteRead,
    emailSent,
    peopleCount: people ?? 0,
    domain: domain ? ('ready' as const) : ('none' as const),
    next,
    tile: await sendingTile(ctx),
  };
}

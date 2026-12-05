import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';
import { firstEmailOf, supportOf } from './first-email.ts';
import { profileOf } from './site.ts';

/**
 * The one step home offers next. A step comes in with the change that builds it. `domain-server`: on
 * a server that sends only from its own address, the page that says where her mail goes from (C-144).
 */
export type SetupStep =
  | 'website'
  | 'first-email'
  | 'people'
  | 'domain'
  | 'domain-again'
  | 'domain-server';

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

/** What `channels` answers to `channels.list_domains`: each domain, where it stands, and whether it needs new records. */
const domains = z.object({
  items: z.array(z.object({ status: z.string(), again: z.boolean().optional() })),
});

/**
 * Where her own domain stands: ready, needing new records after the email service changed (C-139),
 * named and not ready yet, none named, or null when `channels` isn't there (or doesn't say): a step
 * that needs a package that isn't there is skipped, never broken.
 */
async function domainState(ctx: Ctx): Promise<'ready' | 'again' | 'named' | 'none' | null> {
  const answer = await askPackage(ctx, 'channels.list_domains', { query: { limit: 100 } });
  if (!('done' in answer)) return null;
  const listed = domains.safeParse(answer.done);
  if (!listed.success) return null;
  const { items } = listed.data;
  if (items.some((domain) => domain.again)) return 'again';
  if (items.some((domain) => domain.status === 'ready')) return 'ready';
  return items.length > 0 ? 'named' : 'none';
}

/** What `channels` answers to `channels.sending_from` (C-144): what the server sends from, when never hers. */
const sendingFrom = z.object({ server: z.object({}).passthrough().nullable() });

/**
 * Whether the email service in use sends only from its own address (Resend, or a mail server), so her
 * mail never goes from hers here (C-144); false when `channels` isn't there or doesn't say.
 */
async function serverSends(ctx: Ctx): Promise<boolean> {
  const answer = await askPackage(ctx, 'channels.sending_from', {});
  if (!('done' in answer)) return false;
  const read = sendingFrom.safeParse(answer.done);
  return read.success && read.data.server !== null;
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
 * Her address step: her own domain, its new records (C-139), or, on a server that sends only from its
 * own address, the page that says so until she has seen it, which naming a domain there is (C-144).
 */
function addressStep(domain: Awaited<ReturnType<typeof domainState>>, server: boolean) {
  if (server) return domain === 'none' ? 'domain-server' : null;
  if (domain === 'none' || domain === 'named') return 'domain';
  return domain === 'again' ? 'domain-again' : null;
}

/** Her address as Home and More say it: hers, its new records, the server's (C-144), or not yet. */
function addressState(domain: Awaited<ReturnType<typeof domainState>>, server: boolean) {
  if (server) return 'server' as const;
  return domain === 'ready' || domain === 'again' ? domain : ('none' as const);
}

/**
 * What is done and the one next step, from what exists: the site read, the first email sent, people
 * in (when `contacts` is on) and her own domain (when `channels` has one that is ready), or where her
 * mail goes from on a server that sends from its own. The steps run in the order a founder takes
 * them; when none is left to offer, there is no next step.
 */
export async function setupFor(ctx: Ctx, accountId: string) {
  const siteRead = Boolean(await profileOf(ctx, accountId));
  const emailSent = Boolean((await firstEmailOf(ctx, accountId))?.sentAt);
  const people = await peopleIn(ctx);
  const domain = await domainState(ctx);
  const server = domain !== null && (await serverSends(ctx));
  const next: SetupStep | null = !siteRead
    ? 'website'
    : !emailSent
      ? 'first-email'
      : people === 0
        ? 'people'
        : domain === null
          ? null
          : addressStep(domain, server);
  return {
    siteRead,
    emailSent,
    peopleCount: people ?? 0,
    domain: addressState(domain, server),
    next,
    tile: await sendingTile(ctx),
  };
}

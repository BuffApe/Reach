import { uuidv7 } from '@buffcore/db';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { domainOf, recordsOf } from './domain-records.ts';
import { toDomain } from './domain-view.ts';
import { type Domain, type DomainRecord, DomainRecordEntity, LineEntity } from './entity.ts';
import { refuse } from './lines.ts';
import { familyOf, providerOf, splitMx } from './mail-provider.ts';
import { sendMessage } from './messages.ts';
import { providersAt } from './receive.ts';
import { recordSourceInUse } from './record-source.ts';
import type { keepProvider } from './split-contract.ts';
import { localOf, routeText } from './split-route.ts';
import { splitStateOf } from './split-view.ts';
import { TEST_LOCAL } from './vocabulary.ts';

/**
 * Keeping Google Workspace, Microsoft 365 or Zoho for some inboxes (C-117). The provider keeps the
 * domain's mail and passes on, server to server, only the addresses she brings here and the test
 * address; nothing at the domain's records changes. The order never bounces mail: the route first, a
 * test mail through it, and freeing up the addresses that come here last. Mail comes in by C-098's
 * path, so what the route brings is placed as any other mail is.
 */

const NONE = {
  state: 'pending',
  since: null,
  found: null,
  family: null,
  route: null,
  test: null,
  sent: null,
  freed: null,
} as const;

const routeOf = (rows: readonly DomainRecord[]) => rows.find((row) => row.purpose === 'route');

/** The domain as it stands, from its rows now. */
const shown = async (ctx: Ctx, domain: Domain) => toDomain(domain, await recordsOf(ctx, domain.id));

/**
 * Ask for the steps, with the addresses that stay at the provider. The route names the others (the
 * lines the domain has, less those kept) and the test address, and points to C-101's one receive
 * host. Asking again starts over, unless it already works: then it stays as it is, since freeing the
 * addresses is not undone by asking.
 */
export async function startSplit(
  ctx: Ctx,
  accountId: string,
  id: string,
  body: z.infer<typeof keepProvider.body>,
  now = new Date(),
) {
  const domain = await domainOf(ctx, accountId, id);
  const source = await recordSourceInUse(ctx);
  if (domain.service !== source.service || !source.receive)
    throw refuse('channels.errors.noReceive');
  const rows = await recordsOf(ctx, domain.id);
  if (rows.some((row) => row.purpose === 'receive')) throw refuse('channels.errors.splitReceiving');
  const current = routeOf(rows);
  if (current?.freed) return toDomain(domain, rows);
  const family = familyOf(providerOf(await providersAt(domain.name)));
  if (!family) throw refuse('channels.errors.splitProvider');
  const lines = await ctx.em.find(
    LineEntity,
    { accountId, kind: 'email', address: { $like: `%@${domain.name}` } },
    { orderBy: { id: 'asc' } },
  );
  const here = lines.map((line) => localOf(line.address));
  const stay = new Set(body.kept.map(localOf));
  const coming = here.filter((local) => !stay.has(local));
  if (coming.length === 0) throw refuse('channels.errors.splitNone');
  // C-101's one receive host: where the email service receives. A service that gives none cannot be routed to.
  const received = (await source.receive(ctx, accountId, domain.name)).value;
  if (!received) throw refuse('channels.errors.noReceive');
  const host = splitMx(received).host;
  const test = `${TEST_LOCAL}@${domain.name}`;
  for (const row of rows) if (row.purpose === 'route' || row.purpose === 'kept') ctx.em.remove(row);
  const own = { accountId, domainId: domain.id, type: 'MX', ...NONE } as const;
  const base = rows.filter((row) => row.purpose !== 'route' && row.purpose !== 'kept').length;
  ctx.em.create(DomainRecordEntity, {
    ...own,
    id: uuidv7(),
    purpose: 'route',
    position: base,
    name: domain.name,
    value: host,
    since: now,
    family,
    route: routeText(family, coming, test),
    test,
  });
  for (const [i, local] of here.filter((one) => stay.has(one)).entries()) {
    ctx.em.create(DomainRecordEntity, {
      ...own,
      id: uuidv7(),
      purpose: 'kept',
      position: base + 1 + i,
      name: `${local}@`,
      value: null,
    });
  }
  await ctx.em.flush();
  return shown(ctx, domain);
}

/**
 * Send the test mail through the route to the address nobody has: Reach's own sending, from a shared
 * address of the domain (else the caller's own), so it goes only once sending is ready. The mail
 * that comes of it, or the provider sending it back, is what the screen then asks about; nothing
 * within the hour is a test lost. A test already through is not sent again.
 */
export async function sendSplitTest(
  ctx: Ctx,
  accountId: string,
  personId: string,
  id: string,
  now = new Date(),
) {
  const domain = await domainOf(ctx, accountId, id);
  const route = routeOf(await recordsOf(ctx, domain.id));
  if (!route?.test) throw refuse('channels.errors.splitSteps');
  const { state } = splitStateOf(route, now);
  if (state === 'free' || state === 'on') throw refuse('channels.errors.splitTested');
  if (domain.status !== 'ready') throw refuse('channels.errors.splitSendNotReady');
  const lines = await ctx.em.find(
    LineEntity,
    {
      accountId,
      kind: 'email',
      status: 'active',
      capabilities: { $ne: 'receive_only' },
      address: { $like: `%@${domain.name}` },
    },
    { orderBy: { id: 'asc' } },
  );
  const from = lines.find((line) => !line.personal) ?? lines.find((l) => l.ownerId === personId);
  if (!from) throw refuse('channels.errors.splitNoLine');
  await sendMessage(
    ctx,
    accountId,
    {
      lineId: from.id,
      to: route.test,
      subject: ctx.t('channels.split.testSubject'),
      body: ctx.t('channels.split.testBody', { address: route.test }),
    },
    personId,
  );
  route.sent = now;
  route.found = null;
  await ctx.em.flush();
  return shown(ctx, domain);
}

/** She freed the addresses up at the provider: it works. Only once the test mail came through. */
export async function freeAddresses(ctx: Ctx, accountId: string, id: string, now = new Date()) {
  const domain = await domainOf(ctx, accountId, id);
  const route = routeOf(await recordsOf(ctx, domain.id));
  if (!route) throw refuse('channels.errors.splitSteps');
  if (route.freed) return shown(ctx, domain);
  if (route.found !== 'arrived') throw refuse('channels.errors.splitNotYet');
  route.freed = now;
  await ctx.em.flush();
  return shown(ctx, domain);
}

/**
 * Back to not set up: she put the addresses back and removed the route at the provider (or never
 * freed them, and no address moved). The route and the addresses kept are forgotten; the domain's
 * own records were never touched.
 */
export async function undoSplit(ctx: Ctx, accountId: string, id: string) {
  const domain = await domainOf(ctx, accountId, id);
  for (const row of await recordsOf(ctx, domain.id)) {
    if (row.purpose === 'route' || row.purpose === 'kept') ctx.em.remove(row);
  }
  await ctx.em.flush();
  return shown(ctx, domain);
}

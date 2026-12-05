import { uuidv7 } from '@buffcore/db';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { dnsInUse } from './dns.ts';
import type { receiveHere } from './domain-contract.ts';
import { domainOf, recordsOf } from './domain-records.ts';
import { isSending, toDomain } from './domain-view.ts';
import { domainOfAddress } from './domains.ts';
import { DomainEntity, type DomainRecord, DomainRecordEntity } from './entity.ts';
import { refuse } from './lines.ts';
import { isReachMx, providerOf } from './mail-provider.ts';
import { mailRecord } from './receive-check.ts';
import { recordSourceInUse } from './record-source.ts';

/** One plain name: letters, digits and hyphens, not starting or ending with one. */
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * The host mail comes in at for a way, or why it cannot be (C-101): the domain itself, or a single
 * name under it that the sending records do not use. `mail` is the first one many would type, and
 * sending's bounce address already has an MX there: two mail records at one name split her mail.
 */
function hostFor(
  name: string,
  way: 'domain' | 'subdomain',
  sub: string | undefined,
  sending: readonly DomainRecord[],
) {
  if (way === 'domain') return name;
  const label = (sub ?? '').trim().toLowerCase();
  if (!LABEL.test(label)) throw refuse('channels.errors.subdomain');
  const host = `${label}.${name}`;
  if (sending.some((row) => row.name === host || row.name.endsWith(`.${host}`))) {
    throw refuse('channels.errors.subdomainUsed');
  }
  return host;
}

/** What DNS shows as mail at a name that is not Reach's own: the records a provider has there. */
export async function providersAt(name: string): Promise<string[]> {
  const found = await dnsInUse().lookup(name, mailRecord(name));
  return found.filter((value) => !isReachMx(value));
}

/**
 * Ask for mail to come in at the whole domain or at a subdomain (C-101): the email service gives the
 * record, none seen yet. Asking again before mail comes in changes the way; once it is in, the way
 * stays as it is.
 *
 * Mail to the whole domain that a provider gets today stops going there once the record changes, so
 * it is refused until she says she knows (`replace`), and nothing changes before. Then every mail
 * record the provider has is kept as the undo, in rows of their own kind, because real DNS will not
 * have them once she has replaced them; kept ones are never taken from her by asking again.
 */
export async function startReceiving(
  ctx: Ctx,
  accountId: string,
  id: string,
  body: z.infer<typeof receiveHere.body>,
  now = new Date(),
) {
  const domain = await domainOf(ctx, accountId, id);
  const source = await recordSourceInUse(ctx);
  if (domain.service !== source.service || !source.receive)
    throw refuse('channels.errors.noReceive');
  const rows = await recordsOf(ctx, domain.id);
  // C-117: while she keeps her provider for some inboxes, the way is that, not this: undo it first.
  if (rows.some((row) => row.purpose === 'route')) throw refuse('channels.errors.splitOn');
  const host = hostFor(domain.name, body.way, body.name, rows.filter(isSending));
  const current = rows.find((row) => row.purpose === 'receive');
  if (current?.state === 'ready') {
    if (current.name === host) return toDomain(domain, rows);
    throw refuse('channels.errors.receiveOn');
  }
  const kept = rows.filter((row) => row.purpose === 'undo');
  const theirs = body.way === 'domain' && kept.length === 0 ? await providersAt(domain.name) : [];
  if (theirs.length > 0 && !body.replace) throw refuse('channels.errors.receiveReplaces');
  const record = await source.receive(ctx, accountId, host);
  if (current) ctx.em.remove(current);
  const own = {
    id: uuidv7(),
    accountId,
    domainId: domain.id,
    state: 'pending',
    since: now,
    found: null,
  } as const;
  const undo = theirs.map((value, i) =>
    ctx.em.create(DomainRecordEntity, {
      ...own,
      id: uuidv7(),
      purpose: 'undo',
      position: rows.length + i,
      type: 'MX',
      name: domain.name,
      value,
    }),
  );
  const receiving = ctx.em.create(DomainRecordEntity, {
    ...own,
    ...record,
    position: rows.length + undo.length,
  });
  await ctx.em.flush();
  return toDomain(domain, [...rows.filter((row) => row !== current), ...undo, receiving]);
}

/**
 * Where the domain's mail goes today (C-101), before anything changes: the provider and every mail
 * record it has. Once she has replaced them, the records kept as the undo instead, since DNS no
 * longer shows them. Null when the domain gets no mail anywhere.
 */
export async function mailToday(ctx: Ctx, accountId: string, id: string) {
  const domain = await domainOf(ctx, accountId, id);
  const kept = (await recordsOf(ctx, domain.id)).filter((row) => row.purpose === 'undo');
  const values =
    kept.length > 0 ? kept.flatMap((row) => row.value ?? []) : await providersAt(domain.name);
  if (values.length === 0) return { mail: null };
  return { mail: { provider: providerOf(values), records: values, kept: kept.length > 0 } };
}

/**
 * Where replies to what a line sends come, when the domain's mail comes in on a subdomain that is
 * right (C-101): the line's name there. Null when it comes in on the whole domain, or not yet, and a
 * reply then comes to the line's own address.
 */
export async function replyAddressOf(ctx: Ctx, accountId: string, address: string) {
  const domain = await ctx.em.findOne(DomainEntity, {
    accountId,
    name: domainOfAddress(address),
    status: 'ready',
  });
  const receives = domain
    ? await ctx.em.findOne(DomainRecordEntity, {
        domainId: domain.id,
        purpose: 'receive',
        state: 'ready',
      })
    : null;
  if (!domain || !receives || receives.name === domain.name) return null;
  return `${address.slice(0, address.lastIndexOf('@'))}@${receives.name}`;
}

/** Turn "Catch everything else" on or off: mail to an address nobody made lands in Shared, or goes back. */
export async function setCatchAll(ctx: Ctx, accountId: string, id: string, on: boolean) {
  const domain = await domainOf(ctx, accountId, id);
  domain.catchAll = on;
  await ctx.em.flush();
  return toDomain(domain, await recordsOf(ctx, domain.id));
}

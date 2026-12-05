import { uuidv7 } from '@buffcore/db';
import { type Ctx, flushOrConflict, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import type { addAddress, addDomain, listDomains } from './contract.ts';
import { domainOf, recordsOf, recordsOrAsk, takeRecords } from './domain-records.ts';
import { toDomain } from './domain-view.ts';
import { DomainEntity, DomainRecordEntity } from './entity.ts';
import { createLine, refuse } from './lines.ts';
import { recordSourceInUse } from './record-source.ts';

export { checkDomain } from './domain-check.ts';

const NAME = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/;

/**
 * A domain name as it is kept, or null when it is not one. An address on the domain is taken for
 * the domain, since a founder may type the one she knows.
 */
export function domainName(input: string): string | null {
  const name = (input.split('@').pop() ?? '').trim().toLowerCase().replace(/\.$/, '');
  return NAME.test(name) ? name : null;
}

/** The domain an address is on: what follows its @. */
export const domainOfAddress = (address: string) => address.split('@').pop() ?? '';

/**
 * Name a domain: the email service sets it up and gives its records (C-097), none seen yet. Naming
 * one the account already has gives it back as it stands; a name another account has is refused
 * before the service is asked, and a service that refuses leaves nothing behind.
 */
export async function createDomain(
  ctx: Ctx,
  accountId: string,
  body: z.infer<typeof addDomain.body>,
) {
  const name = domainName(body.name);
  if (!name) throw refuse('channels.errors.domain');
  const source = await recordSourceInUse(ctx);
  const found = await ctx.em.findOne(DomainEntity, { accountId, name });
  if (found) {
    // Naming a ready domain returns what is already stored, even if a migration cleared its records.
    const records =
      found.status === 'ready'
        ? await recordsOf(ctx, found.id)
        : await recordsOrAsk(ctx, accountId, found, source);
    return toDomain(found, records, new Date(), source);
  }
  const row = ctx.em.create(DomainEntity, {
    id: uuidv7(),
    accountId,
    name,
    status: 'pending',
    catchAll: false,
    checkedAt: null,
    createdAt: new Date(),
  });
  await flushOrConflict(ctx.em, 'channels.errors.domainTaken');
  try {
    const records = await takeRecords(ctx, accountId, row, source);
    await ctx.em.flush();
    return toDomain(row, records, new Date(), source);
  } catch (error) {
    ctx.em.remove(row);
    await ctx.em.flush();
    throw error;
  }
}

export async function pageOfDomains(
  ctx: Ctx,
  accountId: string,
  query: z.infer<typeof listDomains.query>,
) {
  const rows = await ctx.em.find(
    DomainEntity,
    { accountId, ...(query.cursor ? { id: { $lt: query.cursor } } : {}) },
    { orderBy: { id: 'desc' }, limit: query.limit + 1 },
  );
  const records = await ctx.em.find(DomainRecordEntity, {
    domainId: { $in: rows.map((r) => r.id) },
  });
  // The service in use says whether each needs new records, and what it sends from (C-139).
  const source = await recordSourceInUse(ctx);
  const now = new Date();
  return pageOf(
    rows.map((row) =>
      toDomain(
        row,
        records.filter((record) => record.domainId === row.id),
        now,
        source,
      ),
    ),
    query.limit,
  );
}

/** Add an address on a ready domain as an email line: `hello` becomes `hello@her-domain`. */
export async function addAddressOn(
  ctx: Ctx,
  accountId: string,
  ownerId: string,
  id: string,
  body: z.infer<typeof addAddress.body>,
) {
  const domain = await domainOf(ctx, accountId, id);
  if (domain.status !== 'ready') throw refuse('channels.errors.domainNotReady');
  if (body.name.includes('@')) throw refuse('channels.errors.address');
  return createLine(
    ctx,
    accountId,
    ownerId,
    {
      kind: 'email',
      address: `${body.name}@${domain.name}`,
      purpose: body.purpose,
      privateCodes: false,
    },
    body.own,
  );
}

/**
 * The email service that gave the records of the account's ready domain an address is on, or null
 * when the account has no such domain or it is not ready.
 */
export async function readyService(ctx: Ctx, accountId: string, address: string) {
  const domain = await ctx.em.findOne(DomainEntity, {
    accountId,
    name: domainOfAddress(address),
    status: 'ready',
  });
  return domain?.service ?? null;
}

/** Whether this account has the domain an address is on, and it is ready (Q7 holds until it is). */
export async function isReady(ctx: Ctx, accountId: string, address: string) {
  return (await readyService(ctx, accountId, address)) !== null;
}

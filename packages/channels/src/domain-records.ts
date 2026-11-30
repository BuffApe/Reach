import { uuidv7 } from '@buffcore/db';
import { type Ctx, notFound } from '@buffcore/server';
import { isSending } from './domain-view.ts';
import { type Domain, DomainEntity, type DomainRecord, DomainRecordEntity } from './entity.ts';
import { type RecordSource, recordSourceInUse } from './record-source.ts';

/** The records of one domain, in the order the service gave them. */
export async function recordsOf(ctx: Ctx, domainId: string) {
  const rows = await ctx.em.find(DomainRecordEntity, { domainId });
  return rows.sort((a, b) => a.position - b.position);
}

/** A domain of this account, or not found. */
export async function domainOf(ctx: Ctx, accountId: string, id: string) {
  const row = await ctx.em.findOne(DomainEntity, { id, accountId });
  if (!row) throw notFound();
  return row;
}

/**
 * Ask the email service for the domain's records and keep them, none seen yet. It is what makes a
 * domain, and what makes one again whose records are gone (the fixed list C-011 kept is dropped by
 * the migration, and a service that was down when the domain was named gave none).
 */
export async function takeRecords(
  ctx: Ctx,
  accountId: string,
  domain: Domain,
  source: RecordSource,
): Promise<DomainRecord[]> {
  const given = await source.records(ctx, accountId, domain.name);
  domain.service = source.service;
  return given.map((record, position) =>
    ctx.em.create(DomainRecordEntity, {
      id: uuidv7(),
      accountId,
      domainId: domain.id,
      position,
      state: 'pending',
      since: null,
      found: null,
      ...record,
    }),
  );
}

/** A domain's records, asked of the service again when it has none. */
export async function recordsOrAsk(ctx: Ctx, accountId: string, domain: Domain) {
  const kept = await recordsOf(ctx, domain.id);
  if (kept.some((record) => isSending(record))) return kept;
  const taken = await takeRecords(ctx, accountId, domain, recordSourceInUse());
  await ctx.em.flush();
  return [...kept, ...taken];
}

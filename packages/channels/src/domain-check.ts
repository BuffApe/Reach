import { type Ctx, notFound } from '@buffcore/server';
import { dnsInUse } from './dns.ts';
import { recordsOrAsk } from './domain-records.ts';
import { isSending, readyWithThese, toDomain } from './domain-view.ts';
import { type Domain, DomainEntity, type DomainRecord } from './entity.ts';
import { plain } from './mail-provider.ts';
import { lookForReceiving } from './receive-check.ts';
import { PART_OF, recordSourceInUse, type Verdict } from './record-source.ts';
import { type DomainState, sendsAsHer, WAIT_MS } from './vocabulary.ts';

const SPF = /^v=spf1(\s|$)/;
const DMARC = /^v=dmarc1(\s|;|$)/;

/**
 * Whether one of the values found is the record. A value she was given is compared whole; DMARC is
 * any `v=DMARC1` policy (hers may be stricter than ours), and a provider's own SPF is any `v=spf1`.
 */
function isThere(found: string[], record: DomainRecord): boolean {
  if (record.purpose === 'policy') return found.some((v) => DMARC.test(plain(v)));
  if (!record.value) return found.some((v) => SPF.test(plain(v)));
  const value = plain(record.value);
  return found.some((v) => plain(v) === value);
}

/**
 * A record is right when present and wrong when its name holds a different value. A missing record
 * on a previously ready domain is wrong immediately. A new domain has an hour to publish it. A
 * provider's own SPF lives among other text records, so those other values don't count as a mismatch.
 */
function stateOf(found: string[], record: DomainRecord, domain: Domain, now: Date): DomainState {
  if (isThere(found, record)) return 'ready';
  const ownName = Boolean(record.value) || record.purpose === 'policy';
  if (found.length > 0 && ownName) return 'wrong';
  // Records asked again after a change of service (C-139) get their hour as new ones do.
  const since = domain.recordsAt ?? domain.createdAt;
  return readyWithThese(domain) || now.getTime() - since.getTime() >= WAIT_MS ? 'wrong' : 'pending';
}

/**
 * What the email service says about a record's part of the domain, over what DNS shows: a part it
 * still misses is not ready, and wrong when the service has given up on it.
 */
function judged(state: DomainState, record: DomainRecord, verdict: Verdict | null): DomainState {
  const part = record.purpose in PART_OF ? PART_OF[record.purpose as keyof typeof PART_OF] : null;
  if (!verdict || !part || !verdict.missing.includes(part) || state === 'wrong') return state;
  return verdict.status === 'failed' ? 'wrong' : 'pending';
}

/**
 * Look for every record now, and ask the email service too when it can say. The domain is ready for
 * sending when all its records for sending are right and the service agrees, wrong when any is or
 * the service says it failed. The record that brings mail in is looked for in the same check, apart:
 * it never decides whether sending is ready (C-101).
 */
export async function checkDomain(ctx: Ctx, accountId: string, id: string, now?: Date) {
  return withLockedDomain(ctx, accountId, id, (ctx, domain) => {
    if (!domain) throw notFound();
    return checkRecords(ctx, domain, now ?? new Date());
  });
}

/**
 * The worker's daily look at a ready domain. One whose records came from the other kind of service
 * than the one in use is left for her Check (C-139): asking SES for new records is a member's own act.
 */
export async function recheckDomain(ctx: Ctx, accountId: string, id: string) {
  await withLockedDomain(ctx, accountId, id, async (ctx, domain) => {
    if (domain?.status !== 'ready') return;
    const source = await recordSourceInUse(ctx);
    if (sendsAsHer(source.service) !== sendsAsHer(domain.service)) return;
    await checkRecords(ctx, domain, new Date());
  });
}

function withLockedDomain<T>(
  ctx: Ctx,
  accountId: string,
  id: string,
  check: (ctx: Ctx, domain: Domain | null) => Promise<T>,
) {
  return ctx.em.transactional(async (em) => {
    // A manual Check and the worker must write their observations in the order they run.
    await em.execute('select id from channels_domain where id = ? and account_id = ? for update', [
      id,
      accountId,
    ]);
    const domain = await em.findOne(DomainEntity, { id, accountId }, { refresh: true });
    return check({ ...ctx, em }, domain);
  });
}

async function checkRecords(ctx: Ctx, domain: Domain, now: Date) {
  const { accountId } = domain;
  const source = await recordSourceInUse(ctx);
  const records = await recordsOrAsk(ctx, accountId, domain, source, now);
  const verdict =
    source.check && source.service === domain.service
      ? await source.check(ctx, accountId, domain.name)
      : null;
  const dns = dnsInUse();
  const sending = records.filter(isSending);
  for (const record of sending) {
    const found = await dns.lookup(domain.name, record);
    record.state = judged(stateOf(found, record, domain, now), record, verdict);
  }
  await lookForReceiving(records, now);
  const states = sending.map((record) => record.state);
  const ready =
    states.length > 0 &&
    states.every((s) => s === 'ready') &&
    verdict?.status !== 'pending' &&
    verdict?.status !== 'failed';
  if (ready) {
    domain.status = 'ready';
    domain.lastReadyAt = now;
  } else {
    domain.status =
      readyWithThese(domain) || states.includes('wrong') || verdict?.status === 'failed'
        ? 'wrong'
        : 'pending';
  }
  domain.checkedAt = now;
  await ctx.em.flush();
  return toDomain(domain, records, now, source);
}

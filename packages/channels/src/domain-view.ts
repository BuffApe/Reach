import type { Domain, DomainRecord } from './entity.ts';
import { providerOf } from './mail-provider.ts';
import type { RecordSource } from './record-source.ts';
import { splitOf } from './split-view.ts';
import { type ReceiveWay, SENDING_PURPOSES, sendsAsHer } from './vocabulary.ts';

const inOrder = (records: readonly DomainRecord[]) =>
  [...records].sort((a, b) => a.position - b.position);

/** Whether a row is one of the records for sending, the ones that say whether the domain is ready. */
export const isSending = (record: Pick<DomainRecord, 'purpose'>) =>
  (SENDING_PURPOSES as readonly string[]).includes(record.purpose);

/** A domain's record as the contract shows it. */
export const toRecord = (row: DomainRecord) => ({
  id: row.id,
  purpose: row.purpose,
  type: row.type,
  name: row.name,
  value: row.value ?? null,
  state: row.state,
});

/**
 * Where mail to the domain comes in, from the rows of its receiving kind (C-101): the way, the host,
 * the record and where it stands, what the last check found there instead, and the provider's
 * records kept to put back. Null until receiving is asked for. `checked` is whether anything has
 * looked for the record since it was asked for, which tells "shown" from "not seen yet".
 */
export function receiveOf(domain: Domain, records: readonly DomainRecord[]) {
  const record = records.find((row) => row.purpose === 'receive');
  if (!record) return null;
  const undo = inOrder(records.filter((row) => row.purpose === 'undo'));
  const way: ReceiveWay = record.name === domain.name ? 'domain' : 'subdomain';
  return {
    way,
    host: record.name,
    state: record.state,
    checked: Boolean(domain.checkedAt && record.since && domain.checkedAt >= record.since),
    record: toRecord(record),
    found: record.found ?? null,
    undo: undo.map(toRecord),
    provider: providerOf(undo.flatMap((row) => row.value ?? [])),
  };
}

/** What a domain's mail does, for another package: whether mail to the whole domain lands in Reach (C-124). */
export const landsInReach = (domain: { receive: { way: ReceiveWay; state: string } | null }) =>
  domain.receive?.way === 'domain' && domain.receive.state === 'ready';

/** Whether the domain was ready with the records it holds now, not only with ones from before. */
export const readyWithThese = (row: Pick<Domain, 'lastReadyAt' | 'recordsAt'>) =>
  Boolean(row.lastReadyAt && (!row.recordsAt || row.lastReadyAt >= row.recordsAt));

/**
 * Whether her domain needs new records because the email service changed (C-139): the service in use
 * sends as her and the records came from one that does not, or the other way round; or they were
 * asked again after it had been ready, and are not found yet.
 */
export function againOf(row: Domain, inUse?: Pick<RecordSource, 'service'>) {
  const moved = inUse ? sendsAsHer(inUse.service) !== sendsAsHer(row.service) : false;
  const asked = Boolean(row.lastReadyAt) && !readyWithThese(row) && row.status !== 'ready';
  return moved || asked;
}

/**
 * A domain as the contract shows it: its records for sending in the order the service gave them,
 * and receiving apart, so sending is ready on its own and receiving is asked of what it adds. With
 * the source in use (`inUse`), it also says whether the records must be asked for again, and what
 * the service sends from when that is never her own address (C-139).
 */
export const toDomain = (
  row: Domain,
  records: readonly DomainRecord[],
  now = new Date(),
  inUse?: RecordSource,
) => ({
  id: row.id,
  name: row.name,
  status: row.status,
  service: row.service,
  catchAll: row.catchAll,
  checkedAt: row.checkedAt?.toISOString() ?? null,
  lastReadyAt: row.lastReadyAt?.toISOString() ?? null,
  again: againOf(row, inUse),
  server: inUse?.sender ?? null,
  records: inOrder(records.filter(isSending)).map(toRecord),
  receive: receiveOf(row, records),
  split: splitOf(records, now),
});

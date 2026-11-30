import { dnsInUse } from './dns.ts';
import type { DomainRecord } from './entity.ts';
import { mxHost, plain } from './mail-provider.ts';
import { WAIT_MS } from './vocabulary.ts';

/** What to look up for a mail record: an MX at the host, and the value expected (null: whoever has it). */
export const mailRecord = (name: string, value: string | null = null) => ({
  purpose: 'receive' as const,
  position: 0,
  type: 'MX' as const,
  name,
  value,
});

/**
 * Look for the record that brings mail in, in the same check as the sending records (C-101). It is
 * right once it is there and nothing else is: another mail record at the host, her provider's still
 * in place or one left from before, splits the mail, so it is the one thing it is not right beside.
 *
 * As the new-domain path does, it is "not seen yet" for up to an hour from when it was asked for and
 * only then "wrong", whether it is missing or the old one is still seen: a record she has just
 * deleted can still be cached. What was found there instead is kept, by host, for the screen to name.
 * A record that was right is not looked for again.
 */
export async function lookForReceiving(records: readonly DomainRecord[], now: Date): Promise<void> {
  const record = records.find((row) => row.purpose === 'receive');
  if (!record || record.state === 'ready') return;
  const found = await dnsInUse().lookup(record.name, mailRecord(record.name, record.value));
  const ours = plain(record.value ?? '');
  const here = found.some((value) => plain(value) === ours);
  const others = found.filter((value) => plain(value) !== ours).map(mxHost);
  record.found = others.length > 0 ? others.join(', ') : null;
  if (here && others.length === 0) {
    record.state = 'ready';
    return;
  }
  const since = record.since ?? now;
  record.state = now.getTime() - since.getTime() >= WAIT_MS ? 'wrong' : 'pending';
}

import type { RecordPurpose, RecordType } from './vocabulary.ts';

/**
 * A record a domain is asked to add: the type and name to look up, and the value that should be
 * there (null when it is her provider's own, which is only looked for). `position` is its place in
 * the list.
 */
export interface Expected {
  purpose: RecordPurpose;
  position: number;
  type: RecordType;
  name: string;
  value?: string | null;
}

/**
 * What the checker asks the world's DNS. A real resolver looks up `type` at `name` and ignores
 * `value`; the fake answers from it. It answers every value found there, or none when there is
 * nothing (an MX's value is its priority and host, `10 mx.example`). An outage throws.
 */
export interface Dns {
  lookup(domain: string, record: Expected): Promise<string[]>;
}

/** What the fake finds for a record whose value is her provider's own: a sender policy. */
export const FAKE_SPF = 'v=spf1 include:mailhost.example ~all';

/**
 * DNS with nobody behind it: development and tests use it, and nothing is asked of any server.
 * Every record is found at once, except on a name that starts with `missing.` (nothing is there
 * yet) or `wrong.` (the second record has another value), so each state can be played. What a
 * test publishes or withdraws takes the place of that.
 */
export class FakeDns implements Dns {
  private readonly zone = new Map<string, string[]>();

  private static key = (type: RecordType, name: string) => `${type} ${name}`;

  /** Put a value in the zone at a record's name (the right one, unless a test says otherwise). */
  publish(
    record: Pick<Expected, 'type' | 'name' | 'value'>,
    value = record.value ?? FAKE_SPF,
  ): void {
    this.zone.set(FakeDns.key(record.type, record.name), [value]);
  }

  /** Put several values at a name, as a provider with more than one mail record has (C-101). */
  publishAll(record: Pick<Expected, 'type' | 'name'>, values: readonly string[]): void {
    this.zone.set(FakeDns.key(record.type, record.name), [...values]);
  }

  /** Leave nothing at a record's name, whatever the name would have answered. */
  withdraw(record: Pick<Expected, 'type' | 'name'>): void {
    this.zone.set(FakeDns.key(record.type, record.name), []);
  }

  async lookup(domain: string, record: Expected): Promise<string[]> {
    const set = this.zone.get(FakeDns.key(record.type, record.name));
    if (set) return set;
    if (domain.startsWith('missing.')) return [];
    // Asked for a mail record with no value expected: whoever receives the domain's mail today. A
    // domain gets none until a test publishes it.
    if (record.type === 'MX' && !record.value) return [];
    if (domain.startsWith('wrong.') && record.position === 1) return ['not-ours'];
    return [record.value ?? FAKE_SPF];
  }
}

let dns: Dns = new FakeDns();

/** Use this DNS from now on: the real resolver replaces the fake when a provider is connected. */
export function setDns(next: Dns): void {
  dns = next;
}

/** The DNS the checker asks. */
export const dnsInUse = (): Dns => dns;

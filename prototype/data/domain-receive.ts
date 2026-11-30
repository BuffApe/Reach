/**
 * Receiving mail on her own domain (C-101): where mail to it should come in, the one record that
 * brings it to Reach, and what the fake DNS finds for a domain already getting mail somewhere.
 * Made up, never real. SES receives for a domain whose MX points to its inbound host.
 */
import type { ServiceRecord } from './domain-records.ts';
import { splitDomains } from './split-delivery.ts';

/**
 * Where mail comes in: every address on her domain, or a subdomain that is Reach's alone. Keeping
 * her present provider for some inboxes is C-117's, its own slice (`split-store.ts`).
 */
export type ReceiveWay = 'domain' | 'subdomain';

/** The subdomain offered first: short, and what a help desk would be called. */
export const SUBDOMAIN = 'help';

/** The host mail comes in at, for a way and what she typed for the subdomain. */
export const receiveHost = (domain: string, way: ReceiveWay, sub: string): string =>
  way === 'subdomain' ? `${sub.trim() || SUBDOMAIN}.${domain}` : domain;

/** The receiving record SES asks for: an MX at the host, pointing to its inbound mail server. */
export const receiveRecord = (host: string): ServiceRecord => ({
  id: 'receive-mx',
  purpose: 'receive',
  type: 'MX',
  name: host,
  value: 'inbound-smtp.us-east-1.amazonaws.com',
  priority: 10,
});

/** What the slow domain had at the hour: a record from before, never taken out. */
export const wrongFound = 'mx.parked-domains.example';

/** A provider's receiving record, as her domain has it today. */
export interface MailToday {
  provider: string;
  value: string;
  priority: number;
}

/**
 * A domain that already gets its mail somewhere: the fake DNS finds its provider's record. Every
 * other name gets no mail yet, as a new domain does.
 */
export const elsewhere = {
  name: 'lumenhq.example',
  today: { provider: 'Google Workspace', value: 'smtp.google.com', priority: 1 } as MailToday,
};

/**
 * What the fake DNS finds for a domain's mail today: a provider and its record (Google's, or
 * C-117's Microsoft 365 and Zoho Mail), or nothing.
 */
export function mailToday(domain: string): MailToday | undefined {
  const name = domain.trim().toLowerCase();
  if (name === elsewhere.name) return elsewhere.today;
  return splitDomains.find((d) => d.name === name)?.today;
}

/** Mail for an address nobody made, in the screen's example. */
export const UNKNOWN_LOCAL = 'jobs';

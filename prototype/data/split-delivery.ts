/**
 * Keeping a provider for some inboxes (C-117): the providers the fake DNS knows by a domain that
 * gets its mail there today, beside C-101's Google Workspace one; the test mail the check sends
 * through the route, and what the fake route does with it; and the rows the build keeps, the route
 * and the addresses kept at the provider. Made up, never real.
 */
import type { MailToday } from './domain-receive.ts';
import type { EmailService } from './domain-records.ts';

/** Whose steps a provider follows in its admin. */
export type SplitFamily = 'google' | 'microsoft' | 'zoho';

/**
 * A domain whose mail is at a provider today, and the provider's own record there; its sending
 * records came from our cloud's email service (`channels_domain`'s service, C-139).
 */
export interface SplitDomain {
  id: SplitFamily;
  name: string;
  service: EmailService;
  today: MailToday;
}

/** Microsoft 365 and Zoho Mail; Google Workspace's domain is C-101's (`elsewhere`). */
export const splitDomains: readonly SplitDomain[] = [
  {
    id: 'microsoft',
    name: 'lumenco.example',
    service: 'ses',
    today: {
      provider: 'Microsoft 365',
      value: 'lumenco-example.mail.protection.outlook.com',
      priority: 0,
    },
  },
  {
    id: 'zoho',
    name: 'lumenmail.example',
    service: 'ses',
    today: { provider: 'Zoho Mail', value: 'mx.zoho.com', priority: 10 },
  },
];

/** The family of a provider by its name; Google's unless it is one of the two above. */
export const familyOf = (provider: string): SplitFamily =>
  splitDomains.find((d) => d.today.provider === provider)?.id ?? 'google';

/** The test mail's address: one no provider has, so only the route can bring it here. */
export const TEST_LOCAL = 'reach-test-4821';

/** What the check finds for a test mail: it came, the provider sent it back, or nothing all hour. */
export type TestFound = 'arrived' | 'returned' | 'silent';

/**
 * What the fake route does with each test mail in turn; every later one arrives. Google sends the
 * first back (its routing setting isn't saved yet). Microsoft's first is lost (the connector's host
 * is mistyped) and its second sent back (the domain is still Authoritative). Zoho's first is lost.
 * A lost one is only "not here yet" on the first look, inside the hour.
 */
export const testOutcomes: Record<SplitFamily, readonly Exclude<TestFound, 'arrived'>[]> = {
  google: ['returned'],
  microsoft: ['silent', 'returned'],
  zoho: ['silent'],
};

/** What the fake route did with the test mail numbered `n`, from 1. */
export const outcomeOf = (family: SplitFamily, n: number): TestFound =>
  testOutcomes[family][n - 1] ?? 'arrived';

/**
 * The route, one row per domain (`channels_domain_record`, purpose `route`), as the build keeps
 * it once the steps are asked for. The host is C-101's inbound host; `route` is what she pasted,
 * naming only the addresses that come here and the test address; `found` is the last check's, and
 * nothing within the hour after `sent` is a test lost. `freed` is when she said they were freed up.
 */
export interface SplitRoute {
  id: string;
  domain: string;
  family: SplitFamily;
  host: string;
  route: string;
  since: string;
  test: string;
  sent: string | null;
  found: 'arrived' | 'returned' | null;
  freed: string | null;
}

const INBOUND = 'inbound-smtp.us-east-1.amazonaws.com';

export const splitRoutes: readonly SplitRoute[] = [
  {
    id: 'route-lumenhq',
    domain: 'lumenhq.example',
    family: 'google',
    host: INBOUND,
    route: '^(hello|support|reach-test-4821)@lumenhq\\.example$',
    since: '2026-11-26T09:00:00Z',
    test: `${TEST_LOCAL}@lumenhq.example`,
    sent: '2026-11-26T09:14:00Z',
    found: 'arrived',
    freed: '2026-11-26T09:22:00Z',
  },
  {
    id: 'route-lumenco',
    domain: 'lumenco.example',
    family: 'microsoft',
    host: INBOUND,
    route: '^(hello|support|reach-test-4821)@lumenco\\.example$',
    since: '2026-11-26T10:00:00Z',
    test: `${TEST_LOCAL}@lumenco.example`,
    sent: '2026-11-26T11:20:00Z',
    found: 'returned',
    freed: null,
  },
  {
    id: 'route-lumenmail',
    domain: 'lumenmail.example',
    family: 'zoho',
    host: INBOUND,
    route: 'hello@lumenmail.example, support@lumenmail.example, reach-test-4821@lumenmail.example',
    since: '2026-11-26T12:00:00Z',
    test: `${TEST_LOCAL}@lumenmail.example`,
    sent: '2026-11-26T12:10:00Z',
    found: null,
    freed: null,
  },
];

/**
 * The addresses kept at the provider (`channels_domain_record`, purpose `kept`), one row each, so
 * Reach never claims them: J10's own two on Google Workspace's domain.
 */
export interface SplitKeptRow {
  id: string;
  domain: string;
  address: string;
}

export const splitKept: readonly SplitKeptRow[] = [
  { id: 'kept-lumenhq-maya', domain: 'lumenhq.example', address: 'maya@' },
  { id: 'kept-lumenhq-sam', domain: 'lumenhq.example', address: 'sam@' },
];

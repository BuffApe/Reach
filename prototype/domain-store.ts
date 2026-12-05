/**
 * The domain slice of the prototype's store (C-011, C-097): her own sending domain, from naming it
 * to "Done, your domain is ready", with the records the email service gives. The checker is a fake
 * DNS: most names are found at once, and `notyet.example` shows up late, then with one record
 * wrong, then right.
 */
import { type EmailService, recordsFor, WRONG_RECORD } from './data/domain-records.ts';
import { domain as sample } from './data/people.ts';
import {
  checkReceive,
  firstWay,
  noReceive,
  type Receive,
  type ReceiveAction,
  reduceReceive,
} from './receive-store.ts';
import { firstSplit, noSplit, reduceSplit, type Split, type SplitAction } from './split-store.ts';
import type { Screen } from './store.ts';

export type DomainStatus =
  | 'none'
  | 'records'
  | 'checking'
  | 'waiting'
  | 'wrong'
  | 'ready'
  | 'skipped';

export interface Domain {
  name: string;
  status: DomainStatus;
  /** How many times she asked us to check. */
  checks: number;
  /** The email service sending her mail: SES gives its records; Resend and SMTP none (C-139). */
  service: EmailService;
  /** On a server that sends from its own address, she has seen what that means (C-144). */
  serverSeen: boolean;
  /** Mail to it coming in to Reach (C-101): off until she turns it on. */
  receive: Receive;
  /** Its provider kept for some inboxes, the rest passed on to Reach (C-117). */
  split: Split;
}

export const noDomain: Domain = {
  name: '',
  status: 'none',
  checks: 0,
  service: 'ses',
  serverSeen: false,
  receive: noReceive,
  split: noSplit,
};

export type DomainAction =
  | { type: 'domain-name'; name: string }
  | { type: 'domain-start' }
  | { type: 'domain-check' }
  | { type: 'domain-skip' }
  /** She closed the page that says her mail goes from the server's address (C-144). */
  | { type: 'domain-seen' }
  | ReceiveAction
  | SplitAction;

/** The server sends only from its own address (Resend or a mail server): hers never connects (C-139). */
export const fromServer = (d: Domain) => d.service !== 'ses';

/**
 * Her address step is done: her domain is ready, or, on a server that sends from its own address,
 * she has seen the page that says so (C-144). Skipped is not done: it still sends only to her.
 */
export const addressDone = (d: Domain) => d.status === 'ready' || (fromServer(d) && d.serverSeen);

/** The fake DNS: what the check finds for this name, this time. */
function found(d: Domain): DomainStatus {
  if (d.name.trim().toLowerCase() !== sample.slowName) return 'ready';
  return d.checks === 0 ? 'waiting' : d.checks === 1 ? 'wrong' : 'ready';
}

/**
 * Whether the last check saw this record as written: all of them once ready, all but the wrong
 * one, and on the slow name's first look only the first.
 */
export function seen(status: DomainStatus, id: string, service: EmailService = 'ses'): boolean {
  if (status === 'ready') return true;
  if (status === 'wrong') return id !== WRONG_RECORD;
  return status === 'waiting' && id === recordsFor(service)[0]?.id;
}

export function reduceDomain(d: Domain, a: DomainAction): Domain {
  switch (a.type) {
    case 'domain-name':
      // A domain that gets mail elsewhere today keeps its provider for some inboxes first (C-117);
      // without that way, a subdomain is its safe one (C-101).
      return {
        ...d,
        name: a.name,
        receive: firstWay(d.receive, a.name),
        split: firstSplit(d.split, a.name),
      };
    case 'domain-start':
      return d.name.trim() ? { ...d, status: 'records', checks: 0 } : d;
    case 'domain-check': {
      // One Check looks for every record still out there: the sending ones and the receiving one.
      // A test mail out through the route is looked for too (C-117).
      const receive = checkReceive(d.receive, d.name);
      const split = reduceSplit(d.split, { type: 'domain-split-look' }, d.name);
      if (d.status === 'ready') return { ...d, receive, split };
      return { ...d, status: found(d), checks: d.checks + 1, receive, split };
    }
    case 'domain-skip':
      return { ...d, status: 'skipped' };
    case 'domain-seen':
      return fromServer(d) ? { ...d, serverSeen: true } : d;
    default:
      // The test mail goes only once sending is ready: Reach takes mail for a domain it found.
      if (a.type.startsWith('domain-split-'))
        return {
          ...d,
          split: reduceSplit(d.split, a as SplitAction, d.name, d.status === 'ready'),
        };
      // Another way, or its record asked for, leaves keeping the provider (C-117).
      return {
        ...d,
        receive: reduceReceive(d.receive, a as ReceiveAction, d.name),
        split:
          a.type === 'domain-receive-way' || a.type === 'domain-receive-start'
            ? { ...d.split, chosen: false }
            : d.split,
      };
  }
}

/**
 * Skipping closes the task, back on More, where "Skipped for now" shows (home says the rest); so
 * does closing the server's page, where More says her mail goes from the server's address.
 */
export function domainScreen(a: DomainAction): Screen | undefined {
  return a.type === 'domain-skip' || a.type === 'domain-seen' ? 'more' : undefined;
}

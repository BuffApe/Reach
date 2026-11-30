/**
 * Receiving on her own domain, in the domain slice of the store (C-101): which way mail comes in,
 * the receiving record from shown to found, and "Catch everything else". The fake DNS is the
 * sending side's: most names find the record at once; `notyet.example` shows it late, then wrong
 * after an hour, then right. A domain that already gets mail elsewhere is warned before anything
 * changes; moved anyway, its provider's record is still there at the first check, then gone.
 */

import { mailToday, type ReceiveWay, SUBDOMAIN } from './data/domain-receive.ts';
import { domain as sample } from './data/people.ts';

/** Not receiving; warned first; the record shown; not seen yet; wrong; receiving. */
export type ReceiveStatus = 'off' | 'elsewhere' | 'records' | 'waiting' | 'wrong' | 'on';

export interface Receive {
  status: ReceiveStatus;
  way: ReceiveWay;
  /** The subdomain's first part, as she types it. */
  sub: string;
  /** Mail for an address nobody made lands in Shared; off until the team turns it on. */
  catchAll: boolean;
  /** How many times she asked us to check the record. */
  checks: number;
}

export const noReceive: Receive = {
  status: 'off',
  way: 'domain',
  sub: SUBDOMAIN,
  catchAll: false,
  checks: 0,
};

export type ReceiveAction =
  | { type: 'domain-receive-way'; way: ReceiveWay }
  | { type: 'domain-receive-sub'; sub: string }
  | { type: 'domain-receive-start' }
  | { type: 'domain-receive-confirm' }
  | { type: 'domain-receive-change' }
  | { type: 'domain-receive-catch-all'; on: boolean };

/** The record is out there to find: shown, not seen yet, or wrong. */
export const looking = (r: Receive) =>
  r.status === 'records' || r.status === 'waiting' || r.status === 'wrong';

/** Moving all of it takes mail from her present provider: the record replaces its own. */
export const replaces = (r: Receive, domain: string) =>
  r.way === 'domain' && mailToday(domain) !== undefined;

/** The way picked first as she names her domain: a subdomain when it gets mail elsewhere today. */
export const firstWay = (r: Receive, domain: string): Receive =>
  r.status === 'off' ? { ...r, way: mailToday(domain) ? 'subdomain' : 'domain' } : r;

export function reduceReceive(r: Receive, a: ReceiveAction, domain: string): Receive {
  switch (a.type) {
    case 'domain-receive-way':
      // Another way, after the warning, goes back to the choices with nothing changed.
      return { ...r, way: a.way, status: r.status === 'elsewhere' ? 'off' : r.status, checks: 0 };
    case 'domain-receive-sub':
      return { ...r, sub: a.sub, checks: 0 };
    case 'domain-receive-start':
      return { ...r, status: replaces(r, domain) ? 'elsewhere' : 'records', checks: 0 };
    case 'domain-receive-confirm':
      return r.status === 'elsewhere' ? { ...r, status: 'records', checks: 0 } : r;
    case 'domain-receive-change':
      // Back to the choices before mail comes in: nothing was found, so nothing changes.
      return looking(r) ? { ...r, status: 'off', checks: 0 } : r;
    case 'domain-receive-catch-all':
      return { ...r, catchAll: a.on };
  }
}

/** What the fake DNS finds now: the slow name late, then wrong; a provider's record still in place. */
function found(r: Receive, domain: string): ReceiveStatus {
  if (replaces(r, domain)) return r.checks === 0 ? 'wrong' : 'on';
  if (domain.trim().toLowerCase() !== sample.slowName) return 'on';
  return r.checks === 0 ? 'waiting' : r.checks === 1 ? 'wrong' : 'on';
}

/** Check the record now, with the sending ones. */
export function checkReceive(r: Receive, domain: string): Receive {
  if (!looking(r)) return r;
  return { ...r, status: found(r, domain), checks: r.checks + 1 };
}

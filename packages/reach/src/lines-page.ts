/**
 * What More › Lines (C-060) works out from `channels`' lines and domains, one place for the app and
 * the console so they list the same lines in the same order and words. Pure: no server, no React.
 */

/** Whether a line works now, or waits for her own domain. */
export type LineStatus = 'ready' | 'waiting' | 'held';

/** What the page tells her under its heading, from where her domain stands. */
export type LinesNote = 'shared' | 'waiting' | 'ready';

/** What a line is for, in her words (`channels` says `social_sign_ups` and `founder`). */
export const PURPOSES = ['sales', 'support', 'signups', 'own'] as const;
export type Purpose = (typeof PURPOSES)[number];

const STORED = {
  sales: 'sales',
  support: 'support',
  signups: 'social_sign_ups',
  own: 'founder',
} as const satisfies Record<Purpose, string>;

/** `channels`' purpose for the one she chose. */
export const storedPurpose = (purpose: Purpose) => STORED[purpose];

/** Her word for a `channels` purpose; one it does not know is her own line. */
export const purposeOf = (stored: string): Purpose =>
  PURPOSES.find((purpose) => STORED[purpose] === stored) ?? 'own';

export interface LineLike {
  id: string;
  kind: string;
  address: string;
  purpose: string;
}

export interface DomainLike {
  id: string;
  name: string;
  status: string;
  lastReadyAt?: string | null;
}

const domainOfAddress = (address: string) => address.split('@').pop() ?? '';

export const domainForLine = <D extends DomainLike>(line: LineLike, domains: readonly D[]) =>
  line.kind === 'email'
    ? domains.find((domain) => domain.name === domainOfAddress(line.address))
    : undefined;

export const isHeldDomain = (domain: DomainLike) =>
  domain.status === 'wrong' && Boolean(domain.lastReadyAt);

export function lineStatus(domain?: DomainLike): LineStatus {
  if (!domain || domain.status === 'ready') return 'ready';
  return isHeldDomain(domain) ? 'held' : 'waiting';
}

/**
 * The lines to show, oldest first (`channels` lists the newest first), each with where it stands:
 * ready, or waiting while the domain it is on is not ready. Email addresses only: numbers, push and
 * in-app get their rows when they work. Once her own domain is ready her addresses on it are what
 * she talks through, so the shared one (on no domain of hers) is left out, as the approved prototype
 * has it. The note says where her domain stands: none yet, connecting, or ready.
 */
export function linesFor<L extends LineLike, D extends DomainLike>(
  lines: readonly L[],
  domains: readonly D[],
) {
  const ready = domains.some((domain) => domain.status === 'ready');
  const held = domains.find(isHeldDomain);
  const note: LinesNote = ready ? 'ready' : domains.length > 0 ? 'waiting' : 'shared';
  const rows = [...lines].reverse().flatMap((line) => {
    if (line.kind !== 'email') return [];
    const hers = domainForLine(line, domains);
    if ((ready || held) && !hers) return [];
    return [{ line, status: lineStatus(hers) }];
  });
  return { note, rows, held };
}

/** The addresses "Add an address" offers, in order, each with what it is for. Hers comes third. */
const OFFERED = (first: string) =>
  [
    { name: 'hello', purpose: 'sales' },
    { name: 'support', purpose: 'support' },
    { name: first, purpose: 'own' },
    { name: 'signup', purpose: 'signups' },
    { name: 'news', purpose: 'sales' },
  ] as const satisfies readonly { name: string; purpose: Purpose }[];

/**
 * The next address to add on her ready domain, or null when there is no ready domain or every one
 * offered is there: `domainId` to add it on, its `name` (before the @) and `channels`' purpose.
 */
export function nextAddress(
  lines: readonly LineLike[],
  domains: readonly DomainLike[],
  first: string,
  own?: LineLike,
) {
  const ready = domains.filter((d) => d.status === 'ready');
  const domain = (own && domainForLine(own, ready)) ?? ready[0];
  if (!domain) return null;
  const names = new Set(domains.map((d) => d.name));
  const have = new Set(
    lines
      .filter((line) => names.has(domainOfAddress(line.address)))
      .map((line) => line.address.split('@')[0]),
  );
  const hasOwn = own && domainForLine(own, domains);
  const next = OFFERED(first).find(
    (offer) => !(offer.purpose === 'own' && hasOwn) && !have.has(offer.name),
  );
  return next
    ? { domainId: domain.id, name: next.name, purpose: storedPurpose(next.purpose) }
    : null;
}

/** When a line answers, as `channels` keeps it: a zone and, for each weekday (0 is Sunday), its hours. */
export interface HoursLike {
  timezone: string;
  days: readonly { day: number; open: string; close: string }[];
}

/**
 * Hours in the words the screens have: any time (none set, or no days), weekdays between two times
 * (the same hours Monday to Friday and nothing else), or something else, which no screen sets yet.
 */
export function hoursKind(
  hours: HoursLike | null,
): { kind: 'any' } | { kind: 'weekdays'; from: string; to: string } | { kind: 'other' } {
  const [first] = hours?.days ?? [];
  if (!hours || !first) return { kind: 'any' };
  const weekdays =
    hours.days.length === 5 &&
    [1, 2, 3, 4, 5].every((day) =>
      hours.days.some((d) => d.day === day && d.open === first.open && d.close === first.close),
    );
  return weekdays ? { kind: 'weekdays', from: first.open, to: first.close } : { kind: 'other' };
}

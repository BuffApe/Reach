/**
 * Workspaces' lines as Reach's staff see them (C-128): each address, whose it is, what it is for,
 * and whether its domain is ready. Lumen Notes' are Maya's own lines (`own` in `lines.ts`), so the
 * console and her app never disagree. The purposes are her words, as the console's tab shows them.
 * Made up; `ape prototype data` reads this.
 */
import { own, type Purpose, sharedDomain } from './lines.ts';
import { maya } from './maya.ts';

export interface ConsoleLine {
  id: string;
  address: string;
  owner: { kind: 'team' } | { kind: 'member'; name: string };
  /** One of Reach's own purposes, never a word of the workspace's. */
  purpose: string;
  status: 'ready' | 'waiting';
}

/** What a line is for, as the console's tab says it in English (`admin.reach.workspace.lines.purpose.*`). */
const PURPOSE: Record<Purpose, string> = {
  sales: 'Sales',
  support: 'Support',
  signups: 'Sign-ups',
  own: 'Personal',
};

/** Maya's domain, which her own addresses wait for until it is checked. */
export const LUMEN_DOMAIN = 'lumennotes.example';
/** When she added it: the day she signed up, after the first email. */
export const LUMEN_DOMAIN_SINCE = '2026-11-14T14:10:00Z';

/** Maya's lines, from her app's: the team's, and her own by name. */
export const lumenLines = (status: ConsoleLine['status']): ConsoleLine[] =>
  own.map((line) => ({
    id: line.id,
    address: `${line.local}@${LUMEN_DOMAIN}`,
    owner: line.purpose === 'own' ? { kind: 'member', name: maya.name } : { kind: 'team' },
    purpose: PURPOSE[line.purpose],
    status,
  }));

/** The shared address a workspace sends from until its own are ready. */
export const sharedOf = (slug: string) => `${slug}@${sharedDomain}`;

/** One of Harbor Bikes' team addresses, ready. */
const harborTeam = (id: string, purpose: Purpose): ConsoleLine => ({
  id,
  address: `${id}@harborbikes.example`,
  owner: { kind: 'team' },
  purpose: PURPOSE[purpose],
  status: 'ready',
});

/**
 * Harbor Bikes' four lines, all ready: it stopped sending for its balance, not its domain. Each
 * purpose is one Reach has (service@ is its Support, rides@ its group rides' sign-up).
 */
export const harborLines: ConsoleLine[] = [
  harborTeam('sales', 'sales'),
  harborTeam('service', 'support'),
  harborTeam('rides', 'signups'),
  {
    id: 'sofia',
    address: 'sofia@harborbikes.example',
    owner: { kind: 'member', name: 'Sofia Lindqvist' },
    purpose: PURPOSE.own,
    status: 'ready',
  },
];

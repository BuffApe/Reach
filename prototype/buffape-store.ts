/**
 * BuffApe's own workspace in the prototype's store (C-087): whose phone it is, a record that breaks
 * on its product's domain, and its lines as that phone lists them. Its lines and team are
 * `data/buffape.ts`; the domain that can break is the page's own (`page.domain`), so fixing it is the
 * domain task's own Check (C-011). Pure like the rest.
 */
import type { LineStatus } from '../apps/app/src/screens/LinesView.tsx';
import {
  type BxLine,
  bxAddable,
  bxDomains,
  bxLines,
  bxProduct,
  bxTeam,
  bxWorkspace,
} from './data/buffape.ts';
import type { Purpose } from './data/lines.ts';
import { workspace } from './data/maya.ts';
import type { Member } from './data/team.ts';
import type { DomainStatus } from './domain-store.ts';
import type { Page } from './store.ts';

export type BuffApeAction =
  /** Whose phone it is: the owner's, a teammate's or the watcher's, by member id. */
  | { type: 'buffape-phone'; member: string }
  /** A record on its product's domain changed: the fake DNS no longer finds it as written. */
  | { type: 'buffape-break' };

/** The page is BuffApe's own workspace. */
export const isBuffApe = (page: Page): boolean => page.lines.set === 'buffape';

export const isBuffApeAction = (a: { type: string }): a is BuffApeAction =>
  a.type.startsWith('buffape-');

/** The open workspace's name, for the rail: BuffApe's, or Maya's. */
export const workspaceNameOf = (page: Page): string =>
  isBuffApe(page) ? bxWorkspace.name : workspace.name;

/** Where a member sits in BuffApe's team as its seed makes it; anyone added later comes after. */
const rank = (m: Member) => {
  const i = bxTeam.findIndex((b) => b.id === m.id);
  return i < 0 ? bxTeam.length : i;
};

/**
 * The phone's person: the owner first, then (for anyone else) them, then the rest in the seed's
 * order. `viewerOf` reads the first member who isn't the owner, so every screen agrees whose it is.
 */
function onPhoneOf(members: readonly Member[], me: Member): Member[] {
  const owner = members.filter((m) => m.role === 'owner');
  const rest = members
    .filter((m) => m.role !== 'owner' && m.id !== me.id)
    .sort((x, y) => rank(x) - rank(y));
  return me.role === 'owner' ? [...owner, ...rest] : [...owner, me, ...rest];
}

export function reduceBuffApe(page: Page, a: BuffApeAction): Page {
  if (!isBuffApe(page)) return page;
  switch (a.type) {
    case 'buffape-phone': {
      const me = page.team.members.find((m) => m.id === a.member);
      if (!me) return page;
      return {
        ...page,
        team: { ...page.team, members: onPhoneOf(page.team.members, me) },
        sendAs: { ...page.sendAs, viewer: me.role === 'owner' ? 'owner' : 'teammate' },
      };
    }
    case 'buffape-break':
      // Only a ready domain can break; one still being set up is the domain task's own.
      return page.domain.status === 'ready'
        ? { ...page, domain: { ...page.domain, status: 'wrong' } }
        : page;
  }
}

/** Its own domains connected: none yet (only Reach's shared address), being checked, or done. */
export type BxStage = 'shared' | 'waiting' | 'ready';

export function stageOf(status: DomainStatus): BxStage {
  if (status === 'none' || status === 'skipped') return 'shared';
  return status === 'ready' || status === 'wrong' ? 'ready' : 'waiting';
}

/** One of BuffApe's lines as a phone lists it. */
export interface BxShown {
  line: BxLine;
  address: string;
  /** Works now; waits for its domain the first time; or held, when its domain's record broke. */
  status: LineStatus;
  purpose: Purpose;
  /** A member's own; left out, the team's. */
  owner?: Member;
}

/**
 * Its lines, the team's first and then each sender's own, with the address it added. A line on its
 * product's domain is held while that domain's record is broken; the company's keep working. A
 * member's own address goes when they leave the team.
 */
export function bxShownLines(page: Page): BxShown[] {
  const status = page.domain.status;
  const stage = stageOf(status);
  const added = bxAddable.filter((x) => page.lines.added.includes(x.id));
  const all = [...bxLines.filter((x) => !x.owner), ...added, ...bxLines.filter((x) => x.owner)];
  return all.flatMap((line) => {
    const owner = line.owner ? page.team.members.find((m) => m.id === line.owner) : undefined;
    if (line.owner && !owner) return [];
    const domain = bxDomains.find((d) => d.id === line.domain)?.name ?? bxProduct.name;
    const held = line.domain === bxProduct.id && status === 'wrong';
    return [
      {
        line,
        address: `${line.local}@${domain}`,
        status: stage === 'waiting' ? 'waiting' : held ? 'held' : 'ready',
        purpose: page.lines.purposes[line.id] ?? line.purpose,
        ...(owner ? { owner } : {}),
      },
    ];
  });
}

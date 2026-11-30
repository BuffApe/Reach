/**
 * Which workspace this phone has open (C-126): Maya's team's, or Sam's own. The open one is the
 * page; the other waits whole, as he left it, and comes back when he switches. When he is no longer
 * on her team, hers drops off and his own opens, saying so once. Pure like the rest.
 */
import type { Page } from './store.ts';
import { ownPage } from './workspaces-own.ts';

export type WorkspaceId = 'team' | 'own';

export interface Workspaces {
  open: WorkspaceId;
  /** The other workspace's page as he left it; none until he first opens his own, or once hers dropped off. */
  away: Page | null;
  /** Hers dropped off: his own Home says so until he dismisses it. */
  dropped: boolean;
}

export const noWorkspaces: Workspaces = { open: 'team', away: null, dropped: false };

export type WorkspacesAction =
  | { type: 'workspaces-open'; id: WorkspaceId }
  /** Maya removed him: his app finds it at its next look at who he is (`GET /v1/me`). */
  | { type: 'workspaces-drop' }
  | { type: 'workspaces-dismiss' };

/** A page set aside: it never holds another page itself. */
const resting = (page: Page): Page => ({ ...page, workspaces: noWorkspaces });

export function reduceWorkspaces(page: Page, a: WorkspacesAction): Page {
  const w = page.workspaces;
  switch (a.type) {
    case 'workspaces-open': {
      if (a.id === w.open) return { ...page, screen: 'home' };
      // Refused, as the screens hide it: switching offline, and a team that dropped him (on his own
      // with nothing set aside), which is gone, not his own page under her name.
      if (page.net === 'offline' || (a.id === 'team' && !w.away)) return page;
      const next = w.away ?? ownPage(page);
      return {
        ...next,
        screen: 'home',
        workspaces: { open: a.id, away: resting(page), dropped: false },
      };
    }
    case 'workspaces-drop': {
      const own = w.open === 'own' ? page : (w.away ?? ownPage(page));
      return { ...own, screen: 'home', workspaces: { open: 'own', away: null, dropped: true } };
    }
    case 'workspaces-dismiss':
      return { ...page, workspaces: { ...w, dropped: false } };
  }
}

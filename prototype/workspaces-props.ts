/**
 * The workspaces as the views draw them (C-126): the ones the person on this phone belongs to, with
 * their role in each, the one open, More's head, the rail's head and a team that dropped off. Maya
 * has one, so nothing changes for her; Sam has hers and his own.
 */
import type { ShellWorkspace } from '../apps/app/src/screens/AppShell.tsx';
import type { WorkspaceItem } from '../apps/app/src/screens/WorkspacesView.tsx';
import { workspaceNameOf } from './buffape-store.ts';
import { ownWorkspace } from './data/join.ts';
import { maya, workspace } from './data/maya.ts';
import type { Role } from './data/team.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { viewerOf } from './sendas-owner.ts';
import type { Page } from './store.ts';
import type { WorkspaceId } from './workspaces-store.ts';

/** A workspace he belongs to: its name, his role, and whose it is when it isn't his own. */
interface Belongs {
  id: WorkspaceId;
  name: string;
  role: Role;
  /** The Owner's first name, for a team he joined. */
  first?: string;
}

/** Maya's team's page: the one open, or the one waiting while his own is open. */
const teamPage = (page: Page): Page | null =>
  page.workspaces.open === 'team' ? page : page.workspaces.away;

/** What `GET /v1/me` lists for the person on this phone: hers, then his own when he has one. */
function belongsOf(page: Page): Belongs[] {
  const team = teamPage(page);
  const me = team ? viewerOf(team) : undefined;
  const list: Belongs[] = [];
  if (team && me) {
    const first = me.role === 'owner' ? undefined : maya.firstName;
    // BuffApe's own workspace names itself (C-087).
    list.push({ id: 'team', name: workspaceNameOf(team), role: me.role, first });
  }
  // His own, kept since his own sign-up (C-124), or the one open now.
  const own = page.workspaces.open === 'own' || (team?.join.own && me?.role !== 'owner');
  if (own) list.push({ id: 'own', name: ownWorkspace.name, role: 'owner' });
  return list;
}

/** "Teammate · Maya’s team", "Owner · Your own". */
function lineOf(b: Belongs, c: Common): string {
  const role = c.t(`app.team.role.${b.role}`);
  return b.first
    ? c.t('app.workspaces.line.mate', { role, first: b.first })
    : c.t('app.workspaces.line.own', { role });
}

const openOf = (page: Page) => belongsOf(page).find((b) => b.id === page.workspaces.open);

/** The switcher's rows, the open one checked. */
export function workspaceItems(page: Page, c: Common): WorkspaceItem[] {
  return belongsOf(page).map((b) => ({
    id: b.id,
    name: b.name,
    line: lineOf(b, c),
    open: b.id === page.workspaces.open,
  }));
}

/** The rail's head: the open workspace's name and, with another, the way to switch. */
export function shellWorkspace(page: Page, c: Common): ShellWorkspace {
  const several = belongsOf(page).length > 1;
  return {
    name: openOf(page)?.name ?? workspace.name,
    onSwitch: several ? c.go('workspaces') : undefined,
  };
}

/** More's head: the open workspace and his place in it, only when there is another to switch to. */
export function moreWorkspace(page: Page, c: Common) {
  const open = openOf(page);
  if (!open || belongsOf(page).length < 2) return undefined;
  return { name: open.name, line: lineOf(open, c), onSwitch: c.go('workspaces') };
}

/** Home's notice once Maya's team dropped off: he is no longer on it, and his own opened. */
export function droppedNotice(page: Page, c: Common, dispatch: Dispatch) {
  if (!page.workspaces.dropped) return {};
  return {
    notice: {
      title: c.t('app.workspaces.dropped.title', { workspace: workspace.name }),
      body: c.t('app.workspaces.dropped.body', { own: ownWorkspace.name }),
    },
    onNotice: () => dispatch({ type: 'workspaces-dismiss' }),
  };
}

/** Balance's way to add money: the Owner's alone; anyone else is told who adds it (C-125). */
export function addMoney(page: Page, dispatch: Dispatch) {
  const me = viewerOf(page);
  if (!me || me.role === 'owner') return { onAdd: () => dispatch({ type: 'funds-add' }) };
  return { owner: { name: maya.name, first: maya.firstName, hue: maya.hue } };
}

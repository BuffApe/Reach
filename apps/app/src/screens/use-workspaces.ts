import { useAccountId, useAccountSwitch, useMe, useShell } from '@buffcore/app-shell';
import { listRights } from '@buffcore/contracts/identity';
import type { T } from '@buffcore/i18n';
import { useT } from '@buffcore/i18n/react';
import { getSite } from 'reach-extension/contract';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { roleOf } from './team-data.ts';
import type { WorkspaceItem } from './WorkspacesView.tsx';
import { writeOpen } from './workspace-choice.ts';

/** What one workspace says about itself: its business's name, and who owns it. */
interface Known {
  name?: string;
  ownerFirst?: string;
}

/** Whether the device has a connection; where it can't tell (a phone's runtime), it says yes. */
export function useOnline(): boolean {
  return useSyncExternalStore(watchConnection, connected, connected);
}

/** Said whenever the browser's connection comes or goes. A phone's runtime has no such events. */
function watchConnection(listener: () => void): () => void {
  window.addEventListener?.('online', listener);
  window.addEventListener?.('offline', listener);
  return () => {
    window.removeEventListener?.('online', listener);
    window.removeEventListener?.('offline', listener);
  };
}

const connected = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

/** "Teammate · Maya’s team", or "Owner · Your own"; just the role when the Owner is not known. */
export function lineOf(t: T, role: string, ownerFirst: string | undefined): string {
  const word = t(`app.team.role.${roleOf(role)}`);
  if (role === 'owner') return t('app.workspaces.line.own', { role: word });
  return ownerFirst ? t('app.workspaces.line.mate', { role: word, first: ownerFirst }) : word;
}

/** The name shown for a workspace whose business Reach has not read: whose it is, in words. */
export function nameOf(t: T, role: string, known: Known | undefined): string {
  if (known?.name) return known.name;
  if (role === 'owner') return t('app.workspaces.unnamed.own');
  return known?.ownerFirst
    ? t('app.workspaces.unnamed.team', { first: known.ownerFirst })
    : t('app.workspaces.unnamed.other');
}

/**
 * The workspaces he belongs to (C-126), from `GET /v1/me`: each with its business's name, his role and
 * the one open. Each one's name and Owner are asked of it with the call acting for it, once, when
 * there is more than one. Opening one makes every call act for it, and is kept on this device.
 */
export function useWorkspaces() {
  const t = useT();
  const { api } = useShell();
  const me = useMe();
  const open = useAccountId();
  const { setAccountId } = useAccountSwitch();
  const online = useOnline();
  const held = me.accounts.filter((a) => a.role);
  const ids = held.map((a) => a.id).join(',');
  const [known, setKnown] = useState<Record<string, Known>>({});
  // The client changes with the workspace open, and each is asked for itself, so it is read, not watched.
  const client = useRef(api);
  client.current = api;
  // The workspace this device was last told to keep open from here, and the name it was kept with.
  const kept = useRef<{ id: string; name: string } | null>(null);
  const userId = me.user.id;
  const person = useRef(userId);
  person.current = userId;

  useEffect(() => {
    const workspaces = ids === '' ? [] : ids.split(',');
    if (workspaces.length < 2) return;
    let live = true;
    for (const id of workspaces) {
      const as = client.current.withAccount(id);
      void Promise.all([
        as.call(getSite, {}).catch(() => null),
        as.call(listRights, { params: { accountId: id } }).catch(() => null),
      ]).then(([site, rights]) => {
        const owner = rights?.people.find((p) => p.role === 'owner' && p.name)?.name;
        const found: Known = {
          ...(site?.profile?.businessName ? { name: site.profile.businessName } : {}),
          ...(owner ? { ownerFirst: owner.split(' ')[0] ?? owner } : {}),
        };
        if (live) setKnown((now) => ({ ...now, [id]: found }));
        // Opened before its name arrived: what the device kept is the name it has now. This is not
        // tied to the page, which has usually gone to Home by the time a slow name comes.
        const was = kept.current;
        if (found.name && was?.id === id && was.name !== found.name) {
          was.name = found.name;
          void writeOpen(person.current, { id, name: found.name });
        }
      });
    }
    return () => {
      live = false;
    };
  }, [ids]);

  const items: WorkspaceItem[] = held.map((a) => ({
    id: a.id,
    name: nameOf(t, a.role, known[a.id]),
    line: lineOf(t, a.role, known[a.id]?.ownerFirst),
    open: a.id === open,
  }));

  const latest = useRef({ items, online, setAccountId });
  latest.current = { items, online, setAccountId };

  return {
    items,
    /** Only someone in two has anything to switch to. */
    many: items.length > 1,
    current: items.find((item) => item.open),
    online,
    /** Open one: every call acts for it from now on, and this device keeps it open. */
    open(id: string) {
      // A press can reach the render before the one on screen (a row takes its handler in an effect),
      // so what is open and named is read as it is now, never as that render had it.
      const now = latest.current;
      const item = now.items.find((one) => one.id === id);
      if (!item || item.open || !now.online) return;
      if (now.setAccountId(id)) {
        kept.current = { id, name: item.name };
        void writeOpen(person.current, { id, name: item.name });
      }
    },
  };
}

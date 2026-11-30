import { useAccountId, useAccountSwitch, useMe, useShell } from '@buffcore/app-shell';
import { useRoute } from '@buffcore/sdk/react';
import { getSite } from 'reach-extension/contract';
import { useEffect, useRef } from 'react';
import {
  dismissDropped,
  loadDropped,
  markDropped,
  readOpen,
  useDropped,
  writeOpen,
} from './workspace-choice.ts';

/**
 * The workspace open (C-126), kept in the signed-in sections, once `GET /v1/me` has answered:
 * - the one he had open on this device opens again;
 * - if he is no longer on that team it has dropped off: his own opens (BuffCore's default), and Home
 *   says so once;
 * - its business's name is what the rail's head shows, and what the device keeps for that notice.
 */
export function useOpenWorkspace(): { name: string | undefined; several: boolean } {
  const me = useMe();
  const open = useAccountId();
  const { setAccountId } = useAccountSwitch();
  const { api } = useShell();
  const userId = me.user.id;
  const ids = me.accounts
    .filter((a) => a.role)
    .map((a) => a.id)
    .join(',');
  const name = useRoute(api, getSite, {}).data?.profile?.businessName || undefined;
  // What is open now, read when the device has answered. It is not what makes this run again: a phone's
  // store answers late, and a choice he has just made must not be undone by what it held before.
  const now = useRef({ open, setAccountId });
  now.current = { open, setAccountId };

  // Runs when the workspaces he belongs to change, which is when a team can drop off.
  useEffect(() => {
    let live = true;
    void loadDropped(userId);
    void readOpen(userId).then((saved) => {
      if (!live || !saved) return;
      if (ids.split(',').includes(saved.id)) {
        if (saved.id !== now.current.open) now.current.setAccountId(saved.id);
        return;
      }
      void writeOpen(userId, null);
      markDropped(userId, saved.name);
    });
    return () => {
      live = false;
    };
  }, [userId, ids]);

  // What the device remembers is the name he saw, so the notice can say which team it was.
  useEffect(() => {
    if (!name || !open) return;
    void readOpen(userId).then((saved) => {
      if (saved?.id === open && saved.name !== name) void writeOpen(userId, { id: open, name });
    });
  }, [name, open, userId]);

  return { name, several: ids.includes(',') };
}

/** Home's notice that a team he was on dropped off, with the way to dismiss it. */
export function useDroppedNotice(): { name: string; dismiss: () => void } | undefined {
  const name = useDropped();
  const { user } = useMe();
  return name ? { name, dismiss: () => dismissDropped(user.id) } : undefined;
}

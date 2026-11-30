import { useAccountId, useMe, useShell } from '@buffcore/app-shell';
import { listRights } from '@buffcore/contracts/identity';
import { useRoute } from '@buffcore/sdk/react';
import type { TeamRole } from './TeamRoles.tsx';
import { roleOf } from './team-data.ts';

/** The workspace open (C-126) and the person's role in it. A call acts for it, so each screen asks here. */
export function useWorkspace(): { accountId: string; role: TeamRole; isOwner: boolean } {
  const me = useMe();
  const accountId = useAccountId() ?? '';
  const role = roleOf(me.accounts.find((a) => a.id === accountId)?.role);
  return { accountId, role, isOwner: role === 'owner' };
}

/**
 * Who adds money and manages the team in the workspace open (C-125): its Owner, for a screen that
 * tells a Teammate or a Watcher whom to ask. Nothing is asked of the Owner herself.
 */
export function useOwner(): { name: string; first: string } | undefined {
  const { api } = useShell();
  const { accountId, isOwner } = useWorkspace();
  const rights = useRoute(
    api,
    listRights,
    { params: { accountId } },
    { enabled: !isOwner && accountId !== '' },
  );
  const owner = rights.data?.people.find((p) => p.role === 'owner' && p.name);
  const name = owner?.name ?? undefined;
  return name ? { name, first: name.split(' ')[0] ?? name } : undefined;
}

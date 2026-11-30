import { ErrorState, Loading, useAdmin } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listWorkspaceLines } from 'channels-extension/contract';
import { listWorkspaceBalance, OPERATIONS_ZONE } from 'reach-extension/contract';
import { purposeOf } from 'reach-extension/lines-page';
import { OwnersOnly } from './OwnersOnly.tsx';
import { WorkspaceBalanceView } from './WorkspaceBalanceView.tsx';
import { WorkspaceLinesView } from './WorkspaceLinesView.tsx';

/** Whether the operator looking is an Owner: the tabs' reads are the Owner's (C-125). */
export function useOwnerOperator(): boolean {
  const { me } = useAdmin();
  return me.operator?.roles.includes('owner') ?? false;
}

/**
 * A workspace's Lines tab on BuffCore's account page (C-128). The addresses are contact data: the
 * route is an audited read, and the page around the tab shows the one audit line. Only an Owner
 * reads them: anyone else (Support, from `/sending`) reads one line that says so (CONSOLE-01).
 */
export function WorkspaceLinesTab({ id }: { id: string }) {
  const t = useT();
  const { api } = useAdmin();
  const owner = useOwnerOperator();
  const read = useRoute(api, listWorkspaceLines, { params: { accountId: id } }, { enabled: owner });
  if (!owner) return <OwnersOnly tab="lines" />;
  if (read.isPending) return <Loading />;
  if (read.error) return <ErrorState error={read.error} onRetry={() => void read.refetch()} />;
  const { lines, waitingDomain, waitingSince, shared } = read.data;
  return (
    <WorkspaceLinesView
      lines={lines.map((line) => ({
        ...line,
        // What it is for, in the words Maya's own Lines page uses.
        purpose: t(`admin.reach.workspace.lines.purpose.${purposeOf(line.purpose)}`),
      }))}
      {...(waitingDomain ? { waitingDomain } : {})}
      {...(waitingSince ? { waitingSince } : {})}
      shared={shared ?? t('admin.reach.workspace.lines.noShared')}
    />
  );
}

/**
 * A workspace's Balance tab on BuffCore's account page (C-128): every entry, from the starter credit.
 * Only an Owner reads it; anyone else reads one line that says so (CONSOLE-01).
 */
export function WorkspaceBalanceTab({ id }: { id: string }) {
  const { api } = useAdmin();
  const owner = useOwnerOperator();
  const read = useRoute(
    api,
    listWorkspaceBalance,
    { params: { accountId: id } },
    { enabled: owner },
  );
  if (!owner) return <OwnersOnly tab="balance" />;
  if (read.isPending) return <Loading />;
  if (read.error) return <ErrorState error={read.error} onRetry={() => void read.refetch()} />;
  // Times are in the one zone the console's money pages name (C-129), counted from when the ledger
  // was read, so what the tab says about the year doesn't move with the clock.
  const now = read.dataUpdatedAt ? new Date(read.dataUpdatedAt).toISOString() : undefined;
  return (
    <WorkspaceBalanceView
      entries={read.data.entries}
      timeZone={OPERATIONS_ZONE}
      {...(now ? { now } : {})}
    />
  );
}

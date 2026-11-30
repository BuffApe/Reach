import { ErrorState, Loading, useAdmin } from '@buffcore/admin-shell';
import { useRoute } from '@buffcore/sdk/react';
import { listTopups } from 'reach-extension/contract';
import { AUDIT_PATH } from './MoneyScreen.tsx';
import { openReceipt, toRow } from './money-rows.ts';
import { OwnersOnly } from './OwnersOnly.tsx';
import { useRefundFlow } from './refund-flow.ts';
import { WorkspaceMoneyView } from './WorkspaceMoneyView.tsx';
import { useOwnerOperator } from './WorkspaceTabs.tsx';

/**
 * A workspace's Money tab on BuffCore's account page (C-129): its own top-ups from the first, and a
 * refund where money is left. The owners' names are contact data: the read is audited, and the page
 * around the tab shows the one audit line. `reach.list_topups` is the Owner's: anyone else (Support,
 * from `/sending`) reads one line that says so, never a refused read (CONSOLE-01).
 */
export function WorkspaceMoneyTab({ id }: { id: string }) {
  const { api } = useAdmin();
  const owner = useOwnerOperator();
  const read = useRoute(api, listTopups, { query: { accountId: id } }, { enabled: owner });
  const rows = (read.data?.items ?? []).map(toRow);
  const flow = useRefundFlow(rows, async () => {
    const again = await read.refetch();
    return (again.data?.items ?? []).map(toRow);
  });
  if (!owner) return <OwnersOnly tab="money" />;
  if (read.isPending) return <Loading />;
  if (read.error) return <ErrorState error={read.error} onRetry={() => void read.refetch()} />;
  return (
    <WorkspaceMoneyView
      rows={rows}
      timeZone={read.data.timeZone}
      now={read.data.readAt}
      {...(flow.done ? { done: flow.done } : {})}
      {...(flow.refund ? { refund: flow.refund } : {})}
      onReceipt={openReceipt}
      onOpenAudit={() => window.location.assign(AUDIT_PATH)}
      onRefund={flow.onRefund}
      onDone={flow.onDone}
    />
  );
}

import { ErrorState, Loading, useAdmin } from '@buffcore/admin-shell';
import { useRoute } from '@buffcore/sdk/react';
import { listTopups } from 'reach-extension/contract';
import { MARKUP_PERCENT } from 'reach-extension/markup';
import { useState } from 'react';
import { type MoneyPeriod, MoneyView } from './MoneyView.tsx';
import { openReceipt, toRow } from './money-rows.ts';
import { useRefundFlow } from './refund-flow.ts';
import { accountPath } from './WorkspacesScreen.tsx';
import { useOwnerOperator } from './WorkspaceTabs.tsx';

/** Where BuffCore's audit log is in the console: a refund made in Reach has an entry there. */
export const AUDIT_PATH = '/operations/audit';

/**
 * `/money` on live data (C-129): every top-up across workspaces and a period's totals, read from
 * `reach.list_topups` in the one zone it names, and the refund flow over the list. Only an Owner gives
 * money back: anyone else who reaches the page reads why, and no row offers a refund (CONSOLE-01).
 */
export function MoneyScreen() {
  const { api } = useAdmin();
  const canRefund = useOwnerOperator();
  const [period, setPeriod] = useState<MoneyPeriod>('month');
  const read = useRoute(api, listTopups, { query: { period } });
  const rows = (read.data?.items ?? []).map(toRow);
  const flow = useRefundFlow(rows, async () => {
    const again = await read.refetch();
    return (again.data?.items ?? []).map(toRow);
  });
  if (read.isPending) return <Loading />;
  if (read.error) return <ErrorState error={read.error} onRetry={() => void read.refetch()} />;
  const { range, timeZone, totals, readAt } = read.data;
  return (
    <MoneyView
      period={period}
      range={range}
      timeZone={timeZone}
      now={readAt}
      totals={totals}
      markup={MARKUP_PERCENT / 100}
      rows={rows}
      canRefund={canRefund}
      {...(flow.done ? { done: flow.done } : {})}
      {...(flow.refund ? { refund: flow.refund } : {})}
      onPeriod={setPeriod}
      // BuffCore gives a product no way to move to an account's page but its address.
      onOpenWorkspace={(id) => window.location.assign(accountPath(id))}
      onOpenAudit={() => window.location.assign(AUDIT_PATH)}
      onReceipt={openReceipt}
      onRefund={flow.onRefund}
      onDone={flow.onDone}
    />
  );
}

import { ErrorState, Loading, useAdmin } from '@buffcore/admin-shell';
import { useRoute } from '@buffcore/sdk/react';
import { listSending } from 'reach-extension/contract';
import { SendingView } from './SendingView.tsx';
import { accountPath } from './WorkspacesScreen.tsx';

/** Where a workspace's Sending tab opens: BuffCore's account page, on Reach's tab. */
export const sendingTabPath = (id: string) => `${accountPath(id)}&tab=sending`;

/**
 * `/sending` on the console (C-130), read from `reach.list_sending`: every workspace that sent, was held or is paused
 * in the last 7 days, worst first, with Reach's own week above. Counts and rates only. The Owner and Support roles
 * read it; a row opens the workspace's Sending tab.
 */
export function SendingScreen() {
  const { api } = useAdmin();
  const read = useRoute(api, listSending, { query: {} });
  if (read.isPending) return <Loading />;
  if (read.error) return <ErrorState error={read.error} onRetry={() => void read.refetch()} />;
  const { rows, range, timeZone } = read.data;
  return (
    <SendingView
      rows={rows}
      range={range}
      timeZone={timeZone}
      // BuffCore gives a product no way to move to its account page but the address.
      onOpen={(id) => window.location.assign(sendingTabPath(id))}
    />
  );
}

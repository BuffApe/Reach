import { ErrorState, Loading, useAdmin } from '@buffcore/admin-shell';
import { useRoute } from '@buffcore/sdk/react';
import { listSending, pauseSending, resumeSending } from 'reach-extension/contract';
import { useState } from 'react';
import { WorkspaceSendingView } from './WorkspaceSendingView.tsx';

/** The pause or resume being asked about, and where it stands: the dialog's own state, over the tab. */
interface Asking {
  mode: 'pause' | 'resume';
  reason: string;
  /** OK was pressed before a reason was given. */
  tried: boolean;
  busy: boolean;
  /** The last write failed; nothing changed. */
  failed: boolean;
}

const fresh = (mode: Asking['mode']): Asking => ({
  mode,
  reason: '',
  tried: false,
  busy: false,
  failed: false,
});

/**
 * A workspace's Sending tab on BuffCore's account page (C-130), read from `reach.list_sending` for that workspace:
 * its 7 days, its pause and what waits. Only an Owner pauses or resumes, asked on the route as well as here; anyone
 * else reads one line that says why there is no button. A write that fails changes nothing and the dialog says so.
 */
export function WorkspaceSendingTab({ id }: { id: string }) {
  const { api, me } = useAdmin();
  const read = useRoute(api, listSending, { query: { accountId: id } });
  const [asking, setAsking] = useState<Asking | null>(null);
  const [done, setDone] = useState<'paused' | 'resumed' | undefined>();
  if (read.isPending) return <Loading />;
  if (read.error) return <ErrorState error={read.error} onRetry={() => void read.refetch()} />;
  const { rows, range, timeZone, supportEmail } = read.data;
  const row = rows[0];
  if (!row)
    return <ErrorState error={new Error('not_found')} onRetry={() => void read.refetch()} />;

  const change = (patch: Partial<Asking>) => setAsking((was) => (was ? { ...was, ...patch } : was));
  const send = async (mode: Asking['mode'], reason: string) => {
    change({ busy: true, failed: false });
    try {
      const call = { params: { accountId: id }, body: { reason } };
      if (mode === 'pause') await api.call(pauseSending, call);
      else await api.call(resumeSending, call);
      setAsking(null);
      setDone(mode === 'pause' ? 'paused' : 'resumed');
      await read.refetch();
    } catch {
      change({ busy: false, failed: true });
    }
  };

  return (
    <WorkspaceSendingView
      row={row}
      range={range}
      timeZone={timeZone}
      canPause={me.operator?.roles.includes('owner') ?? false}
      {...(done ? { done, onDone: () => setDone(undefined) } : {})}
      {...(asking
        ? {
            dialog: {
              mode: asking.mode,
              workspace: row.workspace,
              owner: row.owner,
              supportEmail,
              ...(row.due ? { due: row.due } : {}),
              ...(row.pause?.by === 'rule' ? { rulePaused: row.pause.on } : {}),
              reason: asking.reason,
              tried: asking.tried,
              busy: asking.busy,
              failed: asking.failed,
              onReason: (reason: string) => change({ reason }),
              onOk: (reason: string) => void send(asking.mode, reason),
              onMissing: () => change({ tried: true }),
              onCancel: () => setAsking(null),
            },
          }
        : {})}
      onPause={() => setAsking(fresh('pause'))}
      onResume={() => setAsking(fresh('resume'))}
    />
  );
}

import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import type { TopupRow } from './money.ts';
import {
  RefundDialog,
  type RefundDialogProps,
  type RefundDone,
  RefundDoneLine,
} from './RefundDialog.tsx';
import { TopupList } from './TopupList.tsx';
import { ZoneLine } from './ZoneLine.tsx';

export interface WorkspaceMoneyViewProps {
  /** The workspace's own top-ups, newest first. */
  rows: readonly TopupRow[];
  /** The zone the workspace's times are in, the Balance tab's too. */
  timeZone: string;
  now: string;
  /** What the last refund did, after it worked. */
  done?: RefundDone;
  /** The refund being asked about, over the tab; none while nothing is. */
  refund?: Omit<RefundDialogProps, 'timeZone' | 'now'>;
  onReceipt: (url: string) => void;
  onOpenAudit: (topupId: string) => void;
  /** Only an Owner gives money back; without it no row offers to. */
  onRefund?: (topupId: string) => void;
  onDone?: () => void;
}

/**
 * A workspace's Money tab on its page (C-129): what it paid in and what went back, each with
 * Stripe's receipt, and a refund where money is left. The same list as `/money`, when first, in
 * the zone it names.
 */
export function WorkspaceMoneyView(p: WorkspaceMoneyViewProps) {
  const t = useT();
  const { locale } = useLocale();
  // Every row carries the workspace's balance now: the most any refund can give back (CONSOLE-07).
  const [first] = p.rows;
  return (
    <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
      {p.done ? (
        <RefundDoneLine done={p.done} {...(p.onDone ? { onDismiss: p.onDone } : {})} />
      ) : null}
      {first ? (
        <ZoneLine
          timeZone={p.timeZone}
          lead={t('admin.reach.workspace.money.balance', {
            amount: formatMoney(locale, first.balanceCents, 'USD'),
          })}
        />
      ) : null}
      <TopupList
        rows={p.rows}
        timeZone={p.timeZone}
        now={p.now}
        onReceipt={p.onReceipt}
        onOpenAudit={p.onOpenAudit}
        {...(p.onRefund ? { onRefund: p.onRefund } : {})}
      />
      {p.refund ? <RefundDialog timeZone={p.timeZone} now={p.now} {...p.refund} /> : null}
    </div>
  );
}

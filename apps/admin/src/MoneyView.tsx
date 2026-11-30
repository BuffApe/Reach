import { Icon, Metrics, Page, Select } from '@buffcore/admin-shell';
import { formatDate, formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import type { CSSProperties } from 'react';
import type { TopupRow } from './money.ts';
import {
  RefundDialog,
  type RefundDialogProps,
  type RefundDone,
  RefundDoneLine,
} from './RefundDialog.tsx';
import { TopupList } from './TopupList.tsx';
import { ZoneLine } from './ZoneLine.tsx';

export type MoneyPeriod = 'month' | 'week' | 'last-month';

/** A period's numbers, in cents: top-ups paid and given back, and what draws cost Reach. */
export interface MoneyTotals {
  /** How many top-ups were paid, and how much they came to. */
  paid: number;
  paidCents: number;
  refundedCents: number;
  /** What workspaces were charged for what they spent: Reach's cost plus the markup. */
  chargedCents: number;
  costCents: number;
  markupCents: number;
  /**
   * What Reach paid out of its own pocket in the period (CONSOLE-10): Stripe's fees kept on refunds,
   * a lost dispute's fee, and refunds from outside Reach beyond what a balance held.
   */
  reachPaidCents?: number;
}

export interface MoneyViewProps {
  period: MoneyPeriod;
  /** The period's first moment and its end, as days in `timeZone`. */
  range: { from: string; to: string };
  /** The one zone the page's days and times are in, named under the totals. */
  timeZone: string;
  now: string;
  totals: MoneyTotals;
  /** The markup on everything metered (C-122), as a fraction: 0.2. */
  markup: number;
  rows: readonly TopupRow[];
  /** Only an Owner gives money back; anyone else sees why no row offers to. */
  canRefund: boolean;
  /** What the last refund did, after it worked. */
  done?: RefundDone;
  /** The refund being asked about, over the page; none while nothing is. */
  refund?: Omit<RefundDialogProps, 'timeZone' | 'now'>;
  onPeriod: (period: MoneyPeriod) => void;
  onOpenWorkspace: (workspaceId: string) => void;
  onOpenAudit: (topupId: string) => void;
  onReceipt: (url: string) => void;
  onRefund: (topupId: string) => void;
  onDone?: () => void;
}

const PERIODS: readonly MoneyPeriod[] = ['month', 'week', 'last-month'];
const quiet: CSSProperties = {
  display: 'flex',
  gap: 'var(--space-2)',
  alignItems: 'center',
  color: 'var(--text-muted)',
};

/**
 * `/money` (C-129): the money that comes in and what Reach earns on it. A period's totals first, in
 * one named zone, then every top-up across workspaces with Stripe's receipt, and for an Owner a
 * refund on each that still has something to give back. BuffCore's Payments keeps plans and failed
 * renewals; this is the rest.
 */
export function MoneyView(p: MoneyViewProps) {
  const t = useT();
  const { locale } = useLocale();
  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  const day = (at: string) =>
    formatDate(locale, at, { month: 'short', day: 'numeric', timeZone: p.timeZone });
  const last = new Date(Date.parse(p.range.to) - 1).toISOString();
  const { totals } = p;
  return (
    <Page
      title={t('admin.reach.money.title')}
      sub={t('admin.reach.money.sub')}
      // Owners' names are contact data: reading the list is recorded (CONSOLE-16).
      audit
      actions={
        <Select
          label={t('admin.reach.money.period')}
          labelHidden
          size="sm"
          value={p.period}
          options={PERIODS.map((value) => ({
            value,
            label: t(`admin.reach.money.period.${value}`),
          }))}
          // The menu offers only these periods.
          onChange={(v) => p.onPeriod(v as MoneyPeriod)}
        />
      }
    >
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        {p.done ? (
          <RefundDoneLine done={p.done} {...(p.onDone ? { onDismiss: p.onDone } : {})} />
        ) : null}
        <Metrics
          label={t('admin.reach.money.totals', { from: day(p.range.from), to: day(last) })}
          items={[
            {
              label: t('admin.reach.money.taken'),
              value: money(totals.paidCents - totals.refundedCents),
              detail:
                totals.refundedCents > 0
                  ? t('admin.reach.money.taken.back', {
                      paid: money(totals.paidCents),
                      count: totals.paid,
                      back: money(totals.refundedCents),
                    })
                  : t('admin.reach.money.taken.paid', {
                      paid: money(totals.paidCents),
                      count: totals.paid,
                    }),
            },
            {
              label: t('admin.reach.money.cost'),
              value: money(totals.costCents),
              detail: t('admin.reach.money.cost.detail', { amount: money(totals.chargedCents) }),
            },
            {
              label: t('admin.reach.money.markup'),
              value: money(totals.markupCents),
              detail: totals.reachPaidCents ? (
                <span style={{ display: 'grid' }}>
                  <span>{t('admin.reach.money.markup.detail', { rate: p.markup })}</span>
                  <span>
                    {t('admin.reach.money.reachPaid', { amount: money(totals.reachPaidCents) })}
                  </span>
                </span>
              ) : (
                t('admin.reach.money.markup.detail', { rate: p.markup })
              ),
            },
          ]}
        />
        {/* Named only where a day or a time is on screen (CONSOLE-07). */}
        {p.rows.length > 0 ? <ZoneLine timeZone={p.timeZone} /> : null}
        {p.canRefund ? null : (
          <p style={{ ...quiet, margin: 0 }}>
            <Icon name="shield-check" />
            {t('admin.reach.money.ownersOnly')}
          </p>
        )}
        <TopupList
          rows={p.rows}
          showWorkspace
          timeZone={p.timeZone}
          now={p.now}
          onOpenWorkspace={p.onOpenWorkspace}
          onOpenAudit={p.onOpenAudit}
          onReceipt={p.onReceipt}
          {...(p.canRefund ? { onRefund: p.onRefund } : {})}
        />
      </div>
      {p.refund ? <RefundDialog timeZone={p.timeZone} now={p.now} {...p.refund} /> : null}
    </Page>
  );
}

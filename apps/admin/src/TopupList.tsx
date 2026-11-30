import { Button, Chip, DataList, EmptyState, IconButton } from '@buffcore/admin-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { type CSSProperties, type SyntheticEvent, useState } from 'react';
import { refundable, retryOf, stateOf, type TopupRow } from './money.ts';
import { NameCell } from './NameCell.tsx';
import { useWhen, type When } from './when.ts';

export interface TopupListProps {
  rows: readonly TopupRow[];
  /** On `/money`, whose each is, first; a workspace's own Money tab leaves it out. */
  showWorkspace?: boolean;
  /** The one zone every time on the page is in, which the page names. */
  timeZone: string;
  /** The time now: a time in this year leaves its year out. */
  now: string;
  onOpenWorkspace?: (workspaceId: string) => void;
  onReceipt: (url: string) => void;
  /** Opens the audit entry of a refund made in Reach: who, when and why. */
  onOpenAudit?: (topupId: string) => void;
  /**
   * Only the Owner refunds; without it no row offers to. It opens the sheet: a new press, or for a
   * row waiting on Stripe that same press again.
   */
  onRefund?: (topupId: string) => void;
}

/** In line with the row's words, whatever the chip's or the glyph's height. */
const inline: CSSProperties = {
  display: 'inline-flex',
  gap: 'var(--space-2)',
  alignItems: 'center',
  verticalAlign: 'middle',
};
const quiet: CSSProperties = { color: 'var(--text-muted)' };
/** When, on `/money`: after the amount, a step quieter than it. */
const caption: CSSProperties = { ...quiet, fontSize: 'var(--font-size-caption)' };

type Money = (cents: number) => string;

/** What went back, and from where: when and who, then what Reach paid beyond it, if anything. */
function refundLine(
  row: TopupRow,
  at: string,
  when: When,
  t: ReturnType<typeof useT>,
  money: Money,
) {
  // In Reach, staff by name; outside it, Stripe's Dashboard or a dispute the bank won.
  const who =
    row.refundedBy ??
    t(row.lostDispute ? 'admin.reach.money.lostDispute' : 'admin.reach.money.inStripe');
  return [
    when(at, false),
    who,
    row.beyondCents ? t('admin.reach.money.beyond', { amount: money(row.beyondCents) }) : '',
    row.disputeFeeCents
      ? t('admin.reach.money.disputeFee', { fee: money(row.disputeFeeCents) })
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The state in words: Paid is plain; a failure says why, and a refund says when and by whom. */
function State({ row, when }: { row: TopupRow; when: When }) {
  const t = useT();
  const { locale } = useLocale();
  const money: Money = (cents) => formatMoney(locale, cents, 'USD');
  const state = stateOf(row);
  const failed = row.refundFailed;
  if (state === 'paid' && failed)
    // A refund that went, then failed: the money came back, and the row says whose and when.
    return (
      <span style={inline}>
        {t('admin.reach.money.state.paid')}
        <span style={quiet}>
          {t('admin.reach.money.refundFailed', {
            when: when(failed.at, false),
            who: failed.by,
            amount: money(failed.cents),
          })}
        </span>
      </span>
    );
  if (state === 'paid') return <>{t('admin.reach.money.state.paid')}</>;
  if (row.status === 'paid' && row.waiting)
    return (
      <span style={inline}>
        <Chip size="sm" tone="attention" icon="clock">
          {t('admin.reach.money.state.waiting')}
        </Chip>
        <span style={quiet}>
          {t('admin.reach.money.waitingFor', {
            when: when(row.waiting.at, false),
            who: row.waiting.by,
            amount: money(row.waiting.cents),
          })}
        </span>
      </span>
    );
  if (state === 'failed')
    return (
      <span style={inline}>
        <Chip size="sm" tone="error" icon="circle-alert">
          {t('admin.reach.money.state.failed')}
        </Chip>
        {row.declined ? (
          <span style={quiet}>{t(`admin.reach.money.declined.${row.declined}`)}</span>
        ) : null}
      </span>
    );
  // A bank that won a dispute took it: nobody gave it back (CONSOLE-10).
  return (
    <span style={inline}>
      <Chip size="sm" tone="neutral" icon="rotate-ccw">
        {row.lostDispute
          ? t('admin.reach.money.state.takenBack')
          : state === 'refunded'
            ? t('admin.reach.money.state.refunded')
            : t('admin.reach.money.state.part', { amount: money(row.refundedCents) })}
      </Chip>
      {row.refundedAt ? (
        <span style={quiet}>{refundLine(row, row.refundedAt, when, t, money)}</span>
      ) : null}
    </span>
  );
}

/** Keeps a button's click and keys in its row from opening the row's workspace too. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

/** A paid one's amount opens Stripe's receipt: the amount is what it is a receipt for. */
function Amount({ row, onReceipt }: Pick<TopupListProps, 'onReceipt'> & { row: TopupRow }) {
  const t = useT();
  const { locale } = useLocale();
  const amount = formatMoney(locale, row.amountCents, 'USD');
  const { receipt } = row;
  // A quiet underline, in ink only under the pointer or the keyboard's focus.
  const [hot, setHot] = useState(false);
  if (!receipt) return <>{amount}</>;
  return (
    <a
      href={receipt}
      aria-label={t('admin.reach.money.seeReceipt', { amount })}
      style={{
        color: 'inherit',
        textDecorationColor: hot ? 'currentColor' : 'var(--border-default)',
      }}
      onMouseEnter={() => setHot(true)}
      onMouseLeave={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
      onClick={(e) => {
        stop(e);
        e.preventDefault();
        onReceipt(receipt);
      }}
      onKeyDown={stop}
    >
      {amount}
    </a>
  );
}

/**
 * What a row offers: a refund of what can still go back, starting at the column's one start edge,
 * then the audit log for a refund made in Reach, at the column's end (CONSOLE-15).
 */
function Act({
  row,
  onOpenAudit,
  onRefund,
}: Pick<TopupListProps, 'onOpenAudit' | 'onRefund'> & { row: TopupRow }) {
  const t = useT();
  const { locale } = useLocale();
  const state = stateOf(row);
  const max = refundable(row);
  const give = state === 'paid' || state === 'part' ? onRefund : undefined;
  // Waiting on Stripe: only that same press again, never a new one, so it can't go twice, and only
  // while it still fits what can go back (the sheet's rule); otherwise the row just waits.
  const retry = state === 'waiting' && retryOf(row) !== null ? row.waiting : undefined;
  // A refund made in Reach has an entry in Reach's audit, a failed one too; Stripe's Dashboard none.
  const audited = (row.refundedAt && row.refundedBy) || row.refundFailed;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only keeps the row's own click and keys from opening the workspace; the buttons inside take them.
    <span
      style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}
      onClick={stop}
      onKeyDown={stop}
    >
      {onRefund && retry ? (
        <Button variant="ghost" size="sm" icon="rotate-ccw" onClick={() => onRefund(row.id)}>
          {t('admin.reach.money.refused.again', {
            amount: formatMoney(locale, retry.cents, 'USD'),
          })}
        </Button>
      ) : null}
      {/* Where a button's glyph would start, so the column has one start edge. */}
      {give && max === 0 ? (
        <span style={{ ...quiet, paddingInlineStart: 'var(--space-3)' }}>
          {t('admin.reach.money.nothingLeft')}
        </span>
      ) : null}
      {give && max > 0 ? (
        <Button variant="ghost" size="sm" icon="rotate-ccw" onClick={() => give(row.id)}>
          {max < row.amountCents - row.refundedCents
            ? t('admin.reach.money.refundUpTo', { amount: formatMoney(locale, max, 'USD') })
            : t('admin.reach.money.refund')}
        </Button>
      ) : null}
      {/* The console's audit glyph: the log, until BuffCore can open one entry. */}
      {onOpenAudit && audited ? (
        <IconButton
          icon="file-text"
          size="sm"
          label={t('admin.reach.money.seeWhy')}
          onClick={() => onOpenAudit(row.id)}
          style={{ marginInlineStart: 'auto' }}
        />
      ) : null}
    </span>
  );
}

/**
 * Top-ups, newest first (C-129). On `/money`: whose, how it stands, how much and when. On a
 * workspace's Money tab: when first, since whose is the page's. A failure says why; a refund says
 * when and who gave it back, in Reach or in Stripe. Each paid one's amount opens Stripe's receipt,
 * and it offers a refund of what can still go back. Every time is in the one zone the page names.
 */
export function TopupList(p: TopupListProps) {
  const t = useT();
  const { locale } = useLocale();
  const when = useWhen(p.timeZone, p.now);
  // Shares of the width, never of a row's content, so every row's columns line up.
  const whenCol = { k: t('admin.reach.money.when'), w: 'minmax(0,0.9fr)' };
  const cols = [
    p.showWorkspace ? { k: t('admin.reach.money.workspace'), w: 'minmax(0,0.9fr)' } : whenCol,
    { k: t('admin.reach.money.state'), w: 'minmax(0,2.7fr)' },
    { k: t('admin.reach.money.amount'), w: 'minmax(0,0.5fr)', end: true },
    // Air between the amount and When, under the heads as over the values; its blank heading is its
    // own, since a column's heading is its key.
    ...(p.showWorkspace ? [{ k: ' ', w: 'var(--space-4)' }, whenCol] : []),
    // What a row offers: its refund's audit, and a refund where money is left.
    { k: '', w: 'minmax(0,1.3fr)' },
  ];
  return (
    <DataList
      label={t('admin.reach.money.list')}
      cols={cols}
      // Its glyph, a title and one line, as every console list says nothing is here (CONSOLE-14).
      empty={
        <EmptyState icon="credit-card" title={t('admin.reach.money.empty.title')}>
          {t('admin.reach.money.empty')}
        </EmptyState>
      }
      onRow={
        p.onOpenWorkspace
          ? (row) => p.onOpenWorkspace?.(p.rows.find((r) => r.id === row.id)?.workspaceId ?? row.id)
          : undefined
      }
      rows={p.rows.map((row) => {
        const at = { v: when(row.at), sort: row.at };
        return {
          id: row.id,
          cells: [
            // Whose it is, then its owner: whose card a refund goes back to (CONSOLE-20).
            p.showWorkspace
              ? { v: row.workspace, el: <NameCell name={row.workspace} owner={row.owner} /> }
              : at,
            { v: stateOf(row), el: <State row={row} when={when} /> },
            {
              v: formatMoney(locale, row.amountCents, 'USD'),
              sort: row.amountCents,
              el: <Amount row={row} onReceipt={p.onReceipt} />,
            },
            ...(p.showWorkspace
              ? [{ v: '' }, { ...at, el: <span style={caption}>{at.v}</span> }]
              : []),
            {
              v: '',
              el: (
                <Act
                  row={row}
                  {...(p.onOpenAudit ? { onOpenAudit: p.onOpenAudit } : {})}
                  {...(p.onRefund ? { onRefund: p.onRefund } : {})}
                />
              ),
            },
          ],
        };
      })}
    />
  );
}

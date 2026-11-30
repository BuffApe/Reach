import { DataList, Metrics } from '@buffcore/admin-shell';
import { formatMoney, formatNumber } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { StateLine } from './StateLine.tsx';
import { useWhen } from './when.ts';
import { ZoneLine } from './ZoneLine.tsx';

/** What an entry was for: the starter credit, reading the site, a top-up, emails, an AI draft. */
export type EntryWhat =
  | 'starter'
  | 'site'
  | 'firstEmail'
  | 'ownSend'
  | 'update'
  | 'topup'
  | 'ai'
  | 'sends'
  | 'draft'
  | 'refund';

/** One line of a workspace's balance, as its ledger keeps it (C-012). Cents; times are ISO. */
export interface BalanceEntry {
  id: string;
  /** A credit adds, a draw spends, a refund gives a top-up back (C-129), `free` costs nothing. */
  kind: 'credit' | 'draw' | 'refund' | 'free';
  what: EntryWhat;
  /** Always positive; the kind says which way it went. */
  cents: number;
  at: string;
  /** Emails: which send, and how many went. */
  sends?: { name: string; sent: number };
  /**
   * A refund given back in Stripe's Dashboard, outside Reach: all it gave back. `cents` is what the
   * balance held of it; Reach paid the rest (CONSOLE-10).
   */
  stripeCents?: number;
}

export interface WorkspaceBalanceViewProps {
  /** Newest first. */
  entries: readonly BalanceEntry[];
  /** Times show in this zone, named over the ledger; without one, the reader's own. */
  timeZone?: string;
  /** The time now, so a time in this year leaves its year out; without one, the reader's clock. */
  now?: string;
}

/** What an entry did to the balance, signed: "+$2.00", "−$0.01", "−$14.20", "Free". */
function amountOf(t: ReturnType<typeof useT>, locale: string, e: BalanceEntry): string {
  if (e.kind === 'free') return t('admin.reach.workspace.balance.free');
  if (e.kind === 'draw' && e.cents === 0)
    return t('admin.reach.workspace.balance.under', { amount: formatMoney(locale, 1, 'USD') });
  const sign = e.kind === 'credit' ? '+' : '−';
  return `${sign}${formatMoney(locale, e.cents, 'USD')}`;
}

/**
 * What an entry was for, in words: emails say which send and how many; money given back in Stripe
 * says so, with what Reach paid beyond the balance, so it never reads as staff's own refund.
 */
function whatOf(t: ReturnType<typeof useT>, locale: string, e: BalanceEntry): string {
  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  if (e.stripeCents !== undefined)
    return e.stripeCents > e.cents
      ? t('admin.reach.workspace.balance.what.refundStripePaid', {
          given: money(e.stripeCents),
          paid: money(e.stripeCents - e.cents),
        })
      : t('admin.reach.workspace.balance.what.refundStripe', { given: money(e.stripeCents) });
  if (!e.sends) return t(`admin.reach.workspace.balance.what.${e.what}`);
  return t('admin.reach.workspace.balance.what.emails', {
    name: e.sends.name,
    count: e.sends.sent,
    n: formatNumber(locale, e.sends.sent),
  });
}

/**
 * A workspace's Balance tab on its account page (C-128): where it stands, what came in and what
 * went, and every entry newest first, from the starter credit on. It only reads; a refund given
 * back on the Money tab, or in Stripe's Dashboard, is an entry here (C-129).
 */
export function WorkspaceBalanceView(p: WorkspaceBalanceViewProps) {
  const t = useT();
  const { locale } = useLocale();
  const sum = (keep: (e: BalanceEntry) => boolean) =>
    p.entries.reduce((s, e) => s + (keep(e) ? e.cents : 0), 0);
  // The starter credit apart from money the workspace added, so "Added" is only its own money.
  const starter = sum((e) => e.kind === 'credit' && e.what === 'starter');
  const added = sum((e) => e.kind === 'credit' && e.what !== 'starter');
  const spent = sum((e) => e.kind === 'draw');
  // Money given back leaves the balance too, but it wasn't spent on sends.
  const refunded = sum((e) => e.kind === 'refund');
  const now = starter + added - spent - refunded;
  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  const zone = p.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const when = useWhen(zone, p.now ?? new Date().toISOString());
  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
      <Metrics
        label={t('admin.reach.workspace.balance.title')}
        items={[
          { label: t('admin.reach.workspace.balance.now'), value: money(now) },
          { label: t('admin.reach.workspace.balance.starter'), value: money(starter) },
          {
            label: t('admin.reach.workspace.balance.added'),
            value: money(added),
            // Only the starter credit so far: said where the money added would be, not in a box.
            ...(added === 0 ? { detail: t('admin.reach.workspace.balance.addedNone') } : {}),
          },
          { label: t('admin.reach.workspace.balance.spent'), value: money(spent) },
          ...(refunded > 0
            ? [{ label: t('admin.reach.workspace.balance.refunded'), value: money(refunded) }]
            : []),
        ]}
      />
      {/* Why it can't send, before anything else: what went wrong is the first thing staff ask.
          It says "nothing is left", not "spent": a refund can empty it too. Held, so one calm
          line, never a tinted box (CONSOLE-13). */}
      {now <= 0 ? (
        <StateLine icon="pause">{t('admin.reach.workspace.balance.nothingLeft')}</StateLine>
      ) : null}
      <ZoneLine timeZone={zone} />
      <DataList
        label={t('admin.reach.workspace.balance.entries')}
        cols={[
          // Shares of the width, never of a row's content, so every row's columns line up.
          { k: t('admin.reach.workspace.balance.what'), w: 'minmax(0,2fr)' },
          { k: t('admin.reach.workspace.balance.when'), w: 'minmax(0,1fr)' },
          { k: t('admin.reach.workspace.balance.amount'), w: 'minmax(0,1fr)', end: true },
        ]}
        rows={p.entries.map((e) => ({
          id: e.id,
          cells: [
            { v: whatOf(t, locale, e) },
            { v: when(e.at), sort: e.at },
            { v: amountOf(t, locale, e) },
          ],
        }))}
      />
    </div>
  );
}

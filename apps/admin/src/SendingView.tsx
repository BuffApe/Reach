import { DataList, EmptyState, Icon, Metrics, Page } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import { NameCell } from './NameCell.tsx';
import { RateCell, StateChip, useSendingFormat } from './SendingParts.tsx';
import { heldOf, LEVELS, MIN_SENT, rank, type SendingRow, stateOf, totalOf } from './sending.ts';
import { ZoneLine } from './ZoneLine.tsx';

export interface SendingViewProps {
  /** Every workspace that sent or was held in the 7 days. */
  rows: readonly SendingRow[];
  /** The 7 days: their first moment and now. */
  range: { from: string; to: string };
  /** The one zone the page's days are in, named under the totals. */
  timeZone: string;
  /** A row opens the workspace's Sending tab. */
  onOpen: (workspaceId: string) => void;
}

/**
 * `/sending` (C-130): which workspace is hurting Reach's sending, before Amazon SES reviews the
 * whole account. Reach's own week first, beside SES's review levels, then every workspace that
 * sent, worst first: paused, then near a level, then by what it sent. Counts and rates only.
 */
export function SendingView(p: SendingViewProps) {
  const t = useT();
  const f = useSendingFormat(p.timeZone);
  const all = totalOf(p.rows);
  const last = new Date(Date.parse(p.range.to) - 1).toISOString();
  const rate = (n: number, digits: 1 | 2) => f.rate(n, all.sent, digits);
  return (
    <Page
      title={t('admin.reach.sending.title')}
      sub={t('admin.reach.sending.sub')}
      // Owners' names are contact data: reading the list is recorded (CONSOLE-16).
      audit
    >
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        {p.rows.length > 0 ? (
          <Metrics
            label={t('admin.reach.sending.totals', { from: f.day(p.range.from), to: f.day(last) })}
            items={[
              {
                label: t('admin.reach.sending.sent'),
                value: f.count(all.sent),
                detail: t('admin.reach.sending.sent.held', { held: all.held }),
              },
              {
                label: t('admin.reach.sending.bounced'),
                value: rate(all.bounced, 1),
                detail: t('admin.reach.sending.level', { level: f.level(LEVELS.bounced) }),
              },
              {
                label: t('admin.reach.sending.complained'),
                value: rate(all.complained, 2),
                detail: t('admin.reach.sending.level', { level: f.level(LEVELS.complained) }),
              },
            ]}
          />
        ) : null}
        {/* Named only where a day is on screen (CONSOLE-07). */}
        {p.rows.length > 0 ? <ZoneLine timeZone={p.timeZone} /> : null}
        {p.rows.some((r) => stateOf(r) === 'few') ? (
          <p
            style={{
              display: 'flex',
              gap: 'var(--space-2)',
              alignItems: 'center',
              margin: 0,
              color: 'var(--text-muted)',
            }}
          >
            <Icon name="info" />
            {t('admin.reach.sending.few', { min: MIN_SENT })}
          </p>
        ) : null}
        <DataList
          label={t('admin.reach.sending.title')}
          cols={[
            { k: t('admin.reach.sending.workspace'), w: 'minmax(0,2fr)' },
            { k: t('admin.reach.sending.state'), w: 'minmax(0,1.6fr)' },
            { k: t('admin.reach.sending.sent'), w: 'minmax(0,1fr)', end: true },
            { k: t('admin.reach.sending.held'), w: 'minmax(0,1fr)', end: true },
            { k: t('admin.reach.sending.bounced'), w: 'minmax(0,1fr)', end: true },
            { k: t('admin.reach.sending.complained'), w: 'minmax(0,1.2fr)', end: true },
          ]}
          rows={rank(p.rows).map((r) => ({
            id: r.workspaceId,
            cells: [
              // Whose it is, then its owner: whom a pause tells (CONSOLE-20).
              { v: r.workspace, el: <NameCell name={r.workspace} owner={r.owner} /> },
              { el: <StateChip row={r} /> },
              { v: f.count(r.sent), sort: r.sent },
              { v: f.count(heldOf(r)), sort: heldOf(r) },
              {
                el: <RateCell n={r.bounced} sent={r.sent} digits={1} timeZone={p.timeZone} />,
                sort: r.bounced,
              },
              {
                el: <RateCell n={r.complained} sent={r.sent} digits={2} timeZone={p.timeZone} />,
                sort: r.complained,
              },
            ],
          }))}
          onRow={(row) => p.onOpen(row.id)}
          empty={
            <EmptyState icon="send" title={t('admin.reach.sending.empty.title')}>
              {t('admin.reach.sending.empty')}
            </EmptyState>
          }
        />
      </div>
    </Page>
  );
}

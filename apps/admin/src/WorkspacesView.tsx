import {
  Button,
  Chip,
  DataList,
  EmptyState,
  ErrorState,
  Loading,
  Page,
  TextField,
} from '@buffcore/admin-shell';
import { formatMoney, formatNumber } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { ago } from './ago.ts';

/** One workspace on Reach, as its staff see it (C-128). Money in cents; times are ISO. */
export interface WorkspaceRow {
  id: string;
  name: string;
  owner: { name: string; email: string };
  /** Its own addresses; the shared one isn't counted. */
  lines: number;
  balanceCents: number;
  lastSent?: string;
  lastReceived?: string;
  /** When it signed up. A workspace with no activity says this where its last send would be. */
  joinedAt?: string;
}

export interface WorkspacesViewProps {
  /** Newest activity first, as the route gives them. */
  rows: readonly WorkspaceRow[];
  /** Every workspace on Reach, whatever the search. */
  total: number;
  /** What the list is searched for now: a workspace's name or its owner's email. */
  query: string;
  onSearch: (q: string) => void;
  onOpen: (id: string) => void;
  /** The time the list was read, so "2 hours ago" counts from it. */
  now: string;
  load?: 'loading' | 'error';
  error?: unknown;
  onRetry?: () => void;
  hasMore?: boolean;
  onMore?: () => void;
}

/** Under a dollar a workspace is low; at nothing it can't send (C-012). */
const LOW_CENTS = 100;

/**
 * Workspaces on the console (C-128): every business on Reach, searched, newest activity or sign-up
 * first (the route's order), as an audited read.
 */
export function WorkspacesView(p: WorkspacesViewProps) {
  const t = useT();
  // With no workspace on Reach yet, there is nothing to search.
  const searchable = !!p.load || p.total > 0 || !!p.query;
  return (
    <Page
      title={t('admin.reach.workspaces.title')}
      // How many there are is known once the list has loaded; the order is said either way, so
      // the search doesn't move when the list lands. A search says what it found.
      sub={
        p.load
          ? t('admin.reach.workspaces.order')
          : p.query
            ? t('admin.reach.workspaces.found', {
                count: p.rows.length,
                total: p.total,
                query: p.query,
              })
            : // With none on Reach yet, the empty state says so, once (CONSOLE-14).
              p.total > 0
              ? t('admin.reach.workspaces.sub', { count: p.total })
              : undefined
      }
      // Owners' names and emails are contact data: reading the list is recorded.
      audit
    >
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        {searchable ? (
          // As wide as a name or an email, not the page. The label stays until BuffCore's
          // TextField can keep it for screen readers only (filed in the console request).
          <TextField
            type="search"
            label={t('admin.reach.workspaces.search')}
            placeholder={t('admin.reach.workspaces.search.hint')}
            value={p.query}
            onChange={p.onSearch}
            style={{ maxInlineSize: 'calc(var(--space-12) * 7.5)' }}
          />
        ) : null}
        <Body {...p} />
      </div>
    </Page>
  );
}

function Body(p: WorkspacesViewProps) {
  const t = useT();
  if (p.load === 'loading') return <Loading label={t('admin.reach.workspaces.loading')} />;
  if (p.load === 'error') return <ErrorState error={p.error} onRetry={p.onRetry} />;
  return (
    <>
      <WorkspaceList {...p} />
      {p.hasMore ? (
        <div>
          <Button variant="secondary" onClick={p.onMore}>
            {t('admin.reach.workspaces.more')}
          </Button>
        </div>
      ) : null}
    </>
  );
}

function WorkspaceList(p: WorkspacesViewProps) {
  const t = useT();
  const { locale } = useLocale();
  const when = (at: string | undefined) =>
    at
      ? { v: ago(locale, at, p.now, undefined, t('admin.reach.justNow')), sort: at }
      : { v: t('admin.reach.workspaces.never') };
  // With nothing sent or received, the route has put it by when it joined: say so, so the order reads true.
  const lastSent = (r: WorkspaceRow) =>
    !r.lastSent && !r.lastReceived && r.joinedAt
      ? { v: t('admin.reach.workspaces.joined', { when: ago(locale, r.joinedAt, p.now) }) }
      : when(r.lastSent);
  return (
    <DataList
      label={t('admin.reach.workspaces.title')}
      cols={[
        { k: t('admin.reach.workspaces.name'), w: 'minmax(0,1.4fr)' },
        { k: t('admin.reach.workspaces.owner'), w: 'minmax(0,2fr)' },
        { k: t('admin.reach.workspaces.sent'), w: 'minmax(max-content,1fr)' },
        { k: t('admin.reach.workspaces.received'), w: 'minmax(max-content,1fr)' },
        // The numbers end the row, so a balance never runs into a time.
        { k: t('admin.reach.workspaces.lines'), w: 'minmax(max-content,0.6fr)', end: true },
        { k: t('admin.reach.workspaces.balance'), w: 'minmax(max-content,1fr)', end: true },
      ]}
      rows={p.rows.map((r) => ({
        id: r.id,
        cells: [
          { v: r.name },
          {
            v: `${r.owner.name} ${r.owner.email}`,
            el: (
              <span style={{ display: 'grid' }}>
                <span>{r.owner.name}</span>
                <span style={{ color: 'var(--text-muted)' }}>{r.owner.email}</span>
              </span>
            ),
          },
          lastSent(r),
          when(r.lastReceived),
          { v: r.lines, el: formatNumber(locale, r.lines) },
          { v: r.balanceCents, el: <Balance cents={r.balanceCents} /> },
        ],
      }))}
      onRow={(row) => p.onOpen(row.id)}
      // Its glyph, a title and one line, with the next step for a search that found none (CONSOLE-14).
      empty={
        p.query ? (
          <EmptyState icon="search" title={t('admin.reach.workspaces.none', { query: p.query })}>
            {t('admin.reach.workspaces.none.body')}
          </EmptyState>
        ) : (
          <EmptyState icon="users" title={t('admin.reach.workspaces.empty.title')}>
            {t('admin.reach.workspaces.empty.body')}
          </EmptyState>
        )
      }
    />
  );
}

/**
 * The balance, with a word when it is low or gone: the first thing staff look at. The chip comes
 * first, so every figure ends at the column's end edge (CONSOLE-08).
 */
function Balance({ cents }: { cents: number }) {
  const t = useT();
  const { locale } = useLocale();
  const amount = formatMoney(locale, cents, 'USD');
  if (cents >= LOW_CENTS) return <>{amount}</>;
  return (
    <span
      style={{
        display: 'inline-flex',
        gap: 'var(--space-2)',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      <Chip size="sm" tone={cents <= 0 ? 'error' : 'attention'}>
        {t(
          cents <= 0
            ? 'admin.reach.workspaces.balance.empty'
            : 'admin.reach.workspaces.balance.low',
        )}
      </Chip>
      {amount}
    </span>
  );
}

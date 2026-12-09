import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ago } from './ago.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { WorkspacePage } from './prototype/WorkspacePage.tsx';
import { SWEEP } from './test-time.ts';
import { type BalanceEntry, WorkspaceBalanceView } from './WorkspaceBalanceView.tsx';
import { type WorkspaceLine, WorkspaceLinesView } from './WorkspaceLinesView.tsx';
import { type WorkspaceRow, WorkspacesView, type WorkspacesViewProps } from './WorkspacesView.tsx';

const show = (ui: ReactNode, locale = 'en') =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale, pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const NOW = '2026-11-18T09:20:00Z';
const lumen: WorkspaceRow = {
  id: 'lumen',
  name: 'Lumen Notes',
  owner: { name: 'Maya Torres', email: 'maya@example.com' },
  lines: 3,
  balanceCents: 194,
  lastSent: '2026-11-18T09:15:00Z',
  lastReceived: '2026-11-18T06:20:00Z',
};
const quill: WorkspaceRow = {
  id: 'quill',
  name: 'Quill Studio',
  owner: { name: 'Tomás Ruiz', email: 'tomas@quill.example' },
  lines: 0,
  balanceCents: 64,
};
const list: WorkspacesViewProps = {
  rows: [lumen, quill],
  total: 2,
  query: '',
  onSearch: () => {},
  onOpen: () => {},
  now: NOW,
};

it('lists each workspace: owner, lines, balance and when it last sent and received', () => {
  const onOpen = vi.fn();
  show(<WorkspacesView {...list} onOpen={onOpen} />);
  expect(screen.getByText('2 workspaces on Reach, newest activity or sign-up first')).toBeTruthy();
  expect(screen.getAllByText('maya@example.com').length).toBeGreaterThan(0);
  expect(screen.getAllByText('$1.94').length).toBeGreaterThan(0);
  expect(screen.getAllByText('5 minutes ago').length).toBeGreaterThan(0);
  expect(screen.getAllByText('3 hours ago').length).toBeGreaterThan(0);
  // Nothing sent or received yet says so, and a low balance says it is low.
  expect(screen.getAllByText('Not yet').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Low').length).toBeGreaterThan(0);
  fireEvent.click(screen.getAllByText('Quill Studio')[0] as HTMLElement);
  expect(onOpen).toHaveBeenCalledWith('quill');
});

it('says when a workspace with no activity joined, where its last send would be', () => {
  show(
    <WorkspacesView {...list} rows={[{ ...quill, joinedAt: '2026-11-15T09:20:00Z' }]} total={1} />,
  );
  expect(screen.getAllByText('Joined 3 days ago').length).toBeGreaterThan(0);
  // It stays "Not yet" for what it never received, and a workspace that has sent says when it did.
  expect(screen.getAllByText('Not yet').length).toBeGreaterThan(0);
});

it('says when it last sent, not when it joined, once a workspace has any activity', () => {
  show(
    <WorkspacesView {...list} rows={[{ ...lumen, joinedAt: '2026-11-15T09:20:00Z' }]} total={1} />,
  );
  expect(screen.queryByText(/Joined/)).toBeNull();
  expect(screen.getAllByText('5 minutes ago').length).toBeGreaterThan(0);
});

it('says an empty balance is empty', () => {
  show(<WorkspacesView {...list} rows={[{ ...quill, balanceCents: 0 }]} />);
  expect(screen.getAllByText('Empty').length).toBeGreaterThan(0);
});

it('searches by name or email, says what a search found, and when it finds none', () => {
  const onSearch = vi.fn();
  const { unmount } = show(
    <WorkspacesView {...list} rows={[]} total={148} query="zephyr" onSearch={onSearch} />,
  );
  expect(screen.getByText('No workspace matches “zephyr”')).toBeTruthy();
  expect(screen.getByText('0 of 148 match “zephyr”')).toBeTruthy();
  expect(screen.getByPlaceholderText('Name or owner’s email')).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lumen' } });
  expect(onSearch).toHaveBeenCalledWith('lumen');
  unmount();
  show(<WorkspacesView {...list} rows={[lumen]} total={1234} query="lumen" />);
  expect(screen.getByText('1 of 1,234 matches “lumen”')).toBeTruthy();
});

it('says plainly when there are no workspaces yet, with nothing to search', () => {
  show(<WorkspacesView {...list} rows={[]} total={0} />);
  expect(screen.getByText('No workspaces yet')).toBeTruthy();
  expect(screen.queryByRole('searchbox')).toBeNull();
});

it('shows more when there are more, and loading and errors in place of the list', () => {
  const onMore = vi.fn();
  const onRetry = vi.fn();
  const { unmount } = show(<WorkspacesView {...list} hasMore onMore={onMore} />);
  fireEvent.click(screen.getByText('Show more'));
  expect(onMore).toHaveBeenCalledOnce();
  unmount();
  const loading = show(<WorkspacesView {...list} load="loading" />);
  expect(screen.queryByText('Lumen Notes')).toBeNull();
  // While it loads the order is said, so the search doesn't move when the count arrives.
  expect(screen.getByText('Newest activity or sign-up first')).toBeTruthy();
  loading.unmount();
  show(<WorkspacesView {...list} load="error" error={new Error('lost')} onRetry={onRetry} />);
  fireEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(onRetry).toHaveBeenCalledOnce();
});

it('counts back from now in minutes, hours and days', () => {
  expect(ago('en', '2026-11-18T09:00:00Z', NOW)).toBe('20 minutes ago');
  expect(ago('en', '2026-11-17T21:20:00Z', NOW)).toBe('12 hours ago');
  expect(ago('en', '2026-11-15T09:20:00Z', NOW)).toBe('3 days ago');
  expect(ago('en', '2026-11-19T09:20:00Z', NOW)).toBe('this minute');
});

it('counts days by the calendar, not in blocks of 24 hours', () => {
  // Quill joined Monday at 5:00 AM Eastern; on Wednesday at 4:20 AM it is two days ago, as its
  // ledger's "Nov 16" says, though only 47 hours have passed.
  const joined = '2026-11-16T10:00:00Z';
  const wednesday = '2026-11-18T09:20:00Z';
  expect(ago('en', joined, wednesday, 'America/New_York')).toBe('2 days ago');
  expect(ago('en', joined, wednesday)).toBe('2 days ago');
  // 26 hours is yesterday in Eastern Time and two calendar days in UTC: the zone decides.
  expect(ago('en', '2026-11-17T23:00:00Z', '2026-11-19T01:00:00Z', 'America/New_York')).toBe(
    'yesterday',
  );
  expect(ago('en', '2026-11-17T23:00:00Z', '2026-11-19T01:00:00Z', 'UTC')).toBe('2 days ago');
  // Just over a day is never "today".
  expect(ago('en', '2026-11-18T09:00:00Z', '2026-11-19T09:20:00Z', 'UTC')).toBe('yesterday');
});

const lines: WorkspaceLine[] = [
  {
    id: 'hello',
    address: 'hello@lumen.example',
    owner: { kind: 'team' },
    purpose: 'Sales',
    status: 'ready',
  },
  {
    id: 'maya',
    address: 'maya@lumen.example',
    owner: { kind: 'member', name: 'Maya Torres' },
    purpose: 'Its own',
    status: 'ready',
  },
];

it('lists its lines and whose each is; ready is words, not a chip', () => {
  show(<WorkspaceLinesView lines={lines} shared="lumen@send.reach.example" />);
  expect(screen.getAllByText('The team').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Maya Torres').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Ready').length).toBeGreaterThan(0);
  expect(screen.queryByText(/isn’t ready yet/)).toBeNull();
});

it('says what waits for the domain, once, and the shared address when it has none of its own', () => {
  const waiting = lines.map((l) => ({ ...l, status: 'waiting' as const }));
  const { unmount } = show(
    <WorkspaceLinesView lines={waiting} waitingDomain="lumen.example" shared="x" />,
  );
  expect(screen.getByText(/Its domain, lumen\.example, isn’t ready yet/)).toBeTruthy();
  // Every address waits: the banner says it, and the rows don't repeat it.
  expect(screen.queryByText('Waiting')).toBeNull();
  expect(screen.queryByText('Domain')).toBeNull();
  unmount();
  const since = show(
    <WorkspaceLinesView
      lines={[lines[0] as WorkspaceLine, { ...(lines[1] as WorkspaceLine), status: 'waiting' }]}
      waitingDomain="lumen.example"
      waitingSince="2026-11-14T14:10:00Z"
      timeZone="America/New_York"
      shared="x"
    />,
  );
  expect(
    screen.getByText(/^Its domain, lumen\.example, has been waiting since Nov 14, so/),
  ).toBeTruthy();
  // One waits and one doesn't: each row says which.
  expect(screen.getAllByText('Waiting').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Ready').length).toBeGreaterThan(0);
  since.unmount();
  const anyZone = show(
    <WorkspaceLinesView
      lines={waiting}
      waitingDomain="lumen.example"
      waitingSince="2026-11-14T14:10:00Z"
      shared="x"
    />,
  );
  expect(screen.getByText(/has been waiting since/)).toBeTruthy();
  anyZone.unmount();
  show(<WorkspaceLinesView lines={[]} shared="quill@send.reach.example" />);
  expect(screen.getByText('No addresses of its own yet')).toBeTruthy();
  expect(screen.getByText(/quill@send\.reach\.example/)).toBeTruthy();
});

const starter: BalanceEntry = {
  id: 's',
  kind: 'credit',
  what: 'starter',
  cents: 200,
  at: '2026-11-14T13:50:00Z',
};
const entries: BalanceEntry[] = [
  {
    id: 'e3',
    kind: 'draw',
    what: 'sends',
    cents: 0,
    at: NOW,
    sends: { name: 'Welcome', sent: 38 },
  },
  { id: 'e2', kind: 'draw', what: 'sends', cents: 3, at: NOW, sends: { name: 'Codes', sent: 1 } },
  { id: 'e1', kind: 'free', what: 'firstEmail', cents: 0, at: '2026-11-14T14:02:00Z' },
  { id: 'e0', kind: 'draw', what: 'site', cents: 1, at: '2026-11-14T13:58:00Z' },
  starter,
];

it('shows where the balance stands and every entry, newest first, in words', () => {
  const { container } = show(
    <WorkspaceBalanceView entries={entries} timeZone="America/New_York" now={NOW} />,
  );
  for (const word of [
    '$1.96',
    'Starter credit',
    '$0.00',
    '$0.04',
    'Welcome: 38 emails',
    'Codes: 1 email',
  ]) {
    expect(screen.getAllByText(word).length).toBeGreaterThan(0);
  }
  for (const word of ['Under $0.01 spent', '−$0.03', 'Free', '+$2.00', 'Reading its website']) {
    expect(screen.getAllByText(word).length).toBeGreaterThan(0);
  }
  // Only the starter credit so far: said under Added, not in a box.
  expect(screen.getByText('None yet')).toBeTruthy();
  // One zone, named once, and the Money tab's way of writing a time.
  expect(container.textContent).toContain('Days and times in Eastern Time.');
  expect(screen.getAllByText('Nov 14, 8:50 AM').length).toBeGreaterThan(0);
});

it('says “None yet” only until money was added, and a year only when it isn’t this one', () => {
  const topup: BalanceEntry = { id: 't', kind: 'credit', what: 'topup', cents: 2000, at: NOW };
  const old = { ...starter, at: '2025-12-30T15:00:00Z' };
  show(<WorkspaceBalanceView entries={[topup, old]} timeZone="America/New_York" now={NOW} />);
  expect(screen.getAllByText('Money added').length).toBeGreaterThan(0);
  expect(screen.getAllByText('$20.00').length).toBeGreaterThan(0);
  expect(screen.queryByText('None yet')).toBeNull();
  expect(screen.getAllByText('Dec 30, 2025, 10:00 AM').length).toBeGreaterThan(0);
});

it('says first why a spent workspace can’t send', () => {
  const sent: BalanceEntry = {
    id: 'd',
    kind: 'draw',
    what: 'sends',
    cents: 200,
    at: NOW,
    sends: { name: 'Sale', sent: 9 },
  };
  show(<WorkspaceBalanceView entries={[sent, starter]} />);
  expect(screen.getByText('Nothing is left, so it can’t send until money is added.')).toBeTruthy();
  // Without a zone or a clock, it reads the reader's own, and still names the zone.
  expect(screen.getByText(/^Days and times in/)).toBeTruthy();
});

it('doesn’t call a refunded balance spent: nothing is left, and the figures say which way it went', () => {
  const topup: BalanceEntry = { id: 't', kind: 'credit', what: 'topup', cents: 2000, at: NOW };
  const spent: BalanceEntry = { id: 'd', kind: 'draw', what: 'sends', cents: 780, at: NOW };
  const refund: BalanceEntry = { id: 'r', kind: 'refund', what: 'refund', cents: 1420, at: NOW };
  const { container } = show(
    <WorkspaceBalanceView entries={[refund, spent, topup, starter]} now={NOW} />,
  );
  expect(screen.getByText('Nothing is left, so it can’t send until money is added.')).toBeTruthy();
  expect(container.textContent).not.toMatch(/is spent/);
  expect(screen.getAllByText('$7.80').length).toBeGreaterThan(0);
  expect(screen.getAllByText('$14.20').length).toBeGreaterThan(0);
});

it('puts a tab on the workspace’s page: its name, the account’s tabs, and the tab open', () => {
  const { unmount } = show(
    <WorkspacePage name="Harbor Bikes" tab="lines" lines={{ lines, shared: 'x@y.example' }} />,
  );
  expect(screen.getAllByText('Harbor Bikes').length).toBeGreaterThan(0);
  for (const tab of ['Details', 'Lines', 'Balance']) {
    expect(screen.getAllByText(tab).length).toBeGreaterThan(0);
  }
  expect(screen.getAllByText('hello@lumen.example').length).toBeGreaterThan(0);
  unmount();
  show(<WorkspacePage name="Quill Studio" tab="balance" balance={{ entries: [starter] }} />);
  expect(screen.getAllByText('Starter credit').length).toBeGreaterThan(0);
});

it('says an Owner’s tab is the Owner’s on that tab alone, for an operator who isn’t one (C-125)', () => {
  const lines = show(<WorkspacePage name="Fernwood" tab="lines" ownersOnly="lines" />);
  expect(lines.container.querySelectorAll('p')).toHaveLength(1);
  lines.unmount();
  const other = show(<WorkspacePage name="Fernwood" tab="sending" ownersOnly="lines" />);
  expect(other.container.querySelectorAll('p')).toHaveLength(0);
});

it('says it in Spanish', () => {
  show(<WorkspacesView {...list} />, 'es');
  expect(
    screen.getByText(
      '2 espacios de trabajo en Reach, primero la actividad o el registro más reciente',
    ),
  ).toBeTruthy();
  show(<WorkspaceBalanceView entries={[starter]} />, 'es');
  expect(screen.getAllByText('Crédito inicial').length).toBeGreaterThan(0);
});

it(
  'has a catalog word for every word in en-XA',
  () => {
    // Short sample words, and no times: Intl's relative times are its own words, not the catalog's.
    const row = { ...quill, name: 'A1', owner: { name: 'C2', email: '3@f.gh' } };
    for (const ui of [
      <WorkspacesView key="w" {...list} rows={[row]} />,
      <WorkspacesView key="n" {...list} rows={[]} query="zz" />,
      <WorkspaceLinesView key="l" lines={[]} shared="e@f.gh" />,
      <WorkspacePage key="p" name="A1" tab="lines" lines={{ lines: [], shared: 'e@f.gh' }} />,
      <WorkspaceBalanceView key="b" entries={[starter]} />,
    ]) {
      const { container, unmount } = show(ui, 'en-XA');
      // Text marked as data (the zone's name) is Intl's, as the snapshot's check counts it.
      for (const data of container.querySelectorAll('[translate="no"]')) data.remove();
      // Dates and amounts are Intl's; the month's short name is its word, not a catalog's.
      const words = (container.textContent ?? '').replace(/\b(Nov|AM|PM)\b/g, ' ');
      expect(words.match(/\b[A-Za-z]{3,}\b/g)).toBeNull();
      unmount();
    }
  },
  SWEEP,
);

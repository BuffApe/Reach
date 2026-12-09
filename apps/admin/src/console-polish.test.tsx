import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ago } from './ago.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { MoneyView, type MoneyViewProps } from './MoneyView.tsx';
import type { TopupRow } from './money.ts';
import { inConsole } from './prototype/InConsole.tsx';
import { TopupList } from './TopupList.tsx';
import { WorkspaceBalanceView } from './WorkspaceBalanceView.tsx';
import { WorkspaceMoneyView } from './WorkspaceMoneyView.tsx';
import { WorkspacesView, type WorkspacesViewProps } from './WorkspacesView.tsx';
import { ZoneLine } from './ZoneLine.tsx';

/** PC-23: the console's polish, one finding at a time. */
const show = (ui: ReactNode, locale = 'en') =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale, pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const NOW = '2026-11-18T09:20:00Z';
const zone = 'America/New_York';
const topup = (over: Partial<TopupRow>): TopupRow => ({
  id: 't1',
  workspaceId: 'w1',
  workspace: 'Kettle & Crumb',
  owner: 'Priya Raman',
  amountCents: 2000,
  status: 'paid',
  at: '2026-11-12T10:15:00Z',
  feeCents: 88,
  refundedCents: 0,
  balanceCents: 1420,
  ...over,
});
const list: WorkspacesViewProps = {
  rows: [],
  total: 0,
  query: '',
  onSearch: () => {},
  onOpen: () => {},
  now: NOW,
};

it('says “Just now” in a cell of its own, and Intl’s words inside a sentence (CONSOLE-18)', () => {
  expect(ago('en', '2026-11-18T09:19:40Z', NOW, undefined, 'Just now')).toBe('Just now');
  expect(ago('en', '2026-11-18T09:19:40Z', NOW)).toBe('this minute');
  expect(ago('en', '2026-11-18T09:15:00Z', NOW, undefined, 'Just now')).toBe('5 minutes ago');
  show(
    <WorkspacesView
      {...list}
      total={1}
      rows={[
        {
          id: 'a',
          name: 'Lumen Notes',
          owner: { name: 'Maya Torres', email: 'maya@example.com' },
          lines: 3,
          balanceCents: 0,
          lastSent: '2026-11-18T09:19:50Z',
        },
      ]}
    />,
  );
  expect(screen.getByText('Just now')).toBeTruthy();
});

it('ends every balance at the column’s end: the chip goes first (CONSOLE-08)', () => {
  show(
    <WorkspacesView
      {...list}
      total={1}
      rows={[
        {
          id: 'a',
          name: 'Harbor Bikes',
          owner: { name: 'Sofia Lindqvist', email: 'sofia@harborbikes.example' },
          lines: 4,
          balanceCents: 0,
        },
      ]}
    />,
  );
  const chip = screen.getByText('Empty');
  const cell = chip.closest('span[style*="flex-end"]') as HTMLElement;
  expect(cell.textContent).toBe('Empty$0.00');
});

it('says nothing is here once, with a glyph, a title, a line and a next step (CONSOLE-14)', () => {
  const { container, unmount } = show(<WorkspacesView {...list} />);
  // No "0 workspaces on Reach" over "No workspaces yet".
  expect(container.textContent).not.toContain('0 workspaces');
  expect(screen.getByText('No workspaces yet')).toBeTruthy();
  unmount();
  show(<WorkspacesView {...list} total={148} query="zephyr" />);
  expect(screen.getByText('No workspace matches “zephyr”')).toBeTruthy();
  expect(screen.getByText('Try the owner’s email, or clear the search.')).toBeTruthy();
});

it('names the zone at caption size, after a lead when there is one (CONSOLE-07)', () => {
  const { container } = show(<ZoneLine timeZone={zone} lead="Balance $14.20" />);
  const line = container.firstElementChild as HTMLElement;
  expect(line.textContent).toBe('Balance $14.20 · Days and times in Eastern Time.');
  expect(line.style.fontSize).toBe('var(--font-size-caption)');
});

it('names no zone over a list with no rows, and no balance on a Money tab with none', () => {
  const base: MoneyViewProps = {
    period: 'month',
    range: { from: '2026-11-01T04:00:00Z', to: NOW },
    timeZone: zone,
    now: NOW,
    totals: {
      paid: 0,
      paidCents: 0,
      refundedCents: 0,
      chargedCents: 0,
      costCents: 0,
      markupCents: 0,
    },
    markup: 0.2,
    rows: [],
    canRefund: true,
    onPeriod: () => {},
    onOpenWorkspace: () => {},
    onOpenAudit: () => {},
    onReceipt: () => {},
    onRefund: () => {},
  };
  const { container, unmount } = show(<MoneyView {...base} />);
  expect(container.textContent).not.toContain('Days and times');
  expect(screen.getByText('No top-ups in this period')).toBeTruthy();
  expect(screen.getByText('When a workspace adds money, it shows here.')).toBeTruthy();
  // An audited read says so (CONSOLE-16).
  expect(screen.getByText('This view is recorded in the audit log.')).toBeTruthy();
  expect(screen.queryByText(/^Reach paid/)).toBeNull();
  unmount();
  const tab = show(
    <WorkspaceMoneyView
      rows={[]}
      timeZone={zone}
      now={NOW}
      onReceipt={() => {}}
      onOpenAudit={() => {}}
    />,
  );
  expect(tab.container.textContent).not.toContain('Balance');
  tab.unmount();
  // What Reach paid out of its own pocket, under the markup (CONSOLE-10).
  show(<MoneyView {...base} totals={{ ...base.totals, reachPaidCents: 2080 }} />);
  expect(screen.getByText('20% on top of what sends cost')).toBeTruthy();
  expect(screen.getByText('Reach paid $20.80 in fees and refunds beyond a balance')).toBeTruthy();
});

it('starts Refund at one edge, puts the audit log at the end, and names the owner (CONSOLE-15, -20)', () => {
  const onOpenAudit = vi.fn();
  const { container } = show(
    <TopupList
      rows={[
        topup({
          id: 'part',
          refundedCents: 300,
          refundedAt: '2026-11-17T13:00:00Z',
          refundedBy: 'Rosa Medina',
        }),
      ]}
      showWorkspace
      timeZone={zone}
      now={NOW}
      onReceipt={() => {}}
      onOpenAudit={onOpenAudit}
      onRefund={() => {}}
    />,
  );
  expect(screen.getByText('Priya Raman')).toBeTruthy();
  const refund = screen.getByRole('button', { name: /^Refund/ });
  const audit = screen.getByRole('button', { name: 'Open the audit log' });
  const act = refund.parentElement as HTMLElement;
  // Refund first, the audit log after it at the end.
  expect([...act.children].indexOf(refund)).toBeLessThan([...act.children].indexOf(audit));
  expect(audit.style.marginInlineStart).toBe('auto');
  fireEvent.click(audit);
  expect(onOpenAudit).toHaveBeenCalledWith('part');
  expect(within(container).queryByText('Workspace')).toBeTruthy();
});

it('says money given back in Stripe as its own entry, with what Reach paid beyond (CONSOLE-10)', () => {
  show(
    <WorkspaceBalanceView
      timeZone={zone}
      now={NOW}
      entries={[
        { id: 'o', kind: 'refund', what: 'refund', cents: 1420, at: NOW, stripeCents: 2000 },
        { id: 'p', kind: 'refund', what: 'refund', cents: 500, at: NOW, stripeCents: 500 },
        { id: 't', kind: 'credit', what: 'topup', cents: 4000, at: '2026-11-12T10:15:00Z' },
      ]}
    />,
  );
  expect(screen.getByText('Money given back in Stripe · $20.00, Reach paid $5.80')).toBeTruthy();
  expect(screen.getByText('Money given back in Stripe · $5.00')).toBeTruthy();
  expect(screen.queryByText('Money given back')).toBeNull();
});

it('draws a console page whole, in the bar and the rail, at its place (CONSOLE-22)', () => {
  const Framed = inConsole(WorkspacesView, 'workspaces');
  expect(Framed.displayName).toBe('InConsole(WorkspacesView)');
  const { container } = show(<Framed {...list} />);
  expect(screen.getByText('reach')).toBeTruthy();
  const nav = screen.getByRole('navigation');
  expect(within(nav).getByText('Workspaces')).toBeTruthy();
  expect(within(nav).getByText('Money')).toBeTruthy();
  // The page sits inside it, and the frame grows with the page in a scene.
  expect(screen.getByRole('heading', { name: 'Workspaces' })).toBeTruthy();
  expect(container.querySelector('[data-console-scene] style')?.textContent).toContain(
    'height:auto',
  );
  // A scene's rail and bar go nowhere: a click there leaves the page as it is.
  fireEvent.click(within(nav).getByText('Money'));
  for (const button of container.querySelectorAll('header button')) fireEvent.click(button);
  expect(screen.getByRole('heading', { name: 'Workspaces' })).toBeTruthy();
  expect(screen.getByText('Production')).toBeTruthy();
});

it('says where a scene runs in the bar when its props name the place', () => {
  const Framed = inConsole(WorkspacesView, 'workspaces');
  const { container } = show(<Framed {...list} env="development" />);
  expect(screen.getByText('Development')).toBeTruthy();
  // The product's name is a name: the pseudo-language check reads it as data.
  expect(container.querySelector('[translate="no"]')?.textContent).toContain('reach');
});

it('gives the scenes every console page in its frame, and the rest as they are', async () => {
  const views = await import('./prototype/views.ts');
  const framed = [
    views.OverviewView,
    views.StatusView,
    views.MoneyView,
    views.SendingView,
    views.WorkspacesView,
    views.OverviewWithPanels,
    views.WorkspacePage,
  ];
  for (const view of framed) expect(view.displayName).toMatch(/^InConsole\(/);
  expect(views.WorkspaceBalanceView).toBe(WorkspaceBalanceView);
});

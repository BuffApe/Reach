import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { consoleOptions } from './options.ts';

// C-128: the containers around the three views: the list asks the route (and asks again for a search,
// never filtering the rows it holds), and the two tabs read the workspace the account page names.
const api = { call: vi.fn() };
const useRoute = vi.fn();
/** The operator's roles: an Owner unless a test says Support, or none for someone with no role (C-125). */
const operator = vi.hoisted(() => ({ roles: ['owner'] as string[] | null }));
vi.mock('@buffcore/admin-shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/admin-shell')>()),
  useAdmin: () => ({ api, me: operator.roles ? { operator: { roles: operator.roles } } : {} }),
}));
vi.mock('@buffcore/sdk/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/sdk/react')>()),
  useRoute: (...args: unknown[]) => useRoute(...args),
}));

const { WorkspacesScreen, accountPath } = await import('./WorkspacesScreen.tsx');
const { WorkspaceBalanceTab, WorkspaceLinesTab } = await import('./WorkspaceTabs.tsx');

const show = (ui: ReactNode, locale = 'en') =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale, pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const row = (id: string, name: string, extra: object = {}) => ({
  id,
  name,
  owner: { name: 'Priya Raman', email: `${id}@example.test` },
  lines: 2,
  balanceCents: 1850,
  joinedAt: '2026-11-10T09:00:00Z',
  ...extra,
});
const page = (items: object[], extra: object = {}) => ({
  items,
  nextCursor: null,
  total: items.length,
  readAt: '2026-11-18T09:20:00Z',
  ...extra,
});

beforeEach(() => {
  api.call.mockReset();
  useRoute.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

it('reads the list from the route and opens a workspace on its account page', async () => {
  api.call.mockResolvedValue(
    page([row('kettle', 'Kettle & Crumb', { lastSent: '2026-11-18T09:15:00Z' })]),
  );
  const assign = vi.fn();
  vi.stubGlobal('location', { assign });
  show(<WorkspacesScreen />);
  fireEvent.click(await screen.findByText('Kettle & Crumb'));
  expect(assign).toHaveBeenCalledWith('/people/accounts?account=kettle');
  expect(accountPath('a b')).toBe('/people/accounts?account=a%20b');
  expect(api.call.mock.calls[0]?.[1]).toEqual({ query: { q: '', limit: 50 } });
});

it('asks the route again for a search, and says when it finds none', async () => {
  api.call.mockResolvedValueOnce(page([row('kettle', 'Kettle & Crumb')], { total: 3 }));
  show(<WorkspacesScreen />);
  await screen.findByText('Kettle & Crumb');
  api.call.mockResolvedValueOnce(page([], { total: 3 }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
  expect(await screen.findByText('No workspace matches “zzz”')).toBeTruthy();
  expect(api.call.mock.calls.at(-1)?.[1]).toEqual({ query: { q: 'zzz', limit: 50 } });
});

it('adds the next page under the first, from the cursor the route gave', async () => {
  api.call.mockResolvedValueOnce(page([row('a', 'Alpha Bakery')], { nextCursor: '1', total: 2 }));
  show(<WorkspacesScreen />);
  await screen.findByText('Alpha Bakery');
  api.call.mockResolvedValueOnce(page([row('b', 'Beta Books')], { total: 2 }));
  fireEvent.click(screen.getByText('Show more'));
  expect(await screen.findByText('Beta Books')).toBeTruthy();
  expect(screen.getByText('Alpha Bakery')).toBeTruthy();
  expect(api.call.mock.calls.at(-1)?.[1]).toEqual({ query: { q: '', limit: 50, cursor: '1' } });
  expect(screen.queryByText('Show more')).toBeNull();
});

it('says what went wrong and tries again', async () => {
  api.call.mockRejectedValueOnce(new Error('offline'));
  show(<WorkspacesScreen />);
  const retry = await screen.findByText('Try again');
  api.call.mockResolvedValueOnce(page([row('kettle', 'Kettle & Crumb')]));
  fireEvent.click(retry);
  expect(await screen.findByText('Kettle & Crumb')).toBeTruthy();
});

it('drops the answer to a search that was asked before the newest one', async () => {
  let slow: (value: unknown) => void = () => {};
  api.call.mockImplementationOnce(() => new Promise((resolve) => (slow = resolve)));
  show(<WorkspacesScreen />);
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  api.call.mockResolvedValueOnce(page([row('b', 'Beta Books')]));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'beta' } });
  expect(await screen.findByText('Beta Books')).toBeTruthy();
  slow(page([row('a', 'Alpha Bakery')]));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.queryByText('Alpha Bakery')).toBeNull();
});

it('drops the failure of a search that was asked before the newest one, too', async () => {
  let slow: (error: Error) => void = () => {};
  api.call.mockImplementationOnce(() => new Promise((_resolve, reject) => (slow = reject)));
  show(<WorkspacesScreen />);
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  api.call.mockResolvedValueOnce(page([row('b', 'Beta Books')]));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'beta' } });
  expect(await screen.findByText('Beta Books')).toBeTruthy();
  slow(new Error('too late'));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText('Beta Books')).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
});

it('reads a workspace’s lines by the account the page names, in Maya’s words for each purpose', () => {
  useRoute.mockReturnValue({
    isPending: false,
    data: {
      lines: [
        {
          id: '1',
          address: 'hello@lumen.example',
          owner: { kind: 'team' },
          purpose: 'social_sign_ups',
          status: 'waiting',
        },
      ],
      waitingDomain: 'lumen.example',
      waitingSince: '2026-11-14T14:10:00Z',
      shared: null,
    },
  });
  show(<WorkspaceLinesTab id="acct-1" />);
  expect(useRoute.mock.calls[0]?.[2]).toEqual({ params: { accountId: 'acct-1' } });
  expect(screen.getByText('hello@lumen.example')).toBeTruthy();
  expect(screen.getByText('Sign-ups')).toBeTruthy();
  // The route says since when the domain has waited, and the banner says it.
  expect(screen.getByText(/lumen\.example, has been waiting since Nov 1[34]/)).toBeTruthy();
});

it('says its shared address, or that it has one, when it has no addresses of its own', () => {
  useRoute.mockReturnValue({
    isPending: false,
    data: { lines: [], waitingDomain: null, waitingSince: null, shared: 'kettle@reach.test' },
  });
  show(<WorkspaceLinesTab id="acct-1" />);
  expect(screen.getByText(/kettle@reach\.test/)).toBeTruthy();
  expect(screen.queryByText(/waiting since/)).toBeNull();
});

it('reads a workspace’s balance entries by the account the page names', () => {
  useRoute.mockReturnValue({
    isPending: false,
    data: {
      entries: [
        { id: 's', kind: 'credit', what: 'starter', cents: 200, at: '2026-11-01T10:00:00Z' },
      ],
    },
  });
  show(<WorkspaceBalanceTab id="acct-2" />);
  expect(useRoute.mock.calls[0]?.[2]).toEqual({ params: { accountId: 'acct-2' } });
  expect(screen.getAllByText('Starter credit').length).toBeGreaterThan(0);
});

it('counts the balance’s years from when it was read, not from the clock', () => {
  const old = { id: 's', kind: 'credit', what: 'starter', cents: 200, at: '2025-12-30T15:00:00Z' };
  // Read in December 2025, the starter credit is this year's: no year on it. Read now, it has one.
  useRoute.mockReturnValue({
    isPending: false,
    data: { entries: [old] },
    dataUpdatedAt: Date.parse('2025-12-30T16:00:00Z'),
  });
  const first = show(<WorkspaceBalanceTab id="acct-2" />);
  expect(first.container.textContent).not.toContain('2025');
  first.unmount();
  useRoute.mockReturnValue({ isPending: false, data: { entries: [old] } });
  const second = show(<WorkspaceBalanceTab id="acct-2" />);
  expect(second.container.textContent).toContain('2025');
});

it('tells an operator who isn’t an Owner that the tab is the Owner’s, and reads nothing (CONSOLE-01)', () => {
  operator.roles = ['support'];
  useRoute.mockReturnValue({ isPending: false, error: new Error('forbidden'), refetch: vi.fn() });
  const lines = show(<WorkspaceLinesTab id="acct-1" />);
  expect(screen.getByText('Only an Owner reads a workspace’s lines.')).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
  expect(useRoute.mock.calls.at(-1)?.[3]).toEqual({ enabled: false });
  lines.unmount();
  show(<WorkspaceBalanceTab id="acct-1" />);
  expect(screen.getByText('Only an Owner reads a workspace’s balance.')).toBeTruthy();
  expect(useRoute.mock.calls.at(-1)?.[3]).toEqual({ enabled: false });
  cleanup();
  // Someone signed in with no operator role reads the same line.
  operator.roles = null;
  show(<WorkspaceLinesTab id="acct-1" />);
  expect(screen.getByText('Only an Owner reads a workspace’s lines.')).toBeTruthy();
  operator.roles = ['owner'];
});

it('waits for each tab, and says what went wrong with a way to try again', () => {
  useRoute.mockReturnValue({ isPending: true });
  const first = show(<WorkspaceLinesTab id="x" />);
  expect(first.container.textContent).not.toContain('Address');
  first.unmount();
  const refetch = vi.fn();
  useRoute.mockReturnValue({ isPending: false, error: new Error('down'), refetch });
  const second = show(<WorkspaceBalanceTab id="x" />);
  fireEvent.click(screen.getByText('Try again'));
  expect(refetch).toHaveBeenCalledTimes(1);
  second.unmount();
  show(<WorkspaceLinesTab id="x" />);
  fireEvent.click(screen.getByText('Try again'));
  expect(refetch).toHaveBeenCalledTimes(2);
});

it('puts Workspaces on the rail for owners, as an audited read, and Reach’s tabs on the account page', () => {
  const options = consoleOptions({ apiUrl: 'http://api.test', environment: 'development' });
  const [item] = options.sections?.[0]?.items ?? [];
  expect(item).toMatchObject({ path: '/workspaces', roles: ['owner'], audit: true });
  // Reach's Money tab (C-129), then its own Sending tab (C-130).
  expect(options.people?.accountTabs?.map((tab) => tab.key)).toEqual([
    'lines',
    'balance',
    'money',
    'sending',
  ]);
  // Money (C-129) and Sending health (C-130) are on the rail under Workspaces, each an audited read.
  expect(options.sections?.[0]?.items.map((one) => one.path)).toEqual([
    '/workspaces',
    '/money',
    '/sending',
  ]);
  expect(options.sections?.[0]?.items[1]).toMatchObject({ roles: ['owner'], audit: true });
  // Sending health is for the Owner and Support (the owners' names are contact data).
  expect(options.sections?.[0]?.items[2]).toMatchObject({
    path: '/sending',
    roles: ['owner', 'support'],
    audit: true,
  });
});

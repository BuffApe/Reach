import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };

// C-129: the live containers around the money views. `/money` and a workspace's Money tab read
// `reach.list_topups`, and a refund asks `reach.refund_topup` with one key for each press: a retry, or a
// row waiting on Stripe, sends the same key and the same amount. The route answers; the sheet and the
// list say what it said.
const api = { call: vi.fn() };
const useRoute = vi.fn();
/** The operator's roles: an Owner unless a test says Support (C-125). */
const operator = vi.hoisted(() => ({ roles: ['owner'] as string[] }));
vi.mock('@buffcore/admin-shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/admin-shell')>()),
  useAdmin: () => ({ api, me: { operator: { roles: operator.roles } } }),
}));
vi.mock('@buffcore/sdk/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/sdk/react')>()),
  useRoute: (...args: unknown[]) => useRoute(...args),
}));

const { MoneyScreen, AUDIT_PATH } = await import('./MoneyScreen.tsx');
const { openReceipt } = await import('./money-rows.ts');
const { WorkspaceMoneyTab } = await import('./WorkspaceMoneyTab.tsx');

const show = (ui: ReactNode) =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale: 'en', pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const item = (over: object = {}) => ({
  id: 'L1',
  workspaceId: 'w1',
  workspace: 'Kettle & Crumb',
  owner: 'Priya Raman',
  amountCents: 2000,
  status: 'paid',
  at: '2026-11-12T10:15:00Z',
  feeCents: 88,
  refundedCents: 0,
  balanceCents: 1420,
  heldCents: 0,
  ...over,
});
const page = (items: object[]) => ({
  timeZone: 'America/New_York',
  range: { from: '2026-11-01T04:00:00Z', to: '2026-11-18T09:20:00Z' },
  readAt: '2026-11-18T09:20:00Z',
  totals: {
    paid: 1,
    paidCents: 2000,
    refundedCents: 0,
    chargedCents: 120,
    costCents: 100,
    markupCents: 20,
  },
  items,
});

/** What the route holds now: the next read answers with it. */
let data = page([item()]);
const refetch = vi.fn(async () => ({ data }));

beforeEach(() => {
  api.call.mockReset();
  refetch.mockClear();
  data = page([item()]);
  useRoute.mockReset();
  useRoute.mockImplementation(() => ({ isPending: false, data, refetch }));
});
afterEach(() => vi.unstubAllGlobals());

const refundButton = () => screen.getByRole('button', { name: 'Refund up to $14.20' });
/** Says why, as every new refund must (CONSOLE-03). */
const why = (reason = 'Asked by the owner') =>
  fireEvent.change(screen.getByLabelText('Why'), { target: { value: reason } });

it('reads the period’s top-ups and totals in the zone the route names, and asks again for another period', () => {
  show(<MoneyScreen />);
  expect(useRoute.mock.calls[0]?.[2]).toEqual({ query: { period: 'month' } });
  expect(screen.getByText('Kettle & Crumb')).toBeTruthy();
  expect(screen.getByText('Eastern Time')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'week' } });
  expect(useRoute.mock.calls.at(-1)?.[2]).toEqual({ query: { period: 'week' } });
});

it('opens a workspace on its account page, and a refund’s audit in the console’s audit log', () => {
  const assign = vi.fn();
  vi.stubGlobal('location', { assign });
  data = page([
    item({ refundedCents: 500, refundedAt: '2026-11-17T13:00:00Z', refundedBy: 'Rosa Medina' }),
  ]);
  show(<MoneyScreen />);
  fireEvent.click(screen.getByText('Kettle & Crumb'));
  expect(assign).toHaveBeenCalledWith('/people/accounts?account=w1');
  fireEvent.click(screen.getByRole('button', { name: 'Open the audit log' }));
  expect(assign).toHaveBeenCalledWith(AUDIT_PATH);
});

it('offers no refund to an operator who isn’t an Owner, and their Money tab says why (CONSOLE-01)', () => {
  operator.roles = ['support'];
  const page = show(<MoneyScreen />);
  expect(screen.getByText('Kettle & Crumb')).toBeTruthy();
  expect(screen.getByText('Only an Owner can give money back.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Refund up to $14.20' })).toBeNull();
  page.unmount();
  show(<WorkspaceMoneyTab id="w1" />);
  expect(screen.getByText('Only an Owner reads a workspace’s money.')).toBeTruthy();
  expect(useRoute.mock.calls.at(-1)?.[3]).toEqual({ enabled: false });
  operator.roles = ['owner'];
});

it('waits for the route, and says what went wrong with a way to try again', () => {
  useRoute.mockReturnValue({ isPending: true });
  const first = show(<MoneyScreen />);
  expect(first.container.textContent).not.toContain('Top-ups');
  first.unmount();
  useRoute.mockReturnValue({ isPending: false, error: new Error('down'), refetch });
  const second = show(<MoneyScreen />);
  fireEvent.click(screen.getByText('Try again'));
  expect(refetch).toHaveBeenCalledTimes(1);
  second.unmount();
  show(<WorkspaceMoneyTab id="w1" />);
  fireEvent.click(screen.getByText('Try again'));
  expect(refetch).toHaveBeenCalledTimes(2);
  expect(useRoute).toHaveBeenCalled();
});

it('gives money back with one key for the press, and says what went back and the balance now', async () => {
  show(<MoneyScreen />);
  fireEvent.click(refundButton());
  api.call.mockImplementationOnce(async () => {
    data = page([
      item({
        refundedCents: 1420,
        refundedAt: '2026-11-18T09:21:00Z',
        refundedBy: 'Rosa',
        balanceCents: 0,
      }),
    ]);
    return { status: 'refunded', refundedCents: 1420, balanceCents: 0 };
  });
  fireEvent.change(screen.getByLabelText('Why'), { target: { value: 'Closing the shop' } });
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  expect(
    await screen.findByText(
      /\$14\.20 is on its way back to Priya Raman’s card\. Kettle & Crumb’s balance is now \$0\.00\./,
    ),
  ).toBeTruthy();
  const [route, request] = api.call.mock.calls[0] ?? [];
  expect(route?.name).toBe('refund_topup');
  expect(request).toEqual({
    params: { topupId: 'L1' },
    body: {
      key: expect.stringMatching(/^[0-9a-f-]{36}$/),
      cents: 1420,
      reason: 'Closing the shop',
    },
  });
  expect(refetch).toHaveBeenCalled();
  // Dismissing it takes the notice away.
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText(/is on its way back/)).toBeNull();
});

it('asks why before a refund goes, and sends nothing until staff say', async () => {
  show(<MoneyScreen />);
  fireEvent.click(refundButton());
  expect(screen.queryByText('Say why first.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  expect(screen.getByText('Say why first.')).toBeTruthy();
  expect(api.call).not.toHaveBeenCalled();
  api.call.mockResolvedValueOnce({ status: 'refunded', refundedCents: 1420, balanceCents: 0 });
  why();
  expect(screen.queryByText('Say why first.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  expect(api.call.mock.calls[0]?.[1]).toMatchObject({ body: { reason: 'Asked by the owner' } });
});

it('sends the same press again, with its key and amount, when Stripe didn’t answer', async () => {
  show(<MoneyScreen />);
  fireEvent.click(refundButton());
  why();
  api.call.mockRejectedValueOnce(new Error('timeout'));
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  // It may have gone: the sheet says so, never "nothing went back".
  expect(await screen.findByText('Stripe didn’t answer')).toBeTruthy();
  expect(screen.queryByText(/Nothing of the/)).toBeNull();
  api.call.mockResolvedValueOnce({ status: 'refunded', refundedCents: 1420, balanceCents: 0 });
  fireEvent.click(screen.getByRole('button', { name: 'Try again: refund $14.20' }));
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(2));
  const [first, second] = api.call.mock.calls.map(([, request]) => request);
  expect(second).toEqual(first);
});

it('opens a row waiting on Stripe on its own press: its key, its amount, nothing new', async () => {
  data = page([
    item({
      balanceCents: 3919,
      waiting: { key: 'press-1', cents: 2000, at: '2026-11-18T09:18:00Z', by: 'Rosa Medina' },
    }),
  ]);
  show(<MoneyScreen />);
  fireEvent.click(screen.getByRole('button', { name: 'Try again: refund $20.00' }));
  expect(screen.getByText('Stripe didn’t answer')).toBeTruthy();
  api.call.mockResolvedValueOnce({ status: 'unavailable', canRetry: true, balanceCents: 3919 });
  fireEvent.click(
    screen.getAllByRole('button', { name: 'Try again: refund $20.00' }).at(-1) as HTMLElement,
  );
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  expect(api.call.mock.calls[0]?.[1]).toEqual({
    params: { topupId: 'L1' },
    body: { key: 'press-1', cents: 2000, reason: '' },
  });
});

it('says Stripe already gave it back, or that the bank is disputing it, and nothing went back', async () => {
  show(<MoneyScreen />);
  for (const [why, words] of [
    ['already-refunded', /Stripe already gave this back/],
    ['disputed', /is disputing this payment/],
  ] as const) {
    fireEvent.click(refundButton());
    fireEvent.change(screen.getByLabelText('Why'), { target: { value: 'Asked by the owner' } });
    api.call.mockResolvedValueOnce({ status: 'refused', why, balanceCents: 1420 });
    fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
    expect(await screen.findByText('Nothing went back')).toBeTruthy();
    expect(screen.getByText(words)).toBeTruthy();
    // Closing the sheet reads the list again.
    refetch.mockClear();
    // The sheet's own close and its footer's both close it.
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0] as HTMLElement);
    await waitFor(() => expect(screen.queryByText('Nothing went back')).toBeNull());
    expect(refetch).toHaveBeenCalledTimes(1);
  }
});

it('opens the sheet on the most that can go back when another refund holds some', async () => {
  show(<MoneyScreen />);
  fireEvent.click(refundButton());
  why();
  api.call.mockResolvedValueOnce({ status: 'too-much', mostCents: 500, balanceCents: 1420 });
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  await waitFor(() =>
    expect((screen.getByLabelText('Amount in US dollars') as HTMLInputElement).value).toBe('5.00'),
  );
  expect(screen.queryByText('Stripe didn’t answer')).toBeNull();
});

it('lets the typed amount and the reason be changed before the press', () => {
  show(<MoneyScreen />);
  fireEvent.click(refundButton());
  fireEvent.change(screen.getByLabelText('Amount in US dollars'), { target: { value: '5' } });
  expect(screen.getByRole('button', { name: 'Refund $5.00' })).toBeTruthy();
});

it('shows a workspace’s own top-ups from the first, in the zone, and gives money back there too', async () => {
  const { container } = show(<WorkspaceMoneyTab id="w1" />);
  expect(useRoute.mock.calls[0]?.[2]).toEqual({ query: { accountId: 'w1' } });
  expect(screen.getByText('Eastern Time')).toBeTruthy();
  expect(container.textContent).toContain('Paid');
  fireEvent.click(refundButton());
  why();
  api.call.mockResolvedValueOnce({ status: 'refunded', refundedCents: 1420, balanceCents: 0 });
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  expect(await screen.findByText(/is on its way back to Priya Raman’s card/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText(/is on its way back/)).toBeNull();
});

it('opens a receipt in a tab of its own, with nothing it could reach back through', () => {
  const open = vi.fn();
  vi.stubGlobal('open', open);
  openReceipt('https://pay.stripe.com/receipts/r1');
  expect(open).toHaveBeenCalledWith('https://pay.stripe.com/receipts/r1', '_blank', 'noopener');
});

it('opens the audit of a refund that failed, from a workspace’s Money tab', () => {
  const assign = vi.fn();
  vi.stubGlobal('location', { assign });
  data = page([
    item({ refundFailed: { cents: 1000, at: '2026-11-06T16:40:00Z', by: 'Rosa Medina' } }),
  ]);
  show(<WorkspaceMoneyTab id="w1" />);
  fireEvent.click(screen.getByRole('button', { name: 'Open the audit log' }));
  expect(assign).toHaveBeenCalledWith(AUDIT_PATH);
});

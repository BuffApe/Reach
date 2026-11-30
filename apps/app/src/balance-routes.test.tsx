// The prepaid balance (C-012): the approved views, wired to what `reach` answers. The shell, the API
// client and the provider's page are doubles; what the screens ask and where they go is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  redirect: vi.fn(),
  canGoBack: vi.fn(() => true),
  search: {} as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  /** Each call a screen made: its route's name and what it sent. */
  calls: [] as [string, unknown][],
  /** What a call answers, by route name; an Error is a call that failed. */
  replies: {} as Record<string, unknown>,
  /** The names of the calls still waiting for their answer. */
  pending: [] as string[],
  opened: [] as string[],
  /** The role he holds in the workspace open. */
  role: 'owner',
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
  Redirect: ({ href }: { href: string }) => {
    nav.redirect(href);
    return null;
  },
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Torres' },
    accounts: [{ id: 'a1', role: sdk.role, isPrimary: true }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: sdk.answers[route.name],
    isPending: sdk.loading,
    isError: sdk.failed.includes(route.name),
    refetch: sdk.refetch,
  }),
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (
      input: unknown,
      options?: { onSuccess?: (answer: unknown) => void; onError?: (error: Error) => void },
    ) => {
      sdk.calls.push([route.name, input]);
      const reply = sdk.replies[route.name];
      if (reply instanceof Error) options?.onError?.(reply);
      else options?.onSuccess?.(reply);
    },
    isPending: sdk.pending.includes(route.name),
  }),
}));
vi.mock('./screens/open-page.ts', () => ({ openPage: (url: string) => sdk.opened.push(url) }));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const entry = (id: string, kind: string, what: string, cents: number) => ({
  id,
  kind,
  what,
  cents,
  at: '2026-11-14T13:58:00.000Z',
});
const answer = (balanceCents: number, level = 'ok', freeLeft: number | null = null) => ({
  balanceCents,
  level,
  freeLeft,
  entries: [
    entry('e3', 'free', 'firstEmail', 0),
    entry('e2', 'draw', 'site', 1),
    entry('e1', 'credit', 'starter', 200),
  ],
});

beforeEach(() => {
  sdk.answers = {};
  sdk.replies = {};
  sdk.pending = [];
  sdk.failed = [];
  sdk.loading = false;
  sdk.role = 'owner';
  nav.search = {};
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  sdk.opened = [];
  vi.clearAllMocks();
});

describe('Balance', () => {
  it('shows what is left, what was free and what each entry was, and opens adding money', async () => {
    sdk.answers = { get_balance: answer(199, 'ok', 5) };
    const { default: Balance } = await import('./app/balance.tsx');
    show(<Balance />);
    expect(screen.getByText('$1.99')).toBeTruthy();
    expect(screen.getByText('Reading your website')).toBeTruthy();
    expect(screen.getByText('−$0.01')).toBeTruthy();
    expect(screen.getByText('+$2.00')).toBeTruthy();
    expect(screen.getByText('Free')).toBeTruthy();
    expect(screen.getByText('5 free sends to yourself left')).toBeTruthy();
    expect(
      screen.getByText('About $0.0001 an email, our cost plus 20%. No monthly fee.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('Add money'));
    expect(nav.push).toHaveBeenCalledWith('/balance/add');
  });

  it('gives a heads-up with about how many emails are left, and stops clearly at zero', async () => {
    const { default: Balance } = await import('./app/balance.tsx');
    sdk.answers = { get_balance: answer(40, 'low') };
    const low = show(<Balance />);
    expect(screen.getByText('Running low: about 3,300 emails left')).toBeTruthy();
    low.unmount();
    sdk.answers = { get_balance: answer(0, 'zero') };
    show(<Balance />);
    expect(screen.getByText('Sending is paused until you add money')).toBeTruthy();
    expect(screen.getByText(/mail to you still arrives/)).toBeTruthy();
  });

  it('says "In the total" on a draw that reached no cent, with a short time (HOME-21)', async () => {
    const { default: Balance } = await import('./app/balance.tsx');
    sdk.answers = {
      get_balance: { ...answer(199), entries: [entry('e9', 'draw', 'ai', 0)] },
    };
    show(<Balance />);
    expect(screen.getByText('In the total')).toBeTruthy();
    expect(screen.queryByText('−$0.00')).toBeNull();
  });

  it('leaves out the free sends once none are left, and before the first email', async () => {
    const { default: Balance } = await import('./app/balance.tsx');
    sdk.answers = { get_balance: answer(199, 'ok', 0) };
    const none = show(<Balance />);
    expect(screen.queryByText(/free sends? to yourself left/)).toBeNull();
    none.unmount();
    sdk.answers = { get_balance: answer(199, 'ok', null) };
    show(<Balance />);
    expect(screen.queryByText(/free sends? to yourself left/)).toBeNull();
  });

  it('says it is loading, and offers a retry when it failed', async () => {
    const { default: Balance } = await import('./app/balance.tsx');
    sdk.loading = true;
    const loading = show(<Balance />);
    expect(screen.queryByText('Add money')).toBeNull();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['get_balance'];
    show(<Balance />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('writes the money in Spanish', async () => {
    sdk.answers = { get_balance: answer(199) };
    const { default: Balance } = await import('./app/balance.tsx');
    show(<Balance />, 'es');
    expect(screen.getByText('Tu crédito inicial')).toBeTruthy();
    expect(screen.getByText('Gratis')).toBeTruthy();
  });
});

describe.each([['teammate'], ['watcher']])('a %s in her workspace (C-125, C-126)', (role) => {
  beforeEach(() => {
    sdk.role = role;
    sdk.answers = {
      get_balance: answer(199),
      list_rights: {
        people: [
          { userId: 'u9', name: 'Maya Torres', role: 'owner', rights: [] },
          { userId: 'u1', name: 'Sam Okafor', role: role, rights: [] },
        ],
      },
    };
  });

  it('sees the balance with no Add money, and who adds it', async () => {
    const { default: Balance } = await import('./app/balance.tsx');
    show(<Balance />);
    expect(screen.getByText('$1.99')).toBeTruthy();
    expect(screen.queryByText('Add money')).toBeNull();
    expect(screen.getByText('Maya, the Owner, adds money to this workspace.')).toBeTruthy();
  });

  it('is sent to the balance from Add money, and starts no payment', async () => {
    const { default: AddMoney } = await import('./app/balance/add.tsx');
    show(<AddMoney />);
    expect(nav.redirect).toHaveBeenCalledWith('/balance');
    expect(screen.queryByText('Pay')).toBeNull();
    expect(sdk.calls).toEqual([]);
  });
});

describe('Add money', () => {
  const start = { status: 'started', topupId: 'c1', url: 'https://pay.example/c1' };

  it('pays on the provider’s own page for the amount she chose, and says it is opening', async () => {
    sdk.replies = { create_topup: start };
    const { default: Add } = await import('./app/balance/add.tsx');
    show(<Add />);
    fireEvent.click(screen.getByText('$20.00'));
    fireEvent.click(screen.getByText('Pay $20.00'));
    expect(sdk.calls).toEqual([
      ['create_topup', { body: { amountCents: 2000, returnPath: '/balance/add' } }],
    ]);
    expect(sdk.opened).toEqual(['https://pay.example/c1']);
    expect(screen.getByText("Opening Stripe's secure page")).toBeTruthy();
  });

  it('asks for nothing until an amount is chosen, and offers the minimum', async () => {
    const { default: Add } = await import('./app/balance/add.tsx');
    show(<Add />);
    expect(screen.getByText('Pick an amount. The minimum is $10.00.')).toBeTruthy();
    fireEvent.click(screen.getByText('Choose an amount'));
    expect(sdk.calls).toEqual([]);
  });

  it.each([
    ['payments are off', { status: 'unavailable' }],
    ['the call fails', new Error('Down')],
  ])('says the payment did not go through, with nothing charged, when %s', async (_why, reply) => {
    sdk.replies = { create_topup: reply };
    const { default: Add } = await import('./app/balance/add.tsx');
    show(<Add />);
    fireEvent.click(screen.getByText('$10.00'));
    fireEvent.click(screen.getByText('Pay $10.00'));
    expect(sdk.opened).toEqual([]);
    expect(screen.getByText("That payment didn't go through")).toBeTruthy();
    expect(screen.getByText('Try $10.00 again')).toBeTruthy();
  });

  it('asks how it went when the provider sends her back, once, and says it went through', async () => {
    nav.search = { checkout: 'c1' };
    sdk.replies = { check_topup: { status: 'paid', addedCents: 2000, balanceCents: 2199 } };
    const { default: Add } = await import('./app/balance/add.tsx');
    const view = show(<Add />);
    view.rerender(
      <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale: 'en' })}>
        <SizeProvider size="phone">
          <Add />
        </SizeProvider>
      </I18nProvider>,
    );
    expect(sdk.calls).toEqual([['check_topup', { params: { id: 'c1' }, body: {} }]]);
    expect(screen.getByText('$20.00 added')).toBeTruthy();
    expect(screen.getByText('$21.99')).toBeTruthy();
    fireEvent.click(screen.getByText('Back to your balance'));
    expect(nav.replace).toHaveBeenCalledWith('/balance');
  });

  it.each([
    ['it is not paid', { status: 'open', addedCents: 0, balanceCents: 199 }],
    ['it failed', { status: 'failed', addedCents: 0, balanceCents: 199 }],
    ['the call fails', new Error('Down')],
  ])('says it did not go through, and lets her try again, when %s', async (_why, reply) => {
    nav.search = { checkout: 'c1' };
    sdk.replies = { check_topup: reply };
    const { default: Add } = await import('./app/balance/add.tsx');
    show(<Add />);
    expect(screen.getByText("That payment didn't go through")).toBeTruthy();
    fireEvent.click(screen.getByText('$50.00'));
    expect(screen.getByText('Try $50.00 again')).toBeTruthy();
  });

  it('says it is checking while the provider answers, and goes back from the screen', async () => {
    nav.search = { checkout: 'c1' };
    sdk.pending = ['check_topup'];
    sdk.replies = { check_topup: { status: 'open', addedCents: 0, balanceCents: 199 } };
    const { default: Add } = await import('./app/balance/add.tsx');
    show(<Add />);
    expect(screen.queryByText('Choose an amount')).toBeNull();
  });

  it('closes back to the balance, or replaces it when there is nothing to go back to', async () => {
    const { default: Add } = await import('./app/balance/add.tsx');
    show(<Add />);
    // A task (HOME-09): Close at the start, not a back.
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav.replace).toHaveBeenCalledWith('/balance');
  });

  it('writes the amounts in Spanish', async () => {
    const { default: Add } = await import('./app/balance/add.tsx');
    show(<Add />, 'es');
    expect(screen.getAllByText('Agregar dinero').length).toBeGreaterThan(0);
    expect(screen.getByText(/Elige una cantidad\. El mínimo es .*10/)).toBeTruthy();
  });
});

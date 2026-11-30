// What a business's own people open from an email (C-064): choosing topics or stopping everything at
// /u/[token], and "You're confirmed" at /confirmed/[token]. The shell, the API client and the router
// are doubles; what the pages ask, what they show and where they go is tested. Made-up people only.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  search: { token: 'tok-priya' } as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  /** What each write answers, by route name. */
  results: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  reset: vi.fn(),
  asked: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({ useShell: () => ({ api: {} }) }));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }, input: unknown) => {
    sdk.asked[route.name] = input;
    return {
      data: sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.calls.push([route.name, input]);
      // A call that failed never reaches onSuccess.
      if (!sdk.failed.includes(route.name)) options?.onSuccess?.(sdk.results[route.name]);
    },
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const topic = (key: string, on: boolean, over: object = {}) => ({
  key,
  name: null as string | null,
  about: null as string | null,
  starter: ['newsletter', 'updates', 'offers'].includes(key),
  on,
  ...over,
});
/** A page as `contacts` answers it for Priya's link: two topics on, Offers off, and one she added. */
const page = (over: object = {}) => ({
  state: 'open',
  business: 'Lumen Notes',
  email: 'priya.nair@example.com',
  days: 90,
  topics: [
    topic('newsletter', true),
    topic('updates', true),
    topic('offers', false),
    topic('t-beta', false, { name: 'Beta invites', about: 'First look.' }),
  ],
  confirms: [],
  confirmed: false,
  ...over,
});
const unknown = page({ state: 'unknown', business: '', email: '', topics: [] });

beforeEach(() => {
  sdk.answers = { get_link: page() };
  sdk.results = {};
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  nav.search = { token: 'tok-priya' };
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
});

describe('Choose topics or stop everything', () => {
  const open = () => import('./app/u/[token].tsx');

  it('shows the business, the address and each topic as it stands, with no app around it', async () => {
    const { default: Page } = await open();
    show(<Page />);
    expect(sdk.asked.get_link).toEqual({ params: { token: 'tok-priya' } });
    expect(screen.getByText('Your emails from Lumen Notes')).toBeTruthy();
    expect(
      screen.getByText('These go to priya.nair@example.com. Choose what you want to hear about.'),
    ).toBeTruthy();
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.getByText('Product updates')).toBeTruthy();
    // A starter has its own line; one she added has hers.
    expect(screen.getByText('What is new in the product, when it ships.')).toBeTruthy();
    expect(screen.getByText('Beta invites')).toBeTruthy();
    expect(screen.getByText('First look.')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Newsletter' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByRole('checkbox', { name: 'Offers' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    // Ticks that wait for Save (START-25), and a page that was made, not sent.
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByText('Made with BuffApe Reach')).toBeTruthy();
    expect(screen.queryByText('Inbox')).toBeNull();
  });

  it('keeps each choice until they save, then saves the topics that are on and says so', async () => {
    const { default: Page } = await open();
    show(<Page />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Offers' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Newsletter' }));
    expect(sdk.calls).toEqual([]);
    sdk.results.save_link = page({
      topics: [
        topic('newsletter', false),
        topic('updates', true),
        topic('offers', true),
        topic('t-beta', false, { name: 'Beta invites' }),
      ],
    });
    fireEvent.click(screen.getByText('Save my choices'));
    expect(sdk.calls).toEqual([
      ['save_link', { params: { token: 'tok-priya' }, body: { on: ['updates', 'offers'] } }],
    ]);
    expect(screen.getByText('Saved.')).toBeTruthy();
    // A change after saving asks to save again.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Product updates' }));
    expect(screen.queryByText('Saved.')).toBeNull();
    expect(screen.getByText('Save my choices')).toBeTruthy();
  });

  it('can tick a topic on and off again before saving', async () => {
    const { default: Page } = await open();
    show(<Page />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Offers' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Offers' }));
    sdk.results.save_link = page();
    fireEvent.click(screen.getByText('Save my choices'));
    expect(sdk.calls[0]).toEqual([
      'save_link',
      { params: { token: 'tok-priya' }, body: { on: ['newsletter', 'updates'] } },
    ]);
  });

  it('does not say saved when the link went out of date meanwhile', async () => {
    const { default: Page } = await open();
    show(<Page />);
    sdk.results.save_link = page({ state: 'expired' });
    fireEvent.click(screen.getByText('Save my choices'));
    expect(screen.queryByText('Saved.')).toBeNull();
    expect(screen.getByText('This link is out of date')).toBeTruthy();
  });

  it('stops everything in one tap, and takes it back with Undo', async () => {
    const { default: Page } = await open();
    show(<Page />);
    sdk.results.stop_link = page({
      state: 'stopped',
      topics: [topic('newsletter', false), topic('updates', false)],
    });
    fireEvent.click(screen.getByText('Unsubscribe from everything'));
    expect(sdk.calls).toEqual([['stop_link', { params: { token: 'tok-priya' }, body: {} }]]);
    expect(screen.getByText("You're unsubscribed")).toBeTruthy();
    sdk.results.undo_link = page();
    fireEvent.click(screen.getByText('Undo'));
    expect(sdk.calls[1]).toEqual(['undo_link', { params: { token: 'tok-priya' }, body: {} }]);
    expect(screen.getByText('Your emails from Lumen Notes')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Newsletter' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('opens on "You\'re unsubscribed" for someone who already stopped', async () => {
    sdk.answers = { get_link: page({ state: 'stopped' }) };
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText("You're unsubscribed")).toBeTruthy();
  });

  it('says a link is out of date, and still stops with one tap', async () => {
    sdk.answers = { get_link: page({ state: 'expired' }) };
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText('This link is out of date')).toBeTruthy();
    expect(screen.getByText(/work for 90 days/)).toBeTruthy();
    sdk.results.stop_link = page({ state: 'stopped' });
    fireEvent.click(screen.getByText('Unsubscribe from everything'));
    expect(sdk.calls).toEqual([['stop_link', { params: { token: 'tok-priya' }, body: {} }]]);
    expect(screen.getByText("You're unsubscribed")).toBeTruthy();
  });

  it('names no business for a link that was never ours, and offers nothing to change', async () => {
    sdk.answers = { get_link: unknown };
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText("We can't find this page")).toBeTruthy();
    expect(screen.getAllByText('BuffApe Reach').length).toBeGreaterThan(0);
    expect(screen.queryByText('Unsubscribe from everything')).toBeNull();
    expect(screen.queryByText('Lumen Notes')).toBeNull();
  });

  it('says it is loading, and offers a retry when it could not be read', async () => {
    sdk.answers = {};
    sdk.loading = true;
    const { default: Page } = await open();
    show(<Page />).unmount();
    expect(screen.queryByText('Your emails from Lumen Notes')).toBeNull();
    sdk.loading = false;
    sdk.failed = ['get_link'];
    show(<Page />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalledOnce();
    expect(sdk.reset).toHaveBeenCalled();
  });

  it('says so when a link has no token at all, and reads in Spanish', async () => {
    nav.search = {};
    sdk.answers = { get_link: unknown };
    const { default: Page } = await open();
    show(<Page />, 'es');
    expect(sdk.asked.get_link).toEqual({ params: { token: '' } });
    expect(screen.getByText('No encontramos esta página')).toBeTruthy();
  });

  it('reads in Spanish', async () => {
    const { default: Page } = await open();
    show(<Page />, 'es');
    expect(screen.getByText('Tus correos de Lumen Notes')).toBeTruthy();
    expect(screen.getByText('Cancelar todas las suscripciones')).toBeTruthy();
  });
});

describe("You're confirmed", () => {
  const open = () => import('./app/confirmed/[token].tsx');
  const confirming = (over: object = {}) =>
    page({
      confirms: ['updates', 'offers'],
      confirmed: true,
      topics: [
        topic('newsletter', false),
        topic('updates', true),
        topic('offers', true),
        topic('t-beta', false, { name: 'Beta invites' }),
      ],
      ...over,
    });

  it('confirms once the page itself is open, and says what they said yes to', async () => {
    sdk.results.confirm_link = confirming();
    const { default: Page } = await open();
    show(<Page />);
    expect(sdk.calls).toEqual([['confirm_link', { params: { token: 'tok-priya' }, body: {} }]]);
    expect(screen.getByText("You're confirmed")).toBeTruthy();
    expect(screen.getByText(/from Lumen Notes about product updates and offers/)).toBeTruthy();
    // Drawn again with the answer, it does not ask again.
    expect(sdk.calls).toHaveLength(1);
    expect(screen.queryByText('Inbox')).toBeNull();
  });

  it('names what they confirmed even when they have since turned all of it off', async () => {
    sdk.results.confirm_link = confirming({
      topics: [topic('updates', false), topic('offers', false)],
    });
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText(/about product updates and offers/)).toBeTruthy();
  });

  it('opens the page where they choose, from the same link', async () => {
    sdk.results.confirm_link = confirming();
    const { default: Page } = await open();
    show(<Page />);
    fireEvent.click(screen.getByText('Choose what you hear about'));
    expect(nav.replace).toHaveBeenCalledWith('/u/tok-priya');
  });

  it.each(['expired', 'stopped'])(
    'sends a link that is %s to the page that says so, and shows nothing yet',
    async (state) => {
      sdk.results.confirm_link = confirming({ state });
      const { default: Page } = await open();
      show(<Page />);
      expect(nav.replace).toHaveBeenCalledWith('/u/tok-priya');
      expect(screen.queryByText("You're confirmed")).toBeNull();
      expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    },
  );

  it('says a link that was never ours is not found', async () => {
    sdk.results.confirm_link = unknown;
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText("We can't find this page")).toBeTruthy();
  });

  it('offers a retry when it could not confirm, and asks again', async () => {
    sdk.failed = ['confirm_link'];
    const { default: Page } = await open();
    show(<Page />);
    expect(sdk.calls).toHaveLength(1);
    expect(screen.queryByText("You're confirmed")).toBeNull();
    sdk.failed = [];
    sdk.results.confirm_link = confirming();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalled();
    expect(sdk.calls).toHaveLength(2);
    expect(screen.getByText("You're confirmed")).toBeTruthy();
  });

  it('asks with no token when the address has none, and reads in Spanish', async () => {
    nav.search = {};
    sdk.results.confirm_link = confirming();
    const { default: Page } = await open();
    show(<Page />, 'es');
    expect(sdk.calls).toEqual([['confirm_link', { params: { token: '' }, body: {} }]]);
    expect(screen.getByText('Todo confirmado')).toBeTruthy();
  });
});

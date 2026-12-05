// Your product's events (C-009): the approved view, wired to what `contacts` answers. The shell, the API
// client and the router are doubles; what the screen asks, where it goes and what it says is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { whenShort } from './screens/inbox-words.ts';
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const copied = vi.hoisted(() => vi.fn(async (_text: string) => true));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  pending: [] as string[],
  refetch: vi.fn(),
  /** Each write a screen made, and what a successful one answers. */
  calls: [] as [string, unknown][],
  results: {} as Record<string, unknown>,
  reset: vi.fn(),
}));

vi.mock('expo-router', () => ({ router: nav, Redirect: () => null }));
vi.mock('./screens/share.ts', () => ({ copyText: copied }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: { baseUrl: 'https://api.reach.example' } }),
  // The Owner of her workspace brings people in (C-125).
  useMe: () => ({ user: { name: 'Maya Torres' }, accounts: [{ id: 'a1', role: 'owner' }] }),
  useAccountId: () => 'a1',
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: sdk.answers[route.name],
    isPending: route.name === 'get_events' && sdk.loading,
    isError: sdk.failed.includes(route.name),
    refetch: sdk.refetch,
  }),
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.(sdk.results[route.name]);
    },
    isPending: sdk.pending.includes(route.name),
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

/** Short, on the inbox's rule (START-23): today's the hour, this year's the day and the hour. */
const when = (at: string, locale = 'en') => whenShort(locale, at, Date.now());

type Row = {
  id: string;
  name: string;
  who: string | null;
  said: Record<string, string> | null;
  test: boolean;
  origin: 'product' | 'stripe' | 'waitlist';
  at: string;
  email: string | null;
  properties: Record<string, string | number | boolean>;
};
const event = (over: Partial<Row> & { id: string; name: string }): Row => ({
  who: 'Priya Nair',
  said: null,
  test: false,
  origin: 'product',
  at: '2026-11-14T15:05:00.000Z',
  email: 'priya@example.com',
  properties: {},
  ...over,
});
const source = {
  id: 's1',
  name: 'Lumen Notes app',
  hint: '3f9a',
  createdAt: '2026-11-14T14:00:00Z',
};
const events = [
  event({ id: 'e1', name: 'order_paid', who: 'Dana Kim', at: '2026-11-18T09:12:00.000Z' }),
  event({
    id: 'e2',
    name: 'email_off',
    who: 'Hana Okafor',
    said: { email: 'stopped' },
    at: '2026-11-14T18:30:00.000Z',
  }),
  event({ id: 'e3', name: 'signed_up', said: { email: 'agreed' } }),
  event({
    id: 'e4',
    name: 'signed_up',
    who: 'Hana Okafor',
    said: { email: 'unknown', text: 'not-agreed' },
  }),
];

beforeEach(() => {
  sdk.answers = {
    get_events: { source, events },
    get_site: { profile: { businessName: 'Lumen Notes' } },
  };
  sdk.results = { create_event_source: { source, key: 'rn_0123456789abcdef3f9a' } };
  sdk.loading = false;
  sdk.failed = [];
  sdk.pending = [];
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
});

describe('Bring in people: your product', () => {
  it("opens your product's events from where they are now, and Stripe on its own screen", async () => {
    const { default: Import } = await import('./app/people/import.tsx');
    show(<Import />);
    fireEvent.click(screen.getByText("Your product's events"));
    expect(nav.push).toHaveBeenLastCalledWith('/people/sources');
    fireEvent.click(screen.getByText('Stripe'));
    expect(nav.push).toHaveBeenLastCalledWith('/people/import/stripe');
  });
});

describe("Your product's events", () => {
  const open = () => import('./app/people/sources.tsx');

  it('asks for a key first, and names it for the business', async () => {
    sdk.answers = { ...sdk.answers, get_events: { source: null, events: [] } };
    const { default: Sources } = await open();
    show(<Sources />);
    expect(screen.getByText('Connect your product')).toBeTruthy();
    fireEvent.click(screen.getByText('Create a key'));
    expect(sdk.calls).toEqual([['create_event_source', { body: { name: 'Lumen Notes app' } }]]);
  });

  it('shows the key whole once it is made, and only its end after', async () => {
    const { default: Sources } = await open();
    sdk.answers = { ...sdk.answers, get_events: { source: null, events: [] } };
    const first = show(<Sources />);
    fireEvent.click(screen.getByText('Create a key'));
    // The route answered with the key; the screen holds it while it is open.
    sdk.answers = { ...sdk.answers, get_events: { source, events: [] } };
    first.rerender(
      <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale: 'en' })}>
        <SizeProvider size="phone">
          <Sources />
        </SizeProvider>
      </I18nProvider>,
    );
    expect(screen.getByText('rn_0123456789abcdef3f9a')).toBeTruthy();
    expect(screen.getByText('Nothing yet. Send a test and it will show up here.')).toBeTruthy();
    first.unmount();
    // Opened again, nothing keeps the key: only its end and the day it was made (START-18).
    show(<Sources />);
    expect(screen.getByText('Ends 3f9a · made Nov 14')).toBeTruthy();
    expect(screen.queryByText('rn_0123456789abcdef3f9a')).toBeNull();
  });

  it('makes a new key only once she says so, stopping the old one first', async () => {
    sdk.results = { ...sdk.results, revoke_event_source: { revoked: true } };
    const { default: Sources } = await open();
    show(<Sources />);
    fireEvent.click(screen.getByText('Make a new key'));
    expect(screen.getByText('Make a new key?')).toBeTruthy();
    const keep = screen.getAllByText('Keep this key');
    fireEvent.click(keep[keep.length - 1] as HTMLElement);
    expect(sdk.calls).toEqual([]);
    fireEvent.click(screen.getAllByText('Make a new key')[0] as HTMLElement);
    const sure = screen.getAllByText('Make a new key');
    fireEvent.click(sure[sure.length - 1] as HTMLElement);
    expect(sdk.calls.map(([name]) => name)).toEqual(['revoke_event_source', 'create_event_source']);
    expect(screen.getByText('rn_0123456789abcdef3f9a')).toBeTruthy();
    expect(screen.getByText('Copy it now: we show it only once.')).toBeTruthy();
  });

  it('does not make a second key while one is on its way', async () => {
    sdk.pending = ['revoke_event_source'];
    const { default: Sources } = await open();
    show(<Sources />);
    fireEvent.click(screen.getByText('Make a new key'));
    const sure = screen.getAllByText('Make a new key');
    fireEvent.click(sure[sure.length - 1] as HTMLElement);
    expect(sdk.calls).toEqual([]);
  });

  it('says where her product sends its events, and copies it', async () => {
    const { default: Sources } = await open();
    show(<Sources />);
    expect(screen.getByText('Where to send them')).toBeTruthy();
    expect(screen.getByText('https://api.reach.example/v1/ext/contacts/events')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy the address' }));
    expect(copied).toHaveBeenCalledWith('https://api.reach.example/v1/ext/contacts/events');
  });

  it('lists the last events by who they were about and what they said, and a stop shows as one', async () => {
    const { default: Sources } = await open();
    show(<Sources />);
    expect(screen.getByText('Lumen Notes app')).toBeTruthy();
    // What happened, in words; then who, and what it said about email (START-18). Each event's name is
    // also where it says what it starts (C-135).
    expect(screen.getAllByText('order paid').length).toBeGreaterThan(0);
    expect(screen.getByText('Dana Kim')).toBeTruthy();
    expect(screen.getAllByText('email off').length).toBeGreaterThan(0);
    expect(screen.getByText('Hana Okafor · asked us to stop')).toBeTruthy();
    expect(screen.getByText('Priya Nair · agreed')).toBeTruthy();
    // Said out loud that it knows nothing about email; texts aren't said in release 1.
    expect(screen.getByText("Hana Okafor · hasn't answered")).toBeTruthy();
    expect(screen.queryByText(/Texts/)).toBeNull();
    expect(screen.getByText(when('2026-11-14T18:30:00.000Z'))).toBeTruthy();
  });

  it('says what each event starts and which email waits, and opens the flow or the template (C-135)', async () => {
    sdk.answers = {
      ...sdk.answers,
      list_flows: {
        items: [
          {
            id: 'f1',
            name: 'Receipt',
            trigger: { kind: 'event', event: 'order_paid' },
            state: 'on',
          },
          { id: 'f2', name: 'By hand', trigger: { kind: 'manual' }, state: 'on' },
        ],
      },
      list_waiting: {
        items: [
          {
            run: 'r1',
            flow: { id: 'f1', name: 'Receipt' },
            event: 'e1',
            person: 'p1',
            template: { id: 'tpl', name: 'Receipt email' },
            name: 'order total',
            at: '2026-11-18T09:12:05.000Z',
          },
        ],
      },
    };
    const { default: Sources } = await open();
    show(<Sources />);
    fireEvent.click(screen.getByText('Receipt'));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/f1');
    fireEvent.click(screen.getByText(/Receipt email/));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/templates/tpl');
  });

  it('shows the call that sends one email, from the reset no flow sends, filled from her events (C-137)', async () => {
    const tpl = (id: string, name: string, purpose: string, usedBy: { id: string }[] = []) => ({
      id,
      name,
      purpose,
      channel: 'email',
      usedBy,
    });
    sdk.answers = {
      ...sdk.answers,
      list_templates: {
        templates: [
          tpl('t1', 'Monthly notes', 'newsletter'),
          tpl('t2', 'Receipt', 'transactional', [{ id: 'f1' }]),
          tpl('t3', 'Password reset', 'transactional'),
        ],
      },
      get_template: {
        template: { id: 't3', current: 1 },
        versions: [
          {
            n: 1,
            subject: 'Reset your password',
            body: 'Hi {first name}, {reset link}',
            fallbacks: {},
          },
        ],
      },
    };
    const { default: Sources } = await open();
    show(<Sources />);
    expect(screen.getByText('Send an email from your product')).toBeTruthy();
    for (const button of screen.queryAllByText('Show the code')) fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Copy the call' }));
    const call = String(copied.mock.calls.at(-1)?.[0]);
    expect(call).toContain('Password reset');
    expect(call).toContain('reset_link');
  });

  it('shows a test as a test, about nobody, and sends one', async () => {
    sdk.answers = {
      ...sdk.answers,
      get_events: {
        source,
        events: [
          event({ id: 't1', name: 'test_event', who: null, said: { email: 'agreed' }, test: true }),
          event({ id: 'e5', name: 'signed_up', who: null, said: { email: 'agreed' } }),
        ],
      },
    };
    const { default: Sources } = await open();
    show(<Sources />);
    expect(screen.getByText('A test · agreed')).toBeTruthy();
    expect(screen.getByText('test event')).toBeTruthy();
    // Someone with no name and no address is not left blank.
    expect(screen.getByText('No name yet · agreed')).toBeTruthy();
    fireEvent.click(screen.getByText('Send a test event'));
    expect(sdk.calls).toEqual([['send_test_event', { body: {} }]]);
  });

  it('does not ask twice while a key or a test is on its way', async () => {
    sdk.pending = ['send_test_event'];
    const { default: Sources } = await open();
    const first = show(<Sources />);
    fireEvent.click(screen.getByText('Send a test event'));
    expect(sdk.calls).toEqual([]);
    first.unmount();
    sdk.pending = ['create_event_source'];
    sdk.answers = { ...sdk.answers, get_events: { source: null, events: [] } };
    show(<Sources />);
    fireEvent.click(screen.getByText('Create a key'));
    expect(sdk.calls).toEqual([]);
  });

  it('goes back to where from, closes to People, and on to the people once events came', async () => {
    const { default: Sources } = await open();
    show(<Sources />);
    fireEvent.click(screen.getByText('See your people'));
    expect(nav.replace).toHaveBeenLastCalledWith('/people');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/people');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/people/import');
  });

  it('says it is loading, and when it went wrong offers to try again', async () => {
    sdk.loading = true;
    const { default: Sources } = await open();
    const first = show(<Sources />);
    expect(screen.getByRole('progressbar', { name: en['app.load.title'] })).toBeTruthy();
    first.unmount();
    sdk.loading = false;
    sdk.failed = ['send_test_event'];
    show(<Sources />);
    fireEvent.click(screen.getByText(en['app.load.retry']));
    // Each write starts over: the key, a new key, the test.
    expect(sdk.reset).toHaveBeenCalledTimes(3);
    expect(sdk.refetch).toHaveBeenCalledTimes(1);
  });

  it('names the business from its own name when the site says none, and speaks Spanish', async () => {
    sdk.answers = { get_events: { source: null, events: [] }, get_site: { profile: null } };
    const { default: Sources } = await open();
    const first = show(<Sources />, 'es');
    fireEvent.click(screen.getByText('Crear una clave'));
    expect(sdk.calls).toEqual([['create_event_source', { body: { name: 'App de Maya Torres' } }]]);
    first.unmount();
    sdk.answers = { get_events: { source, events }, get_site: { profile: null } };
    show(<Sources />, 'es');
    expect(screen.getByText('Los últimos eventos')).toBeTruthy();
    expect(screen.getByText('Hana Okafor · pidió que paremos')).toBeTruthy();
    expect(screen.getByText(when('2026-11-14T18:30:00.000Z', 'es'))).toBeTruthy();
  });
});

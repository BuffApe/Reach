// Bringing people in from a spreadsheet (C-008): the approved views, wired to what `contacts` answers.
// The shell, the API client, the file chooser and the router are doubles; what the screens ask, where
// they go and what they say is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { whenShort } from './screens/inbox-words.ts';
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  id: 'i1',
  /** What Stripe's page sent her back with (C-110): its code and state, or `error` when she said no. */
  params: {} as Record<string, string>,
  /** Stripe's own page, opened in place of a real one. */
  open: vi.fn(),
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  /** What each read asked, and the options it was given, by route name. */
  asked: {} as Record<string, unknown>,
  options: {} as Record<string, { enabled?: boolean; refetchInterval?: (q: unknown) => unknown }>,
  /** Each write a screen made, and what a successful one answers. */
  calls: [] as [string, unknown][],
  results: {} as Record<string, unknown>,
  reset: vi.fn(),
  picked: null as { name: string; text: string } | null,
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => ({ id: nav.id, ...nav.params }),
}));
vi.mock('./screens/open-page.ts', () => ({ openPage: nav.open }));
vi.mock('./screens/import-pick.ts', () => ({ pickFile: async () => sdk.picked }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  // Her own workspace, as its Owner: a Watcher brings nobody in (C-125).
  useMe: () => ({ user: { name: 'Maya Torres' }, accounts: [{ id: 'a1', role: 'owner' }] }),
  useAccountId: () => 'a1',
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean },
  ) => {
    sdk.asked[route.name] = input;
    sdk.options[route.name] = options ?? {};
    const off = options?.enabled === false;
    return {
      data: off ? undefined : sdk.answers[route.name],
      isPending: !off && sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (
      input: unknown,
      options?: { onSuccess?: (answer: unknown) => void; onError?: (error: Error) => void },
    ) => {
      sdk.calls.push([route.name, input]);
      // A write that fails answers with its error, as the real one does, and never with its result.
      if (sdk.failed.includes(route.name)) options?.onError?.(new Error('failed'));
      else options?.onSuccess?.(sdk.results[route.name]);
    },
    isPending: false,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({
    catalogs: [{ en, es }],
    locale: locale === 'en-XA' ? 'en' : locale,
  });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

type Field = 'email' | 'name' | 'phone' | 'signedUp' | 'consent' | 'none';
const column = (header: string, sample: string, field: Field) => ({ header, sample, field });
const columns = [
  column('E-mail', 'priya.nair@example.com', 'email'),
  column('Full name', 'Priya Nair', 'name'),
  column('Mobile no.', '+1 415 555 0114', 'phone'),
  column('Joined', '2026-10-03', 'none'),
  column('Newsletter', 'yes', 'consent'),
];
const made = (over: object = {}) => ({
  import: {
    id: 'i1',
    source: 'spreadsheet',
    file: 'beta-users.csv',
    status: 'matching',
    columns,
    emailFound: true,
    tag: 'beta user',
    review: {
      rows: 1204,
      people: 1200,
      merged: 2,
      unusable: [
        { row: 17, reason: 'noEmail' },
        { row: 203, reason: 'notAnEmail' },
      ],
      said: 900,
      blank: 300,
    },
    answer: null,
    where: '',
    result: null,
    ...over,
  },
});

beforeEach(() => {
  nav.params = {};
  sdk.answers = { get_import: made() };
  sdk.results = { create_import: made() };
  sdk.picked = { name: 'beta-users.csv', text: 'Email\na@example.com' };
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  sdk.options = {};
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
});

describe('Bring in people', () => {
  const open = () => import('./app/people/import.tsx');

  it('asks where they are now, sends Stripe and events each to their own screen', async () => {
    const { default: Import } = await open();
    show(<Import />);
    expect(screen.getByText('Where are your people now?')).toBeTruthy();
    fireEvent.click(screen.getByText('Stripe'));
    expect(nav.push).toHaveBeenLastCalledWith('/people/import/stripe');
    fireEvent.click(screen.getByText("Your product's events"));
    expect(nav.push).toHaveBeenLastCalledWith('/people/sources');
    expect(nav.push).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav.replace).toHaveBeenCalledWith('/people');
  });

  it('reads the chosen file, shows how its columns match, and lets her fix one', async () => {
    const { default: Import } = await open();
    show(<Import />);
    fireEvent.click(screen.getByText('A spreadsheet'));
    expect(screen.getByText('Choose your file')).toBeTruthy();
    // Nothing is read until there is a file.
    expect(sdk.options.get_import).toEqual({ enabled: false });
    await act(async () => {
      fireEvent.click(screen.getByText('Choose a file'));
    });
    expect(sdk.calls).toEqual([
      ['create_import', { body: { file: 'beta-users.csv', text: 'Email\na@example.com' } }],
    ]);
    expect(sdk.asked.get_import).toEqual({ params: { id: 'i1' } });
    expect(await screen.findByText('Does this look right?')).toBeTruthy();
    // The file and its rows, as one quiet line (START-12).
    expect(screen.getByText('beta-users.csv · 1,204 rows')).toBeTruthy();
    expect(screen.getByText('Joined')).toBeTruthy();
    expect(screen.getAllByText('Not used')).toHaveLength(1);
    expect(screen.getByText('Agreed to email')).toBeTruthy();

    // Joined is a signup day: she fixes it, and the sheet closes.
    fireEvent.click(screen.getByText('Joined'));
    fireEvent.click(await screen.findByText('Signed up on'));
    expect(sdk.calls.at(-1)).toEqual([
      'match_column',
      { params: { id: 'i1' }, body: { header: 'Joined', field: 'signedUp' } },
    ]);

    fireEvent.click(screen.getByText('Check who comes in'));
    expect(nav.push).toHaveBeenCalledWith('/people/import/i1');
  });

  it('keeps the file chooser closed when she cancels, and goes back to where from', async () => {
    sdk.picked = null;
    const { default: Import } = await open();
    show(<Import />);
    fireEvent.click(screen.getByText('A spreadsheet'));
    await act(async () => {
      fireEvent.click(screen.getByText('Choose a file'));
    });
    expect(sdk.calls).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Where are your people now?')).toBeTruthy();
  });

  it('cannot go on when no column holds the emails, and says so', async () => {
    sdk.results = { create_import: made() };
    sdk.answers = {
      get_import: made({
        emailFound: false,
        columns: [column('Contact', 'Priya Nair <priya.nair@example.com>', 'none')],
      }),
    };
    const { default: Import } = await open();
    show(<Import />);
    fireEvent.click(screen.getByText('A spreadsheet'));
    await act(async () => {
      fireEvent.click(screen.getByText('Choose a file'));
    });
    expect(await screen.findByText("We couldn't find the emails")).toBeTruthy();
    expect(screen.getByText('Check who comes in').closest('button')?.disabled).toBe(true);
  });

  it('says it is loading, and offers a retry when the file could not be read', async () => {
    const { default: Import } = await open();
    show(<Import />);
    fireEvent.click(screen.getByText('A spreadsheet'));
    await act(async () => {
      fireEvent.click(screen.getByText('Choose a file'));
    });
    sdk.loading = true;
    show(<Import />);
    sdk.loading = false;
    sdk.failed = ['create_import'];
    const view = show(<Import />);
    fireEvent.click(screen.getAllByText('A spreadsheet').at(-1) as HTMLElement);
    fireEvent.click(await screen.findByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it('writes it in Spanish', async () => {
    const { default: Import } = await open();
    show(<Import />, 'es');
    expect(screen.getByText('¿Dónde está tu gente ahora?')).toBeTruthy();
    fireEvent.click(screen.getByText('Una hoja de cálculo'));
    expect(screen.getByText('Elige tu archivo')).toBeTruthy();
  });
});

describe('Before we bring them in', () => {
  const open = () => import('./app/people/import/[id].tsx');

  it('says what will happen, and asks about those who did not answer without assuming a yes', async () => {
    const { default: Review } = await open();
    show(<Review />);
    expect(sdk.asked.get_import).toEqual({ params: { id: 'i1' } });
    expect(screen.getByText('1,200 people are ready to come in')).toBeTruthy();
    expect(screen.getByText('900 said yes to email in your file.')).toBeTruthy();
    expect(
      screen.getByText('300 people left it blank. Did they agree to hear from you by email?'),
    ).toBeTruthy();
    expect(screen.getByText("Not yet: they haven't answered")).toBeTruthy();
    expect(screen.getByText('1,204')).toBeTruthy();
    expect(screen.getByText('beta user')).toBeTruthy();
    expect(screen.getByText('Row 17')).toBeTruthy();
    expect(screen.getByText('Row 203')).toBeTruthy();
    expect(screen.getByText("That isn't an email address")).toBeTruthy();
  });

  it('starts the import with her answer and where they signed up', async () => {
    const { default: Review } = await open();
    show(<Review />);
    fireEvent.click(screen.getByText('Bring in 1,200 people'));
    // Nothing says yes for anyone unless she chooses it.
    expect(sdk.calls).toEqual([
      ['start_import', { params: { id: 'i1' }, body: { answer: 'unsure', where: '' } }],
    ]);
    fireEvent.click(screen.getByText('Yes: I have their yes'));
    fireEvent.change(screen.getByLabelText('Where did they sign up?'), {
      target: { value: 'Our beta page' },
    });
    fireEvent.click(screen.getByText('Bring in 1,200 people'));
    expect(sdk.calls.at(-1)).toEqual([
      'start_import',
      { params: { id: 'i1' }, body: { answer: 'yes', where: 'Our beta page' } },
    ]);
  });

  it('asks again while the worker brings them in, and stops once they are in', async () => {
    sdk.answers = { get_import: made({ status: 'running' }) };
    const { default: Review } = await open();
    const running = show(<Review />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    const poll = sdk.options.get_import?.refetchInterval as (q: unknown) => unknown;
    const state = (status: string | null) => ({
      state: { data: status ? made({ status }) : undefined },
    });
    expect(poll(state('running'))).toBe(1500);
    expect(poll(state('done'))).toBe(false);
    expect(poll(state(null))).toBe(false);
    running.unmount();
  });

  it('shows who agreed and who has not once they are in, and goes to the list or to more', async () => {
    sdk.answers = {
      get_import: made({
        status: 'done',
        answer: 'unsure',
        result: { agreed: 900, waiting: 300 },
      }),
    };
    const { default: Review } = await open();
    show(<Review />);
    expect(screen.getByText('1,200 people are in')).toBeTruthy();
    expect(screen.getByText('900')).toBeTruthy();
    expect(screen.getByText('300')).toBeTruthy();
    fireEvent.click(screen.getByText('See your people'));
    expect(nav.replace).toHaveBeenLastCalledWith('/people');
    const more = screen.getByRole('button', { name: /more/i });
    fireEvent.click(more);
    expect(nav.replace).toHaveBeenLastCalledWith('/people/import');
  });

  it('asks nothing when nobody left it blank, and says it differently with no consent column', async () => {
    sdk.answers = {
      get_import: made({
        review: { rows: 10, people: 10, merged: 0, unusable: [], said: 10, blank: 0 },
      }),
    };
    const { default: Review } = await open();
    const all = show(<Review />);
    expect(screen.queryByText("Not yet: they haven't answered")).toBeNull();
    all.unmount();
    sdk.answers = {
      get_import: made({
        review: { rows: 10, people: 10, merged: 0, unusable: [], said: 0, blank: 10 },
      }),
    };
    show(<Review />);
    expect(screen.getByText('Did these people agree to hear from you by email?')).toBeTruthy();
  });

  it('goes back to the columns, closes to the list, says it is loading and retries a failure', async () => {
    const { default: Review } = await open();
    const view = show(<Review />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/people/import');
    // A review she has started on asks before it lets go of her answers.
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(await screen.findByText('Leave'));
    expect(nav.replace).toHaveBeenLastCalledWith('/people');
    view.unmount();
    sdk.loading = true;
    const loading = show(<Review />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['start_import'];
    show(<Review />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledOnce();
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('writes it in Spanish', async () => {
    const { default: Review } = await open();
    show(<Review />, 'es');
    expect(screen.getByText('1200 personas están listas para entrar')).toBeTruthy();
    expect(screen.getByText('900 dijeron que sí a los correos en tu archivo.')).toBeTruthy();
  });

  it('names her Stripe customers, asks only about the new ones and starts with Stripe as the note', async () => {
    sdk.answers = { get_import: stripeMade() };
    const { default: Review } = await open();
    show(<Review />);
    expect(screen.getByText('2 people are ready to come in')).toBeTruthy();
    expect(screen.getByText('Customers in Stripe')).toBeTruthy();
    expect(screen.getByText('27')).toBeTruthy();
    expect(screen.getByText('Already in your people')).toBeTruthy();
    expect(screen.getByText('23')).toBeTruthy();
    expect(screen.getByText('paying')).toBeTruthy();
    // The two without an email are named as Stripe names them, not by a row.
    expect(screen.getByText('Kai Ventures LLC')).toBeTruthy();
    expect(screen.getByText('R. Osei')).toBeTruthy();
    expect(screen.getAllByText('No email address')).toHaveLength(2);
    // Stripe says nothing about email: no "said yes" line, and nothing assumed.
    expect(screen.queryByText(/said yes to email/)).toBeNull();
    expect(screen.getByText('Did these people agree to hear from you by email?')).toBeTruthy();
    expect((screen.getByLabelText('Where did they sign up?') as HTMLInputElement).value).toBe(
      'Stripe',
    );
    fireEvent.click(screen.getByText('Bring in 2 people'));
    expect(sdk.calls).toEqual([
      ['start_import', { params: { id: 'i1' }, body: { answer: 'unsure', where: 'Stripe' } }],
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/people/import/stripe');
  });

  it('shows who came in from Stripe as not yet, and goes to the list', async () => {
    sdk.answers = {
      get_import: stripeMade({ status: 'done', result: { agreed: 0, waiting: 2 } }),
    };
    const { default: Review } = await open();
    show(<Review />);
    expect(screen.getByText('2 people are in')).toBeTruthy();
    expect(screen.getByText("Haven't answered")).toBeTruthy();
    fireEvent.click(screen.getByText('See your people'));
    expect(nav.replace).toHaveBeenLastCalledWith('/people');
  });
});

/** Her Stripe customers, as the review counts them: most already in her list, two with no email. */
const stripeMade = (over: object = {}) =>
  made({
    source: 'stripe',
    file: 'Stripe',
    tag: 'paying',
    columns: [],
    review: {
      rows: 27,
      people: 2,
      merged: 23,
      unusable: [
        { row: 8, reason: 'noEmail', name: 'Kai Ventures LLC' },
        { row: 9, reason: 'noEmail', name: 'R. Osei' },
      ],
      said: 0,
      blank: 2,
    },
    ...over,
  });

/** Her Stripe account as Reach keeps it (C-110): its name, when it was connected and last read. */
const LAST_READ = '2026-11-15T15:40:00.000Z';
const account = (readAt: string | null = LAST_READ) => ({
  available: true,
  connection: { account: 'Lumen Notes', connectedAt: '2026-11-15T15:30:00.000Z', readAt },
});
/** Short, on the inbox's rule (START-23): this year's the day and the hour, no year. */
const when = (iso: string, locale = 'en') => whenShort(locale, iso, Date.now());

describe('Bring in your Stripe customers', () => {
  const open = () => import('./app/people/import/stripe.tsx');
  const results = () => ({
    begin_stripe: { status: 'started', url: 'https://stripe.test/authorize' },
    return_stripe: { status: 'connected', connection: account().connection },
    connect_stripe: stripeMade(),
    stop_stripe: { status: 'disconnected', account: 'Lumen Notes', kept: 6 },
  });
  beforeEach(() => {
    sdk.answers = { get_stripe: { available: true, connection: null } };
    sdk.results = results();
  });

  it('says what it reads, then opens Stripe’s own page once, and reads nothing yet', async () => {
    const { default: Stripe } = await open();
    show(<Stripe />);
    expect(screen.getByText('Bring in your Stripe customers')).toBeTruthy();
    expect(screen.getByText('What Reach reads')).toBeTruthy();
    expect(screen.queryByText('Customers found')).toBeNull();
    fireEvent.click(screen.getByText('Connect Stripe'));
    expect(sdk.calls).toEqual([['begin_stripe', { body: {} }]]);
    expect(nav.open).toHaveBeenCalledOnce();
    expect(nav.open).toHaveBeenCalledWith('https://stripe.test/authorize');
    expect(screen.getByText("Opening Stripe's own page")).toBeTruthy();
    // Nothing to tap twice while it opens.
    fireEvent.click(screen.getByRole('button', { name: /Connect Stripe/ }));
    expect(sdk.calls).toHaveLength(1);
  });

  it('comes back from Stripe, hands Reach what it sent, finds the customers and goes on to the review', async () => {
    nav.params = { code: 'code-fake', state: 'state-fake' };
    sdk.answers = { get_stripe: account(null) };
    const { default: Stripe } = await open();
    show(<Stripe />);
    expect(sdk.calls).toEqual([
      ['return_stripe', { body: { code: 'code-fake', state: 'state-fake' } }],
      ['connect_stripe', { body: {} }],
    ]);
    expect(await screen.findByText('Connected to Lumen Notes')).toBeTruthy();
    expect(screen.getByText('Customers found')).toBeTruthy();
    expect(screen.getByText('27')).toBeTruthy();
    fireEvent.click(screen.getByText('Check who comes in'));
    expect(nav.push).toHaveBeenLastCalledWith('/people/import/i1');
    // It handed over what Stripe sent once, however often it drew the page.
    expect(sdk.calls).toHaveLength(2);
  });

  it('says what happened when she said no on Stripe, and reads nothing', async () => {
    nav.params = { error: 'access_denied' };
    sdk.results = { ...results(), return_stripe: { status: 'declined', connection: null } };
    const { default: Stripe } = await open();
    show(<Stripe />);
    expect(await screen.findByText("You didn't connect Stripe")).toBeTruthy();
    expect(sdk.calls).toEqual([['return_stripe', { body: { error: 'access_denied' } }]]);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.calls.at(-1)).toEqual(['begin_stripe', { body: {} }]);
    expect(nav.open).toHaveBeenCalledOnce();
  });

  it('says Stripe did not answer when the way back or the reading fails, and tries again', async () => {
    nav.params = { code: 'code-fake', state: 'state-fake' };
    sdk.results = { ...results(), return_stripe: { status: 'failed', connection: null } };
    const { default: Stripe } = await open();
    const first = show(<Stripe />);
    expect(await screen.findByText("Stripe didn't answer")).toBeTruthy();
    first.unmount();
    sdk.calls = [];
    sdk.failed = ['return_stripe'];
    const second = show(<Stripe />);
    expect(await screen.findByText("Stripe didn't answer")).toBeTruthy();
    second.unmount();
    // Connected, but the customers could not be read: nothing is found, and she can try again.
    sdk.calls = [];
    sdk.failed = ['connect_stripe'];
    sdk.results = results();
    show(<Stripe />);
    expect(await screen.findByText("Stripe didn't answer")).toBeTruthy();
    expect(screen.queryByText('Customers found')).toBeNull();
  });

  it('says Stripe cannot be connected from here, and when she is already connected', async () => {
    sdk.results = { ...results(), begin_stripe: { status: 'unavailable' } };
    const { default: Stripe } = await open();
    const first = show(<Stripe />);
    fireEvent.click(screen.getByText('Connect Stripe'));
    expect(await screen.findByText("Stripe didn't answer")).toBeTruthy();
    expect(nav.open).not.toHaveBeenCalled();
    first.unmount();
    sdk.failed = ['begin_stripe'];
    const second = show(<Stripe />);
    fireEvent.click(screen.getByText('Connect Stripe'));
    expect(await screen.findByText("Stripe didn't answer")).toBeTruthy();
    second.unmount();
    // Already connected (another tab did it): nothing opens, and the page stays as it was.
    sdk.failed = [];
    sdk.results = { ...results(), begin_stripe: { status: 'connected' } };
    show(<Stripe />);
    fireEvent.click(screen.getByText('Connect Stripe'));
    expect(screen.queryByText("Opening Stripe's own page")).toBeNull();
    expect(screen.queryByText("Stripe didn't answer")).toBeNull();
    expect(nav.open).not.toHaveBeenCalled();
  });

  it('once connected, says when it last read, reads again into the review, and opens no page', async () => {
    sdk.answers = { get_stripe: account() };
    const { default: Stripe } = await open();
    show(<Stripe />);
    expect(screen.getByText('Your Stripe customers')).toBeTruthy();
    expect(screen.getByText('Lumen Notes')).toBeTruthy();
    expect(screen.getByText(`Last read ${when(LAST_READ)}`)).toBeTruthy();
    expect(sdk.calls).toEqual([]);
    fireEvent.click(screen.getByText('Read again'));
    expect(sdk.calls).toEqual([['connect_stripe', { body: {} }]]);
    expect(nav.push).toHaveBeenLastCalledWith('/people/import/i1');
    expect(nav.open).not.toHaveBeenCalled();
  });

  it('offers a retry when reading again fails, and reads nothing else', async () => {
    sdk.answers = { get_stripe: account() };
    sdk.failed = ['connect_stripe'];
    const { default: Stripe } = await open();
    show(<Stripe />);
    fireEvent.click(screen.getByText('Read again'));
    fireEvent.click(await screen.findByText('Try again'));
    expect(sdk.reset).toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('disconnects, says what stopped and that her people stay, and tells her when it could not', async () => {
    sdk.answers = { get_stripe: account() };
    const { default: Stripe } = await open();
    const first = show(<Stripe />);
    fireEvent.click(screen.getByText('Disconnect'));
    expect(sdk.calls).toEqual([['stop_stripe', {}]]);
    expect(await screen.findByText('Stripe is disconnected')).toBeTruthy();
    expect(screen.getByText('The 6 people who came in from it stay in your people.')).toBeTruthy();
    first.unmount();
    // Stripe does not answer: nothing changed, so it is not called disconnected.
    sdk.results = {
      ...results(),
      stop_stripe: { status: 'failed', account: 'Lumen Notes', kept: 6 },
    };
    show(<Stripe />);
    fireEvent.click(screen.getAllByText('Disconnect')[0] as HTMLElement);
    fireEvent.click(await screen.findByText('Try again'));
    expect(sdk.reset).toHaveBeenCalled();
    expect(screen.queryByText('Stripe is disconnected')).toBeNull();
  });

  it('says it is loading, and retries when the account could not be read', async () => {
    sdk.loading = true;
    const { default: Stripe } = await open();
    const loading = show(<Stripe />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['get_stripe'];
    show(<Stripe />);
    fireEvent.click(await screen.findByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('goes back to where her people are, and closes to the list', async () => {
    const { default: Stripe } = await open();
    show(<Stripe />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/people/import');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/people');
  });

  it('names her account on the chooser once it is connected', async () => {
    sdk.answers = { get_stripe: account() };
    const { default: Import } = await import('./app/people/import.tsx');
    show(<Import />);
    expect(screen.getByText('Connected to Lumen Notes')).toBeTruthy();
  });

  it('says what payments start and the last one read, and reconnects one Stripe won’t list (C-136)', async () => {
    const at = new Date(Date.now() - 3 * 60_000).toISOString();
    const last = { plan: 'Pro', amount: 2400, currency: 'USD', who: 'Iris Novak', at };
    sdk.answers = {
      get_stripe: { ...account(), payments: { state: 'reading', last, readAt: at } },
      list_flows: {
        items: [
          {
            id: 'f1',
            name: 'Thank you',
            state: 'on',
            trigger: { kind: 'event', event: 'order_paid', from: 'stripe' },
          },
        ],
      },
    };
    const { default: Stripe } = await open();
    const reading = show(<Stripe />);
    expect(sdk.options.list_flows?.enabled).toBe(true);
    expect(screen.getByText('Payments start your flows')).toBeTruthy();
    expect(screen.getByText('Pro · $24.00 from Iris Novak')).toBeTruthy();
    expect(screen.getByText('Starts “Thank you”')).toBeTruthy();
    expect(screen.getAllByText('Starts nothing yet')).toHaveLength(2);
    reading.unmount();
    sdk.answers = {
      get_stripe: { ...account(), payments: { state: 'unreadable', last: null, readAt: null } },
    };
    show(<Stripe />);
    expect(screen.getByText('Reach can’t read payments from this connection')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reconnect Stripe' }));
    expect(sdk.calls).toEqual([
      ['stop_stripe', {}],
      ['begin_stripe', { body: {} }],
    ]);
    expect(nav.open).toHaveBeenCalledWith('https://stripe.test/authorize');
  });

  it('writes it in Spanish', async () => {
    sdk.answers = { get_stripe: account() };
    const { default: Stripe } = await open();
    const connected = show(<Stripe />, 'es');
    expect(screen.getByText('Leer de nuevo')).toBeTruthy();
    expect(screen.getByText(`Última lectura: ${when(LAST_READ, 'es')}`)).toBeTruthy();
    connected.unmount();
    sdk.answers = { get_stripe: { available: true, connection: null } };
    show(<Stripe />, 'es');
    expect(screen.getByText('Trae a tus clientes de Stripe')).toBeTruthy();
    expect(screen.getByText('Conectar Stripe')).toBeTruthy();
  });
});

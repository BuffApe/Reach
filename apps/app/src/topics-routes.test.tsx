// Topics (C-059): the approved views, wired to what `contacts` answers. The shell, the API client and
// the router are doubles; what the screens ask, where they go and what they say is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { dayTime } from './screens/formats.ts';
import { SizeProvider } from './screens/size.tsx';

/** A day as the screens say it: the year only when it isn't this one (PEOPLE-23). */
const day = (at: string, locale = 'en') => dayTime(locale, at, Date.now());

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  canGoBack: vi.fn(() => true),
  search: {} as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  /** What each write answers, by route name. */
  results: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  asked: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
  reset: vi.fn(),
  /** Her role in the workspace open (C-125). */
  role: 'owner' as string,
}));

vi.mock('expo-router', () => ({
  router: nav,
  Redirect: ({ href }: { href: string }) => <span>{`to ${href}`}</span>,
  Slot: () => <span>the person's screen</span>,
  usePathname: () => '/people',
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({
  // The one client: People's list asks it for a page of people, and there are none to show here.
  useShell: () => ({ api: { call: async () => ({ items: [], nextCursor: null, total: 0 }) } }),
  // Her own workspace, as its Owner; a test may make her a Watcher (C-125).
  useMe: () => ({ user: { name: 'Maya Torres' }, accounts: [{ id: 'a1', role: sdk.role }] }),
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
    return {
      data: options?.enabled === false ? undefined : sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.(sdk.results[route.name]);
    },
    isPending: false,
    isError: sdk.failed.includes(route.name),
    // A write that failed was refused, as the server says for a role that can't (403, C-125).
    error: sdk.failed.includes(route.name) ? Object.assign(new Error('no'), { status: 403 }) : null,
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en', size: 'phone' | 'tablet' = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

type From = 'import' | 'events' | 'answers' | 'none';
const topic = (key: string, over: object = {}) => ({
  key,
  name: null as string | null,
  about: null as string | null,
  starter: ['newsletter', 'updates', 'offers'].includes(key),
  agreed: 0,
  askable: 0,
  from: 'none' as From,
  at: null as string | null,
  ...over,
});
const IMPORTED = '2026-11-15T15:10:00.000Z';
const topics = {
  total: 300,
  topics: [
    topic('newsletter', { agreed: 287, from: 'import', at: IMPORTED }),
    topic('updates', { agreed: 287, from: 'events', at: IMPORTED }),
    topic('offers', { askable: 287 }),
    topic('t-beta', {
      name: 'Beta invites',
      about: 'First look.',
      agreed: 3,
      askable: 284,
      from: 'answers',
      at: IMPORTED,
    }),
  ],
};
const person = (id: string, name: string, source: string) => ({
  id,
  name,
  source,
  evidence: 'beta-users.csv',
  at: IMPORTED,
});
const hello = { id: 'l1', kind: 'email', address: 'hello@lumennotes.example', purpose: 'sales' };
const lumen = { id: 'd1', name: 'lumennotes.example', status: 'ready' };
const detail = (key: string, over: object = {}, ask: object = {}) => ({
  topic: topics.topics.find((x) => x.key === key),
  total: 300,
  people: [person('p1', 'Priya Nair', 'import'), person('p2', 'Hana Okafor', 'import')],
  ask: {
    people: 0,
    skipped: 2,
    named: [
      { id: 'p5', name: 'Lena Haugen', state: 'stopped', at: '2026-11-14T15:00:00.000Z' },
      { id: 'p6', name: '', state: 'not-agreed', at: null },
    ],
    ...ask,
  },
  ...over,
});
/** Her own address is ready, and an email costs a tenth of a cent. */
const ready = (key: string, over: object = {}, ask: object = {}) => {
  sdk.answers = {
    get_topic: detail(key, over, ask),
    list_lines: { items: [hello], nextCursor: null },
    list_domains: { items: [lumen], nextCursor: null },
    quote: { costCents: 0.1, consent: 'email' },
  };
};

beforeEach(() => {
  sdk.answers = { get_topics: topics };
  sdk.results = {};
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  sdk.role = 'owner';
  nav.search = {};
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
});

describe('Topics', () => {
  const open = () => import('./app/people/topics/index.tsx');

  it('lists her topics with how many agreed to each, and says where counts come from once', async () => {
    const { default: Topics } = await open();
    show(<Topics />);
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.getByText('Product updates')).toBeTruthy();
    expect(screen.getByText('Offers')).toBeTruthy();
    // A topic she added is named by her words.
    expect(screen.getByText('Beta invites')).toBeTruthy();
    // One card of rows (PEOPLE-17): the name, and how many agreed under it.
    expect(screen.getAllByText('287 agreed')).toHaveLength(2);
    expect(screen.getByText('Nobody has answered yet')).toBeTruthy();
    expect(screen.getByText('3 agreed')).toBeTruthy();
    expect(screen.getAllByText(/counts for Newsletter and Product updates/)).toHaveLength(1);
    expect(sdk.asked.get_topics).toEqual({});
  });

  it('opens a topic, adds one, and goes back to People', async () => {
    const { default: Topics } = await open();
    show(<Topics />);
    fireEvent.click(screen.getByText('Beta invites'));
    expect(nav.push).toHaveBeenLastCalledWith('/people/topics/t-beta');
    fireEvent.click(screen.getByText('Add a topic'));
    expect(nav.push).toHaveBeenLastCalledWith('/people/topics/new');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/people');
  });

  it('says a topic was removed, and brings it back as it was when she undoes it', async () => {
    nav.search = { removed: 't-gone', name: 'Launch week' };
    const { default: Topics } = await open();
    show(<Topics />);
    expect(screen.getByText('"Launch week" was removed')).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(sdk.calls).toEqual([['restore_topic', { params: { key: 't-gone' }, body: {} }]]);
    // Once it is back, the address no longer says it was removed.
    expect(nav.replace).toHaveBeenCalledWith('/people/topics');
  });

  it('says nothing was removed when the address says nothing', async () => {
    const { default: Topics } = await open();
    show(<Topics />);
    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('says it is loading, and offers a retry when it failed', async () => {
    const { default: Topics } = await open();
    sdk.loading = true;
    const loading = show(<Topics />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['get_topics'];
    const failed = show(<Topics />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalledOnce();
    failed.unmount();
    // An Undo that didn't go through keeps the list, and says so in one toast (C-125).
    sdk.failed = ['restore_topic'];
    nav.search = { removed: 'topic-1', name: 'Beta invites' };
    show(<Topics />);
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.getByText('Your role can’t change that, so nothing changed.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(sdk.reset).toHaveBeenCalledOnce();
  });

  it('shows a Watcher the topics with no Add a topic, and sends Add a topic back to them (C-125)', async () => {
    sdk.role = 'watcher';
    const { default: Topics } = await open();
    const list = show(<Topics />);
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.queryByText('Add a topic')).toBeNull();
    list.unmount();
    const { default: TopicNew } = await import('./app/people/topics/new.tsx');
    show(<TopicNew />);
    expect(screen.getByText('to /people/topics')).toBeTruthy();
  });

  it('writes it in Spanish, the starters in her language', async () => {
    const { default: Topics } = await open();
    show(<Topics />, 'es');
    expect(screen.getByText('Temas')).toBeTruthy();
    expect(screen.getByText('Boletín')).toBeTruthy();
    expect(screen.getByText('Novedades del producto')).toBeTruthy();
    expect(screen.getAllByText('287 aceptaron')).toHaveLength(2);
  });

  it('is reached from People, one row of the list', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    sdk.answers = {
      get_summary: { total: 300, tags: [] },
      get_consent: { total: 300, channels: [], ask: { people: 0, skipped: [] } },
    };
    show(<Layout />);
    fireEvent.click(await screen.findByText('Topics'));
    expect(nav.push).toHaveBeenCalledWith('/people/topics');
  });
});

describe('Add a topic', () => {
  const open = () => import('./app/people/topics/new.tsx');
  const name = () => screen.getByLabelText('Topic name');

  it('adds the name she typed with the line her people read, and opens it', async () => {
    sdk.results = { add_topic: { topic: { key: 't-new' } } };
    const { default: New } = await open();
    show(<New />);
    fireEvent.change(name(), { target: { value: ' Workshops ' } });
    fireEvent.change(screen.getByLabelText('What people get'), {
      target: { value: ' Hands-on sessions. ' },
    });
    fireEvent.click(screen.getByText('Add topic'));
    expect(sdk.calls).toEqual([
      ['add_topic', { body: { name: 'Workshops', about: 'Hands-on sessions.' } }],
    ]);
    expect(nav.replace).toHaveBeenCalledWith('/people/topics/t-new');
  });

  it('says when she already has a topic by that name, and adds nothing', async () => {
    const { default: New } = await open();
    show(<New />);
    fireEvent.change(name(), { target: { value: 'beta INVITES' } });
    expect(screen.getByText('You already have a topic with that name.')).toBeTruthy();
    fireEvent.submit(name());
    fireEvent.click(screen.getByText('Add topic'));
    expect(sdk.calls).toEqual([]);
  });

  it('adds nothing without a name, and goes back to Topics when there is nothing to go back to', async () => {
    const { default: New } = await open();
    show(<New />);
    fireEvent.click(screen.getByText('Add topic'));
    expect(sdk.calls).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/people/topics');
  });

  it('offers a retry when adding failed', async () => {
    sdk.failed = ['add_topic'];
    const { default: New } = await open();
    show(<New />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledOnce();
  });
});

describe('One topic', () => {
  const open = () => import('./app/people/topics/[key].tsx');

  it('names who agreed, with where each yes came from, and says where the count comes from', async () => {
    nav.search = { key: 'newsletter' };
    ready('newsletter', {}, { people: 0 });
    const { default: Topic } = await open();
    show(<Topic />);
    expect(sdk.asked.get_topic).toEqual({ params: { key: 'newsletter' } });
    expect(screen.getAllByText('Newsletter').length).toBeGreaterThan(0);
    expect(screen.getByText('287 of 300 agreed to email')).toBeTruthy();
    expect(screen.getByText(new RegExp(`^From your import on ${day(IMPORTED)}`))).toBeTruthy();
    expect(screen.getByText('Priya Nair')).toBeTruthy();
    expect(screen.getByText('Hana Okafor')).toBeTruthy();
    // Each yes in a row's few words (PEOPLE-17): where, then when.
    expect(screen.getAllByText(`Your import · ${day(IMPORTED)}`)).toHaveLength(2);
    expect(screen.getByText('and 285 more')).toBeTruthy();
    fireEvent.click(screen.getByText('Priya Nair'));
    expect(nav.push).toHaveBeenCalledWith('/people/p1');
    // Everyone who agreed has answered: nobody to ask, and a starter cannot be removed.
    expect(screen.queryByText("Ask the people who haven't answered")).toBeNull();
    expect(screen.queryByText('Remove this topic')).toBeNull();
  });

  it('names the rest on a tap when all of them came, and only counts them when they did not', async () => {
    nav.search = { key: 'newsletter' };
    const many = Array.from({ length: 10 }, (_, i) => person(`n${i}`, `Person ${i}`, 'import'));
    sdk.answers = {
      get_topic: detail(
        'newsletter',
        { people: many, topic: { ...topics.topics[0], agreed: 10 } },
        {},
      ),
    };
    const { default: Topic } = await open();
    const all = show(<Topic />);
    expect(screen.queryByText('Person 9')).toBeNull();
    fireEvent.click(screen.getByText('and 2 more'));
    expect(screen.getByText('Person 9')).toBeTruthy();
    all.unmount();
    // The server named some of them: the rest are counted, not listed.
    sdk.answers = { get_topic: detail('newsletter', { people: many }) };
    show(<Topic />);
    expect(screen.getByText('and 279 more')).toBeTruthy();
    fireEvent.click(screen.getByText('and 279 more'));
    expect(screen.queryByText('Person 9')).toBeNull();
  });

  it('says nobody has answered yet, and offers no ask until it can really send (PEOPLE-02)', async () => {
    nav.search = { key: 'offers' };
    ready('offers', { people: [] }, { people: 287, skipped: 2 });
    const { default: Topic } = await open();
    show(<Topic />);
    // Said once, by the count: no second empty line, and no "Who agreed" over nobody (PEOPLE-17).
    expect(screen.getByText('Nobody has answered yet')).toBeTruthy();
    expect(screen.queryByText('Who agreed')).toBeNull();
    // No card, no cost and no button that opens "That one comes next".
    expect(screen.queryByText("Ask the people who haven't answered")).toBeNull();
    expect(screen.queryByText('Ask 287 people')).toBeNull();
    expect(nav.push).not.toHaveBeenCalledWith('/people/next');
    expect(sdk.calls).toEqual([]);
  });

  it('still knows the ask: whom it skips and why, a stop, a yes already said, a no, or no answer', async () => {
    nav.search = { key: 'offers' };
    ready(
      'offers',
      {},
      {
        people: 1,
        skipped: 4,
        named: [
          { id: 'a', name: 'Lena Haugen', state: 'stopped', at: '2026-11-14T15:00:00.000Z' },
          { id: 'b', name: 'Priya Nair', state: 'agreed', at: '2026-11-15T15:00:00.000Z' },
          { id: 'c', name: 'Tomas Rivera', state: 'not-agreed', at: null },
          { id: 'd', name: 'Marcus Bell', state: 'unknown', at: null },
        ],
      },
    );
    const { useTopic } = await import('./screens/topic.ts');
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
    const { result } = renderHook(() => useTopic('offers', () => undefined), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider translator={translator}>{children}</I18nProvider>
      ),
    });
    expect(result.current.ask?.cost).toBe('at most $0.01');
    expect(result.current.ask?.audience?.skipped).toEqual([
      `Lena Haugen: asked us to stop on ${day('2026-11-14T15:00:00.000Z')}`,
      `Priya Nair: already said yes on ${day('2026-11-15T15:00:00.000Z')}`,
      'Tomas Rivera: said no',
      "Marcus Bell: hasn't answered",
    ]);
  });

  it('asks nobody before her emails come from her own address', async () => {
    nav.search = { key: 'offers' };
    ready('offers', {}, { people: 287 });
    sdk.answers = {
      ...sdk.answers,
      list_lines: { items: [], nextCursor: null },
      list_domains: { items: [], nextCursor: null },
    };
    const { default: Topic } = await open();
    show(<Topic />);
    expect(screen.queryByText("Ask the people who haven't answered")).toBeNull();
    expect(sdk.asked.quote).toEqual({ query: { lineId: '', count: 287 } });
  });

  it('changes the words of a topic, and saves only once she has changed one', async () => {
    nav.search = { key: 'updates' };
    ready('updates', { topic: topics.topics[1] }, {});
    const { default: Topic } = await open();
    show(<Topic />);
    expect(screen.queryByText('Save changes')).toBeNull();
    fireEvent.change(screen.getByLabelText('Topic name'), { target: { value: ' What is new ' } });
    fireEvent.change(screen.getByLabelText('What people get'), { target: { value: 'Ships.' } });
    fireEvent.click(screen.getByText('Save changes'));
    expect(sdk.calls).toEqual([
      [
        'change_topic',
        { params: { key: 'updates' }, body: { name: 'What is new', about: 'Ships.' } },
      ],
    ]);
  });

  it('shows a topic she added by its name, and removes it, which Topics says and can undo', async () => {
    nav.search = { key: 't-beta' };
    ready('t-beta', {}, {});
    const { default: Topic } = await open();
    show(<Topic />);
    expect(screen.getAllByText('Beta invites').length).toBeGreaterThan(0);
    expect(screen.getByText('3 of 300 agreed to email')).toBeTruthy();
    expect(screen.getByText(/^From their own answers/)).toBeTruthy();
    expect((screen.getByLabelText('Topic name') as HTMLInputElement).value).toBe('Beta invites');
    fireEvent.click(screen.getByText('Remove this topic'));
    expect(sdk.calls).toEqual([['remove_topic', { params: { key: 't-beta' } }]]);
    expect(nav.replace).toHaveBeenCalledWith('/people/topics?removed=t-beta&name=Beta%20invites');
  });

  it("says where a product's events brought the count from, and does not save a name it must keep", async () => {
    nav.search = { key: 'updates' };
    ready('updates', { topic: topics.topics[1] }, {});
    const { default: Topic } = await open();
    show(<Topic />);
    expect(
      screen.getByText(new RegExp(`^From what your product told us, last on ${day(IMPORTED)}`)),
    ).toBeTruthy();
    // A topic she added cannot lose its name.
    nav.search = { key: 't-beta' };
    ready('t-beta', {}, {});
    show(<Topic />);
    fireEvent.change(screen.getAllByLabelText('Topic name')[1] as HTMLElement, {
      target: { value: '  ' },
    });
    expect(
      (screen.getByText('Save changes') as HTMLButtonElement).closest('button')?.disabled,
    ).toBe(true);
  });

  it('goes back to Topics, says it is loading, and offers a retry when it failed', async () => {
    nav.search = { key: 'offers' };
    ready('offers', {}, {});
    const { default: Topic } = await open();
    const view = show(<Topic />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/people/topics');
    view.unmount();
    sdk.loading = true;
    const loading = show(<Topic />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['get_topic'];
    const failed = show(<Topic />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalledOnce();
    failed.unmount();
    // A save that didn't go through keeps the topic, and says so in one toast (C-125).
    sdk.failed = ['change_topic'];
    show(<Topic />);
    expect(screen.getAllByText('Offers').length).toBeGreaterThan(0);
    expect(screen.getByText('Your role can’t change that, so nothing changed.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(sdk.reset).toHaveBeenCalledTimes(2);
  });

  it('shows a Watcher a topic’s words as text, with no field, Save or Remove (C-125)', async () => {
    sdk.role = 'watcher';
    nav.search = { key: 'updates' };
    ready('updates', { topic: topics.topics[1] }, {});
    const { default: Topic } = await open();
    show(<Topic />);
    expect(screen.getAllByText('Product updates').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Topic name')).toBeNull();
    expect(screen.queryByText('Save changes')).toBeNull();
    expect(screen.queryByText('Remove this topic')).toBeNull();
  });

  it('writes it in Spanish', async () => {
    nav.search = { key: 'offers' };
    ready('offers', { people: [] }, { people: 287 });
    const { default: Topic } = await open();
    show(<Topic />, 'es');
    expect(screen.getAllByText('Ofertas').length).toBeGreaterThan(0);
    expect(screen.getByText('Todavía nadie respondió')).toBeTruthy();
    expect(screen.queryByText('Preguntar a 287 personas')).toBeNull();
  });
});

describe('A person, by channel and topic', () => {
  const open = () => import('./app/people/[id].tsx');
  const cell = (channel: string, state: string, source: string | null = null) => ({
    channel,
    state,
    source,
    evidence: source ? 'beta-users.csv' : null,
    at: source ? IMPORTED : null,
  });
  const priya = {
    id: 'p1',
    name: 'Priya Nair',
    addresses: [{ id: 'a1', channel: 'email', value: 'priya.nair@example.com', primary: true }],
    tags: [],
    origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: IMPORTED },
    zone: { name: 'America/Los_Angeles', from: 'area-code' },
    consent: [cell('email', 'agreed', 'import'), cell('text', 'unknown')],
    createdAt: IMPORTED,
  };
  const grid = [
    {
      ...topic('newsletter'),
      channels: [cell('email', 'agreed', 'import'), cell('text', 'unknown')],
    },
    {
      ...topic('offers'),
      channels: [cell('email', 'unknown'), cell('text', 'unknown')],
    },
    {
      ...topic('t-beta', { name: 'Beta invites' }),
      channels: [cell('email', 'not-agreed', 'import'), cell('text', 'stopped', 'import')],
    },
  ];

  it('shows what they said about each topic on each channel, with where it came from, and says so when they have not answered', async () => {
    nav.search = { id: 'p1' };
    sdk.answers = { get_person: { person: priya, topics: grid, mergeWith: null, undo: null } };
    const { default: Person } = await open();
    show(<Person />);
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.getByText('Offers')).toBeTruthy();
    expect(screen.getByText('Beta invites')).toBeTruthy();
    // Each cell is a short word on one line, with where and then when under it in a few words
    // (look C, PEOPLE-22), so it fits its two lines.
    expect(screen.getAllByText('Agreed')).toHaveLength(1);
    expect(screen.getAllByText('Said no')).toHaveLength(1);
    expect(screen.getAllByText('Stopped')).toHaveLength(1);
    expect(screen.getAllByText('No answer')).toHaveLength(3);
    expect(screen.getAllByText('Your import · Nov 15')).toHaveLength(3);
    // Nobody is shown as agreed to a topic they were not asked about.
    expect(screen.queryByText('Your import · Nov 15 Offers')).toBeNull();
  });

  it('offers no Ask on an email they have not answered, until an ask can send (PEOPLE-02)', async () => {
    nav.search = { id: 'p1' };
    sdk.answers = { get_person: { person: priya, topics: grid, mergeWith: null, undo: null } };
    const { default: Person } = await open();
    show(<Person />);
    expect(screen.getAllByText('Offers').length).toBeGreaterThan(0);
    expect(screen.queryByText('Ask')).toBeNull();
  });

  it('shows the channels alone when there are no topics to show', async () => {
    nav.search = { id: 'p1' };
    sdk.answers = { get_person: { person: priya, topics: [], mergeWith: null, undo: null } };
    const { default: Person } = await open();
    show(<Person />);
    expect(screen.getAllByText('Agreed')).toHaveLength(1);
    expect(screen.queryByText('Offers')).toBeNull();
  });

  it('writes the grid in Spanish', async () => {
    nav.search = { id: 'p1' };
    sdk.answers = { get_person: { person: priya, topics: grid, mergeWith: null, undo: null } };
    const { default: Person } = await open();
    show(<Person />, 'es');
    expect(screen.getByText('Boletín')).toBeTruthy();
    expect(screen.getByText('Ofertas')).toBeTruthy();
  });
});

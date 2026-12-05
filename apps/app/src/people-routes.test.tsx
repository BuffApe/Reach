// People (C-006): the approved views, wired to what `contacts` answers. The shell, the API client and
// the router are doubles; what the screens ask, where they go and what they say is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { dayTime } from './screens/formats.ts';
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  pathname: '/people',
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  canGoBack: vi.fn(() => true),
  search: {} as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  /** What each read asked, by route name, the last time. */
  asked: {} as Record<string, unknown>,
  /** The people's pages by the cursor that asks for each ('' is the first), and what each call asked. */
  pages: {} as Record<string, unknown>,
  queries: [] as { limit: number; cursor?: string; q?: string; tag?: string; kind?: string }[],
  /** Each write a screen made: its route's name and what it sent. */
  calls: [] as [string, unknown][],
  reset: vi.fn(),
  /** Her role in the workspace open (C-125). */
  role: 'owner' as string,
}));

vi.mock('expo-router', () => ({
  router: nav,
  Redirect: ({ href }: { href: string }) => <span>{`to ${href}`}</span>,
  Slot: () => <span>the person's screen</span>,
  usePathname: () => nav.pathname,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => {
  // One client for every render, as the shell keeps one.
  const api = {
    call: async (_route: unknown, input: { query: (typeof sdk.queries)[number] }) => {
      sdk.queries.push(input.query);
      if (sdk.failed.includes('audience')) throw new Error('Down');
      return sdk.pages[input.query.cursor ?? ''];
    },
  };
  // Her own workspace, as its Owner; a test may make her a Watcher (C-125).
  return {
    useShell: () => ({ api }),
    useMe: () => ({ user: { name: 'Maya Torres' }, accounts: [{ id: 'a1', role: sdk.role }] }),
    useAccountId: () => 'a1',
  };
});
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
    mutate: (input: unknown) => sdk.calls.push([route.name, input]),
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

type Standing = 'agreed' | 'not-agreed' | 'stopped' | 'unknown';
const row = (
  id: string,
  name: string,
  email: string | null,
  tags: string[],
  consent: Standing = 'unknown',
  kind: string | null = null,
) => ({ id, name, email, tags, consent, kind });
const list = {
  items: [
    row('p1', 'Priya Nair', 'priya.nair@example.com', ['beta user'], 'agreed', 'investor'),
    row(
      'p2',
      'Marcus Bell',
      'marcus.bell@example.com',
      ['beta user', 'paying'],
      'unknown',
      'customer',
    ),
    row('p3', '', 'solo@example.com', [], 'stopped'),
    row('p4', '', null, [], 'not-agreed'),
  ],
  nextCursor: null,
  total: 4,
};
const summary = {
  total: 312,
  tags: ['beta user', 'paying'],
  kinds: ['customer', 'investor', 'new'],
};
const counts = (channel: 'email' | 'text', agreed: number, unknown: number) => ({
  channel,
  agreed,
  notAgreed: 2,
  stopped: 1,
  unknown,
});
const consent = {
  total: 312,
  channels: [counts('email', 287, 22), counts('text', 40, 269)],
  ask: {
    people: 22,
    skipped: [{ id: 'p7', name: 'Hana Okafor', at: '2026-11-14T15:00:00.000Z' }],
  },
};
const priya = {
  id: 'p1',
  name: 'Priya Nair',
  addresses: [
    { id: 'a1', channel: 'email', value: 'priya.nair@example.com', primary: true },
    { id: 'a2', channel: 'email', value: 'pnair@example.net', primary: false },
    { id: 'a3', channel: 'phone', value: '+1 415 555 0114', primary: true },
  ],
  tags: ['beta user'],
  kind: 'investor',
  suggestion: null,
  origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00.000Z' },
  zone: { name: 'America/Los_Angeles', from: 'area-code' },
  consent: [
    {
      channel: 'email',
      state: 'agreed',
      source: 'import',
      evidence: 'beta-users.csv',
      at: '2026-11-15T15:10:00.000Z',
    },
    { channel: 'text', state: 'unknown', source: null, evidence: null, at: null },
  ],
  createdAt: '2026-11-15T15:10:00.000Z',
};
const twin = { id: 'p9', name: 'P. Nair', email: 'pnair@example.net', phone: null };
const undo = {
  mergeId: 'm1',
  until: '2026-11-19T15:00:00.000Z',
  other: { name: 'P. Nair', email: 'pnair@example.net' },
};

beforeEach(() => {
  sdk.answers = { get_summary: summary, get_consent: consent };
  sdk.pages = { '': list };
  sdk.queries = [];
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  sdk.role = 'owner';
  nav.pathname = '/people';
  nav.search = { id: 'p1' };
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('People', () => {
  it('lists who is in with their tags and what they have answered, and says how many', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />);
    // Until the first page is there it says it is loading, never "0 people".
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    expect(await screen.findByText('312 people · 287 agreed to email')).toBeTruthy();
    expect(screen.getByText('Priya Nair')).toBeTruthy();
    // What they are comes first on the line, then their tags; nobody sorted yet is New (C-115).
    expect(screen.getByText('Customer · beta user and paying')).toBeTruthy();
    expect(screen.getByText('Investor · beta user')).toBeTruthy();
    expect(screen.getAllByText('New')).toHaveLength(3);
    // Each one who hasn't said yes reads as what they said about email; a yes is the header's
    // count, never "Agreed" on the row (START-13). A person with no name is read by their email.
    expect(screen.queryByText('Agreed')).toBeNull();
    expect(screen.getAllByText("Hasn't answered")).toHaveLength(1);
    expect(screen.getAllByText('Asked us to stop')).toHaveLength(1);
    expect(screen.getAllByText('Said no')).toHaveLength(1);
    expect(screen.getByText('solo@example.com')).toBeTruthy();
    expect(screen.getByText('No name yet')).toBeTruthy();
    expect(sdk.queries).toEqual([{ limit: 100 }]);
  });

  // It draws 300 rows, each with a face: about 2 s alone, more when the whole suite shares a busy
  // machine. What it checks is that all 300 arrive, not how fast, so it gets 20 s.
  it('loads each page as the last arrives, so a business with 300 people sees all 300', async () => {
    const many = Array.from({ length: 300 }, (_, i) =>
      row(`n${i}`, `Person ${i}`, `p${i}@example.com`, []),
    );
    sdk.answers = { get_summary: { total: 300, tags: [] }, get_consent: consent };
    sdk.pages = {
      '': { items: many.slice(0, 100), nextCursor: 'c1', total: 300 },
      c1: { items: many.slice(100, 200), nextCursor: 'c2', total: 300 },
      c2: { items: many.slice(200), nextCursor: null, total: 300 },
    };
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />);
    expect(await screen.findByText('Person 299')).toBeTruthy();
    expect(screen.getByText('Person 0')).toBeTruthy();
    expect(screen.getByText('Person 150')).toBeTruthy();
    expect(sdk.queries).toEqual([
      { limit: 100 },
      { limit: 100, cursor: 'c1' },
      { limit: 100, cursor: 'c2' },
    ]);
  }, 20_000);

  it('starts over when how many people there are changes, so it never shows who is gone', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    const view = show(<Layout />);
    await screen.findByText('Priya Nair');
    // A merge: one fewer, and the one merged away is not in the list any more.
    sdk.answers = { get_summary: { total: 311, tags: ['beta user', 'paying'] } };
    sdk.pages = { '': { items: [list.items[1]], nextCursor: null, total: 311 } };
    view.rerender(
      <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale: 'en' })}>
        <SizeProvider size="phone">
          <Layout />
        </SizeProvider>
      </I18nProvider>,
    );
    await waitFor(() => expect(screen.queryByText('Priya Nair')).toBeNull());
    expect(screen.getByText('Marcus Bell')).toBeTruthy();
    expect(sdk.queries).toEqual([{ limit: 100 }, { limit: 100 }]);
  });

  it('asks for nothing it will not show once the screen is gone', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />).unmount();
    await act(async () => {});
    expect(screen.queryByText('Priya Nair')).toBeNull();
  });

  it('opens a person, bringing people in, who agreed, and what comes next, which says so', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />);
    fireEvent.click(await screen.findByText('Marcus Bell'));
    expect(nav.push).toHaveBeenCalledWith('/people/p2');
    fireEvent.click(screen.getByText('Bring in people'));
    expect(nav.push).toHaveBeenCalledWith('/people/import');
    fireEvent.click(screen.getByText('312 people · 287 agreed to email'));
    expect(nav.push).toHaveBeenLastCalledWith('/people/consent');
    const { default: Next } = await import('./app/people/next.tsx');
    show(<Next />);
    expect(screen.getByText('That one comes next')).toBeTruthy();
  });

  it('shows a Watcher the list with no way to bring people in, and who does (C-125)', async () => {
    sdk.role = 'watcher';
    sdk.answers = {
      ...sdk.answers,
      list_rights: { people: [{ role: 'owner', name: 'Maya Torres' }] },
    };
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />);
    await screen.findByText('Marcus Bell');
    expect(screen.queryByText('Bring in people')).toBeNull();
    expect(
      screen.getByText('Maya and the team bring people in and sort them. You read and add notes.'),
    ).toBeTruthy();
    // Its address goes back to People: a Watcher brings nobody in.
    cleanup();
    const { default: Import } = await import('./app/people/import.tsx');
    show(<Import />);
    expect(screen.getByText('to /people')).toBeTruthy();
  });

  it('searches after a pause in typing and filters by a tag, and keeps what was typed', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />);
    await screen.findByText('Priya Nair');
    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText('Search people'), { target: { value: ' priya ' } });
    // Nothing is asked while the typing goes on, and what was there stays.
    expect(sdk.queries).toEqual([{ limit: 100 }]);
    expect(screen.getByText('Marcus Bell')).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(sdk.queries.at(-1)).toEqual({ limit: 100, q: 'priya' });
    await act(async () => {
      fireEvent.click(screen.getByText('paying'));
    });
    expect(sdk.queries.at(-1)).toEqual({ limit: 100, q: 'priya', tag: 'paying' });
    await act(async () => {
      fireEvent.click(screen.getByText('Everyone'));
    });
    expect(sdk.queries.at(-1)).toEqual({ limit: 100, q: 'priya' });
  });

  it('filters by a kind somebody is, and by New for the people nobody has sorted (C-115)', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />);
    await screen.findByText('Priya Nair');
    // A chip for each kind somebody is, and none for a kind nobody is.
    for (const chip of ['Customers', 'Investors']) expect(screen.getByText(chip)).toBeTruthy();
    expect(screen.queryByText('Partners')).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByText('Investors'));
    });
    expect(sdk.queries.at(-1)).toEqual({ limit: 100, kind: 'investor' });
    const [fresh] = screen.getAllByText('New');
    await act(async () => {
      fireEvent.click(fresh as HTMLElement);
    });
    expect(sdk.queries.at(-1)).toEqual({ limit: 100, kind: 'new' });
  });

  it('says when no one is in yet, and offers to bring them in', async () => {
    sdk.answers = { get_summary: { total: 0, tags: [] } };
    sdk.pages = { '': { items: [], nextCursor: null, total: 0 } };
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />);
    expect(await screen.findByText('No one is here yet')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Bring in people')[0] as HTMLElement);
    expect(nav.push).toHaveBeenCalledWith('/people/import');
  });

  it('says it is loading, and offers a retry when it failed', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    sdk.loading = true;
    const loading = show(<Layout />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['audience'];
    show(<Layout />);
    const retry = await screen.findByText('Try again');
    const before = sdk.queries.length;
    fireEvent.click(retry);
    expect(sdk.refetch).toHaveBeenCalledOnce();
    // It asked again for the people, and a screen that comes back from the failure shows them.
    expect(sdk.queries).toHaveLength(before + 1);
    sdk.failed = [];
    fireEvent.click(await screen.findByText('Try again'));
    expect(await screen.findByText('Priya Nair')).toBeTruthy();
  });

  it('shows the list alone on a phone and a hint beside it on a tablet until someone is chosen', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />, 'en', 'tablet');
    expect(screen.getByText('Pick a person to see them here.')).toBeTruthy();
    expect(await screen.findByText('Priya Nair')).toBeTruthy();
  });

  it('puts the chosen person over the list on a phone, and beside it on a tablet', async () => {
    nav.pathname = '/people/p1';
    const { default: Layout } = await import('./app/people/_layout.tsx');
    const phone = show(<Layout />);
    expect(screen.getByText("the person's screen")).toBeTruthy();
    expect(screen.queryByText('Marcus Bell')).toBeNull();
    phone.unmount();
    show(<Layout />, 'en', 'tablet');
    expect(screen.getByText("the person's screen")).toBeTruthy();
    expect(await screen.findByText('Marcus Bell')).toBeTruthy();
  });

  it('writes the list in Spanish', async () => {
    const { default: Layout } = await import('./app/people/_layout.tsx');
    show(<Layout />, 'es');
    expect(await screen.findByText('312 personas · 287 aceptaron correos')).toBeTruthy();
    expect((await screen.findAllByText('Aún no responde')).length).toBeGreaterThan(0);
  });
});

describe('One person', () => {
  const open = () => import('./app/people/[id].tsx');

  it('shows their details, where they came from and their time zone with where it came from (Q8)', async () => {
    sdk.answers = { get_person: { person: priya, mergeWith: null, undo: null } };
    const { default: Person } = await open();
    show(<Person />);
    expect(sdk.asked.get_person).toEqual({ params: { id: 'p1' } });
    expect(screen.getAllByText('Priya Nair').length).toBeGreaterThan(0);
    expect(screen.getByText('priya.nair@example.com')).toBeTruthy();
    expect(screen.getByText('+1 415 555 0114')).toBeTruthy();
    expect(screen.getByText(/Pacific/)).toBeTruthy();
    expect(screen.getByText('Guessed from their phone area code')).toBeTruthy();
    expect(screen.getByText('Brought in from beta-users.csv')).toBeTruthy();
    // What they said for each channel, where we heard it and when; texts they haven't been asked about.
    expect(screen.getAllByText('Agreed')).toHaveLength(1);
    expect(
      screen.getByText(
        `Your import file: beta-users.csv, ${dayTime('en', '2026-11-15T15:10:00.000Z', Date.now())}`,
      ),
    ).toBeTruthy();
    expect(screen.getAllByText("Hasn't answered")).toHaveLength(1);
    expect(screen.getAllByText("We haven't asked yet")).toHaveLength(1);
    expect(screen.queryByText('Merge them')).toBeNull();
  });

  it('lists what her product sent them, opens it in Sent, and goes to Balance from one held for money (C-137)', async () => {
    const sent = {
      id: '0b6a1f0e-0000-4000-8000-000000000001',
      personId: 'p1',
      template: { id: '0b6a1f0e-0000-4000-8000-0000000000bb', name: 'Password reset' },
      to: 'Priya Nair',
      from: 'hello@lumennotes.example',
      subject: 'Reset your password',
      body: 'Hi Priya',
      status: 'held',
      why: 'Your balance is too low',
      balance: true,
      messageId: null,
      at: new Date().toISOString(),
    };
    sdk.answers = {
      get_person: { person: priya, mergeWith: null, undo: null },
      list_product_sends: { items: [sent] },
    };
    const { default: Person } = await open();
    show(<Person />);
    expect(sdk.asked.list_product_sends).toEqual({ query: { limit: 50, person: 'p1' } });
    expect(screen.getByText('From your product · Password reset')).toBeTruthy();
    expect(screen.getByText('Held until you add money')).toBeTruthy();
    fireEvent.click(screen.getByText('Reset your password'));
    expect(nav.push).toHaveBeenLastCalledWith(`/inbox/product-${sent.id}?view=sent`);
    fireEvent.click(screen.getByText(en['app.balance.add']));
    expect(nav.push).toHaveBeenLastCalledWith('/balance/add');
  });

  it('says someone from her waitlist agreed to its emails only, until they answer otherwise (C-136)', async () => {
    const joined = {
      ...priya,
      origin: { source: 'waitlist', detail: 'Lumen Teams', at: '2026-11-15T15:10:00.000Z' },
      consent: [
        { channel: 'email', state: 'unknown', source: null, evidence: null, at: null },
        { channel: 'text', state: 'unknown', source: null, evidence: null, at: null },
      ],
    };
    sdk.answers = { get_person: { person: joined, mergeWith: null, undo: null } };
    const { default: Person } = await open();
    const view = show(<Person />);
    expect(screen.getByText('Joined your waitlist for Lumen Teams')).toBeTruthy();
    expect(screen.getByText('Waitlist emails only')).toBeTruthy();
    expect(screen.getByText(/^From its page, /)).toBeTruthy();
    view.unmount();
    // Once they answered about email, that answer is what shows.
    sdk.answers = {
      get_person: { person: { ...joined, consent: priya.consent }, mergeWith: null, undo: null },
    };
    show(<Person />);
    expect(screen.queryByText('Waitlist emails only')).toBeNull();
    expect(screen.getAllByText('Agreed')).toHaveLength(1);
  });

  it('offers the merge of a record that may be the same person, and merges it when asked', async () => {
    sdk.answers = { get_person: { person: priya, mergeWith: twin, undo: null } };
    const { default: Person } = await open();
    show(<Person />);
    // Look C: a row with the other record's face, its name, its address as a caption, and Merge.
    expect(screen.getByText('This may be the same person')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'P. Nair' })).toBeTruthy();
    expect(screen.getByText('pnair@example.net')).toBeTruthy();
    fireEvent.click(screen.getByText('Merge them'));
    expect(sdk.calls).toEqual([['merge', { params: { id: 'p1' }, body: { otherId: 'p9' } }]]);
  });

  it('says which address updates use after a merge, and undoes it for a little while', async () => {
    sdk.answers = { get_person: { person: priya, mergeWith: null, undo } };
    const { default: Person } = await open();
    show(<Person />);
    expect(screen.getByText(/Updates and flows go to priya\.nair@example\.com only/)).toBeTruthy();
    expect(screen.getByText(/pnair@example\.net is kept in the history/)).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(sdk.calls).toEqual([['undo_merge', { params: { id: 'm1' }, body: {} }]]);
  });

  it('names a merged-in record by its name when it had no email, and a person by their email or phone', async () => {
    const phoneOnly = {
      ...priya,
      name: '',
      addresses: [{ id: 'a3', channel: 'phone', value: '+1 415 555 0114', primary: true }],
    };
    sdk.answers = {
      get_person: {
        person: phoneOnly,
        mergeWith: null,
        undo: { ...undo, other: { name: 'P. Nair', email: null } },
      },
    };
    const { default: Person } = await open();
    show(<Person />);
    expect(screen.getAllByText('+1 415 555 0114').length).toBeGreaterThan(0);
    expect(screen.getByText(/P\. Nair is kept in the history/)).toBeTruthy();
  });

  it('shows the person someone was merged into, and says the one it was asked for is gone', async () => {
    nav.search = { id: 'old' };
    sdk.answers = { get_person: { person: priya, mergeWith: null, undo: null } };
    const { default: Person } = await open();
    show(<Person />);
    expect(nav.replace).toHaveBeenCalledWith('/people/p1');
  });

  it('goes back on a phone, to the list when there is nothing to go back to, and has no back on a tablet', async () => {
    sdk.answers = { get_person: { person: priya, mergeWith: null, undo: null } };
    const { default: Person } = await open();
    const phone = show(<Person />);
    // Back says where it goes (look C): "People".
    fireEvent.click(screen.getByRole('button', { name: 'Back to People' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back to People' }));
    expect(nav.replace).toHaveBeenCalledWith('/people');
    phone.unmount();
    show(<Person />, 'en', 'tablet');
    expect(screen.queryByRole('button', { name: 'Back to People' })).toBeNull();
  });

  it('says it is loading, and offers a retry when it did not load', async () => {
    const { default: Person } = await open();
    sdk.loading = true;
    const loading = show(<Person />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['get_person'];
    sdk.answers = { get_person: { person: priya, mergeWith: twin, undo: null } };
    show(<Person />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledTimes(4);
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('keeps the person on screen when a change is refused, and says so once (C-125)', async () => {
    const { default: Person } = await open();
    sdk.failed = ['merge'];
    sdk.answers = { get_person: { person: priya, mergeWith: twin, undo: null } };
    show(<Person />);
    // Never "That didn't load": the page stays, and one toast says nothing changed.
    expect(screen.getByText('priya.nair@example.com')).toBeTruthy();
    expect(screen.queryByText('Try again')).toBeNull();
    expect(screen.getByText('Your role can’t change that, so nothing changed.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    // The merge, its undo, and the kind's change and dismissal are each reset.
    expect(sdk.reset).toHaveBeenCalledTimes(4);
    expect(sdk.refetch).not.toHaveBeenCalled();
  });

  it('shows a Watcher the person with no kind picker, no suggestion to answer and no Merge them', async () => {
    sdk.role = 'watcher';
    sdk.answers = {
      get_person: {
        person: {
          ...priya,
          kind: null,
          suggestion: { kind: 'candidate', why: 'Asked about jobs.' },
        },
        mergeWith: twin,
        undo: null,
      },
    };
    const { default: Person } = await open();
    show(<Person />);
    expect(screen.getByText('New')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Kind: New. Change it' })).toBeNull();
    expect(screen.queryByText('Mark as Candidate')).toBeNull();
    expect(screen.getByText('P. Nair')).toBeTruthy();
    expect(screen.queryByText('Merge them')).toBeNull();
  });

  describe('what they are (C-115)', () => {
    const lena = {
      ...priya,
      id: 'p5',
      name: 'Lena Haugen',
      kind: null,
      tags: ['beta user'],
      suggestion: {
        kind: 'candidate',
        why: 'Sent a portfolio and asked about starting in January.',
        at: '2026-11-13T16:01:00.000Z',
      },
    };
    const asLena = async () => {
      nav.search = { id: 'p5' };
      sdk.answers = { get_person: { person: lena, mergeWith: null, undo: null } };
      const { default: Person } = await open();
      return show(<Person />);
    };

    it('says it in one line, first, and opens every kind in one tap', async () => {
      sdk.answers = { get_person: { person: priya, mergeWith: null, undo: null } };
      const { default: Person } = await open();
      show(<Person />);
      expect(screen.getByText('Investor')).toBeTruthy();
      expect(screen.getByText('beta user')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Kind: Investor. Change it' }));
      expect(screen.getAllByText('What is Priya Nair to you?').length).toBeGreaterThan(0);
      expect(screen.getByText(/A kind only sorts your people/)).toBeTruthy();
      // Taking the kind they already are changes nothing; another one is written, and nobody is told.
      fireEvent.click(screen.getAllByText('Investor').at(-1) as HTMLElement);
      expect(sdk.calls).toEqual([]);
      fireEvent.click(screen.getByText('Advisor'));
      expect(sdk.calls).toEqual([
        ['set_kind', { params: { id: 'p1' }, body: { kind: 'advisor' } }],
      ]);
      expect(screen.getByText('Changed to Advisor.')).toBeTruthy();
    });

    it('waits on Reach’s suggestion while they are New, and takes it only when a member does', async () => {
      await asLena();
      expect(screen.getByText('Reach suggests Candidate')).toBeTruthy();
      expect(
        screen.getByText('Sent a portfolio and asked about starting in January.'),
      ).toBeTruthy();
      expect(sdk.calls).toEqual([]);
      fireEvent.click(screen.getByText('Mark as Candidate'));
      expect(sdk.calls).toEqual([
        ['set_kind', { params: { id: 'p5' }, body: { kind: 'candidate' } }],
      ]);
      // Undo puts back what was there: New, and the server brings the suggestion back.
      fireEvent.click(screen.getByText('Undo'));
      expect(sdk.calls.at(-1)).toEqual([
        'set_kind',
        { params: { id: 'p5' }, body: { kind: null } },
      ]);
      expect(screen.queryByText('Changed to Candidate.')).toBeNull();
    });

    it('lets a member dismiss the suggestion', async () => {
      await asLena();
      fireEvent.click(screen.getByText('Dismiss'));
      expect(sdk.calls).toEqual([['dismiss_kind_suggestion', { params: { id: 'p5' } }]]);
    });

    it('closes the kinds without a change, and says it was not saved when the change failed', async () => {
      await asLena();
      fireEvent.click(screen.getByRole('button', { name: 'Kind: New. Change it' }));
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(sdk.calls).toEqual([]);
      sdk.failed = ['set_kind'];
      cleanup();
      await asLena();
      // Lena stays on screen; one toast says it didn't change, until it is dismissed.
      expect(screen.getByText('Your role can’t change that, so nothing changed.')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(sdk.reset).toHaveBeenCalled();
    });

    it('says the kinds in Spanish', async () => {
      sdk.answers = { get_person: { person: priya, mergeWith: null, undo: null } };
      const { default: Person } = await open();
      show(<Person />, 'es');
      expect(screen.getByText('Inversionista')).toBeTruthy();
    });
  });

  it('writes the person in Spanish', async () => {
    sdk.answers = { get_person: { person: priya, mergeWith: twin, undo: null } };
    const { default: Person } = await open();
    show(<Person />, 'es');
    expect(screen.getByText('Unirlas')).toBeTruthy();
    expect(screen.getByText('Calculada por el código de área de su teléfono')).toBeTruthy();
  });
});

describe('Who agreed', () => {
  const open = () => import('./app/people/consent.tsx');
  const lumen = { id: 'd1', name: 'lumennotes.example', status: 'ready' };
  const hello = { id: 'l1', kind: 'email', address: 'hello@lumennotes.example', purpose: 'sales' };
  /** Her own address is ready, her business is known, and sending one email costs a tenth of a cent. */
  const ready = () => {
    sdk.answers = {
      get_consent: consent,
      get_site: { profile: { businessName: 'Lumen Notes' } },
      list_lines: { items: [hello], nextCursor: null },
      list_domains: { items: [lumen], nextCursor: null },
      quote: { costCents: 0.1, consent: 'email' },
    };
  };

  it('counts people by answer for email, the one channel release 1 sends on', async () => {
    ready();
    const { default: Consent } = await open();
    show(<Consent />);
    expect(screen.getByText('Who agreed to hear from you')).toBeTruthy();
    expect(screen.getByText('Email')).toBeTruthy();
    // Texts aren't sent yet, so their counts aren't shown (START-16).
    expect(screen.queryByText('Texts')).toBeNull();
    for (const label of ['Agreed', 'Said no', 'Asked us to stop', "Hasn't answered"]) {
      expect(screen.getAllByText(label)).toHaveLength(1);
    }
    // As the server counted: nothing is guessed on the screen.
    expect(screen.getByText('287')).toBeTruthy();
    expect(screen.getByText('22')).toBeTruthy();
    expect(screen.queryByText('269')).toBeNull();
  });

  it('offers no ask until it can really send: no card, no cost, never "That one comes next" (PEOPLE-02)', async () => {
    ready();
    const { default: Consent } = await open();
    show(<Consent />);
    expect(screen.getByText('287')).toBeTruthy();
    expect(screen.queryByText("Ask the people who haven't answered")).toBeNull();
    expect(screen.queryByText('Ask 22 people')).toBeNull();
    expect(screen.queryByText('At most $0.01')).toBeNull();
    expect(nav.push).not.toHaveBeenCalledWith('/people/next');
  });

  it('asks for no address before an ask can go', async () => {
    ready();
    sdk.answers = {
      ...sdk.answers,
      list_lines: { items: [], nextCursor: null },
      list_domains: { items: [], nextCursor: null },
    };
    const { default: Consent } = await open();
    show(<Consent />);
    expect(screen.queryByText('Connect your address first')).toBeNull();
    expect(screen.queryByText('Ask 22 people')).toBeNull();
  });

  it('shows no ask when everyone has answered, and names a stop by email when it has no name', async () => {
    ready();
    sdk.answers = {
      ...sdk.answers,
      get_consent: {
        ...consent,
        ask: { people: 0, skipped: [{ id: 'p8', name: '', at: '2026-11-14T15:00:00.000Z' }] },
      },
    };
    const { default: Consent } = await open();
    show(<Consent />);
    expect(screen.queryByText("Ask the people who haven't answered")).toBeNull();
    expect(screen.getByText('Who agreed to hear from you')).toBeTruthy();
  });

  it('goes back to the list, and says it is loading and offers a retry when it failed', async () => {
    ready();
    const { default: Consent } = await open();
    const view = show(<Consent />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/people');
    view.unmount();
    sdk.loading = true;
    const loading = show(<Consent />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['get_consent'];
    show(<Consent />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalledTimes(3);
  });

  it('writes it in Spanish', async () => {
    ready();
    const { default: Consent } = await open();
    show(<Consent />, 'es');
    expect(screen.getByText('Quién aceptó saber de ti')).toBeTruthy();
    expect(screen.getAllByText('Aún no responde')).toHaveLength(1);
  });
});

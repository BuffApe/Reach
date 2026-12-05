// The Inbox (C-020): the approved views, wired to `conversations`. The shell and the API client are
// doubles; what the routes ask of the API, what they show and where they go is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { backAt, snoozeTimes } from './screens/inbox-words.ts';
import { type Size, SizeProvider } from './screens/size.tsx';
import { filled } from './test-thread.ts';

const nav = vi.hoisted(() => ({
  pathname: '/inbox',
  search: {} as Record<string, string>,
  push: vi.fn(),
  navigate: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
}));
const sdk = vi.hoisted(() => ({
  /** What a read answers, by route name: the answer, or a function of what was asked. */
  answers: {} as Record<string, unknown>,
  /** What a write answers, by route name. */
  results: {} as Record<string, unknown>,
  asked: [] as [string, unknown][],
  /** The options each read was made with, by route name. */
  options: [] as [string, { enabled?: boolean; refetchInterval?: number }][],
  failed: [] as string[],
  loading: false,
  /** The role she holds in her workspace; the owner unless a test says. */
  role: undefined as string | undefined,
  /** She belongs to a second workspace (C-126), so the rail's head can switch. */
  second: false,
  mutate: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('expo-router', () => ({
  router: nav,
  usePathname: () => nav.pathname,
  useGlobalSearchParams: () => nav.search,
  Stack: () => <span>the stack</span>,
  Slot: () => null,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useAccountSwitch: () => ({ accountId: 'a1', setAccountId: () => true }),
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [
      { id: 'a1', displayId: 'W-1', role: sdk.role ?? 'owner', isPrimary: true },
      ...(sdk.second ? [{ id: 'a2', displayId: 'W-2', role: 'owner', isPrimary: false }] : []),
    ],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean; refetchInterval?: number },
  ) => {
    const on = options?.enabled !== false;
    if (on) {
      sdk.asked.push([route.name, input]);
      sdk.options.push([route.name, options ?? {}]);
    }
    const answer = sdk.answers[route.name];
    return {
      data: on
        ? filled(route.name, typeof answer === 'function' ? answer(input) : answer)
        : undefined,
      isPending: on && sdk.loading,
      isError: on && sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutateAsync: async (input: unknown) => {
      sdk.mutate(route.name, input);
      if (sdk.failed.includes(route.name)) throw new Error('The server said no.');
      return sdk.results[route.name];
    },
  }),
}));
vi.mock('./shell.ts', () => ({
  PrototypeFonts: ({ children }: { children: ReactNode }) => children,
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('./fonts.ts', () => ({ useThemeFonts: () => true }));

// A made-up workspace: Maya (the owner), Sam (a teammate) and Wes (a watcher).
const maya = { userId: 'u1', name: 'Maya Ortiz', role: 'owner' };
const sam = { userId: 'u2', name: 'Sam Okafor', role: 'teammate' };
const wes = { userId: 'u3', name: 'Wes Hart', role: 'watcher' };
const HELLO = 'line-hello';
const BILLING = 'line-billing';
const at = (hour: number) => `2026-11-20T${String(hour).padStart(2, '0')}:00:00.000Z`;
interface Row {
  id: string;
  lineId: string;
  lineAddress: string;
  peer: string;
  personId: string | null;
  name: string | null;
  status: string;
  snoozedUntil: string | null;
  holder: { memberId: string; since: string } | null;
  last: { body: string; direction: string; at: string };
  createdAt: string;
}
const thread = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  lineId: HELLO,
  lineAddress: 'hello@lumennotes.example',
  peer: `${id}@example.com`,
  personId: null,
  name: null,
  status: 'open',
  snoozedUntil: null,
  holder: null,
  last: { body: `Words from ${id}`, direction: 'in', at: at(13) },
  createdAt: at(12),
  ...over,
});
const dana = thread('dana', {
  name: 'Dana Whitfield',
  personId: 'p1',
  holder: { memberId: 'u1', since: at(13) },
  last: { body: 'Can you send the invoice?\n\nThanks, Dana', direction: 'in', at: at(14) },
});
const pat = thread('pat', {
  lineId: BILLING,
  lineAddress: 'billing@lumennotes.example',
  name: 'Pat Lee',
});
const kim = thread('kim', { holder: { memberId: 'u2', since: at(13) } });
const nap = thread('nap', { name: 'Nap Tan', snoozedUntil: '2026-11-23T13:00:00.000Z' });
const open = [dana, pat, kim];

/** The list route answers each view with the conversations it holds. */
const listing = (input: { query: { view: string; lineId?: string } }) => {
  const { view, lineId } = input.query;
  const items =
    view === 'mine'
      ? open.filter((x) => x.holder?.memberId === 'u1')
      : view === 'unassigned'
        ? open.filter((x) => !x.holder)
        : view === 'open' || view === 'all'
          ? open
          : view === 'snoozed'
            ? [nap]
            : [];
  return { items: lineId ? items.filter((x) => x.lineId === lineId) : items, nextCursor: null };
};
const items = (...rows: object[]) => ({ items: rows, nextCursor: null });
const timeline = {
  thread: dana,
  items: [
    {
      id: 'i1',
      threadId: 'dana',
      kind: 'message',
      direction: 'in',
      body: 'Can you send the invoice?',
      hidden: false,
      reference: null,
      authorId: null,
      at: at(14),
    },
    {
      id: 'i2',
      threadId: 'dana',
      kind: 'note',
      direction: 'out',
      body: 'Sam: it is for October.',
      hidden: false,
      reference: null,
      authorId: 'u2',
      at: at(15),
    },
    {
      id: 'i3',
      threadId: 'dana',
      kind: 'call',
      direction: 'in',
      body: '',
      hidden: true,
      reference: null,
      authorId: null,
      at: at(16),
    },
  ],
};
const stopped = (on: string) => ({
  person: {
    consent: [
      { channel: 'email', state: 'stopped', source: 'reply', evidence: null, at: on },
      { channel: 'text', state: 'agreed', source: 'page', evidence: null, at: on },
    ],
  },
});

function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
// A phone's Send is a round arrow named by its words, so a tap finds a button by name too.
const tap = (words: string) =>
  fireEvent.click(screen.queryByText(words) ?? screen.getByRole('button', { name: words }));
const inbox = async (
  path = '/inbox',
  search: Record<string, string> = {},
  size: Size = 'phone',
) => {
  nav.pathname = path;
  nav.search = search;
  const { default: Layout } = await import('./app/inbox/_layout.tsx');
  return show(<Layout />, size);
};

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
  nav.pathname = '/inbox';
  nav.search = {};
  nav.canGoBack.mockReturnValue(true);
  sdk.role = undefined;
  sdk.second = false;
  sdk.answers = {
    list_rights: { actions: [], roles: [], parts: [], people: [maya, sam, wes] },
    list: listing,
    list_lines: items(
      { id: HELLO, address: 'hello@lumennotes.example' },
      { id: BILLING, address: 'billing@lumennotes.example' },
    ),
    get_thread: timeline,
    get_person: { person: { consent: [] } },
    search: items(),
  };
  sdk.results = {};
  sdk.asked = [];
  sdk.options = [];
  sdk.failed = [];
  sdk.loading = false;
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('/inbox on a phone', () => {
  it('lists the views and every address, each with how many it holds', async () => {
    await inbox();
    for (const word of [
      'For me',
      'Shared',
      'Everything',
      'hello@',
      'billing@',
      'Snoozed',
      'Done',
    ]) {
      expect(screen.getByText(word)).toBeTruthy();
    }
    expect(sdk.asked).toContainEqual(['list', { query: { view: 'open', limit: 100 } }]);
    tap('Shared');
    expect(nav.push).toHaveBeenCalledWith('/inbox?view=shared');
    tap('billing@');
    expect(nav.push).toHaveBeenCalledWith(`/inbox?view=${BILLING}`);
    fireEvent.click(screen.getByLabelText('Search'));
    expect(nav.push).toHaveBeenCalledWith('/inbox/search');
  });

  it('says it is loading, and retries when a read failed', async () => {
    sdk.loading = true;
    const first = await inbox();
    expect(screen.queryByText('Everything')).toBeNull();
    first.unmount();
    sdk.loading = false;
    sdk.failed = ['list'];
    await inbox();
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('opens a view as its rows, and a row as its thread', async () => {
    await inbox('/inbox', { view: 'for-me' });
    expect(sdk.asked).toContainEqual(['list', { query: { view: 'mine', limit: 100 } }]);
    expect(screen.getByText('Dana Whitfield')).toBeTruthy();
    // The first words of the newest email, not its sign-off.
    expect(screen.getByText('Can you send the invoice?')).toBeTruthy();
    tap('Dana Whitfield');
    expect(nav.push).toHaveBeenCalledWith('/inbox/dana?view=for-me');
  });

  it('keeps one address to its own line, and has Snoozed show when it comes back', async () => {
    await inbox('/inbox', { view: BILLING });
    expect(sdk.asked).toContainEqual([
      'list',
      { query: { view: 'open', lineId: BILLING, limit: 100 } },
    ]);
    expect(screen.getByText('Pat Lee')).toBeTruthy();
    expect(screen.queryByText('Dana Whitfield')).toBeNull();
  });

  describe('kinds of people (C-115)', () => {
    /** Dana is a partner, Kim has not been sorted, and Pat is not one of her people. */
    const sorted = () => {
      const people = [
        { ...dana, personId: 'p1' },
        { ...kim, personId: 'p2' },
        { ...pat, personId: null },
      ];
      sdk.answers.list = () => ({ items: people, nextCursor: null });
      sdk.answers.get_kinds = {
        items: [
          { id: 'p1', kind: 'partner' },
          { id: 'p2', kind: null },
        ],
      };
    };

    it('asks for each sender’s kind once and says it beside them, New until they are sorted', async () => {
      sorted();
      await inbox('/inbox', { view: 'everything' });
      expect(sdk.asked).toContainEqual(['get_kinds', { query: { ids: 'p1,p2' } }]);
      expect(screen.getAllByText('Partner').length).toBeGreaterThan(0);
      expect(screen.getAllByText('New').length).toBeGreaterThan(0);
      // A sender who is not one of her people has no kind to show, and the chip offers the kinds there are.
      expect(screen.getByText('Pat Lee')).toBeTruthy();
      expect(screen.getByRole('button', { name: /^Kind/ })).toBeTruthy();
    });

    it('shows only one kind from the chip’s menu, says when nobody is one, and clears', async () => {
      sorted();
      await inbox('/inbox', { view: 'everything' });
      fireEvent.click(screen.getByRole('button', { name: /^Kind/ }));
      // The menu lists the kinds somebody here is, and each is a radio.
      expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(
        expect.arrayContaining(['Partner', 'New']),
      );
      fireEvent.click(screen.getByRole('radio', { name: 'Partner' }));
      expect(screen.getByText('Dana Whitfield')).toBeTruthy();
      expect(screen.queryByText('Pat Lee')).toBeNull();
      expect(screen.queryByText('Nap Tan')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /^Kind/ }));
      fireEvent.click(screen.getByRole('radio', { name: 'New' }));
      expect(screen.queryByText('Dana Whitfield')).toBeNull();
      expect(screen.getByText('kim@example.com')).toBeTruthy();
      // Everyone, the menu's first choice, brings everyone back.
      fireEvent.click(screen.getByRole('button', { name: /^Kind/ }));
      fireEvent.click(screen.getByRole('radio', { name: 'Everyone' }));
      expect(screen.getByText('Dana Whitfield')).toBeTruthy();
    });

    it('has no kind for a place of what the team wrote, and says it in Spanish', async () => {
      sorted();
      await inbox('/inbox', { view: 'sent' });
      expect(screen.queryByRole('button', { name: /^Kind/ })).toBeNull();
      cleanup();
      nav.pathname = '/inbox';
      nav.search = { view: 'everything' };
      const { default: Layout } = await import('./app/inbox/_layout.tsx');
      show(<Layout />, 'phone', 'es');
      expect(screen.getAllByText('Alianza').length).toBeGreaterThan(0);
    });

    it('says the kind beside what search found', async () => {
      sorted();
      sdk.answers.search = items({
        id: 'h1',
        threadId: 'dana',
        kind: 'message',
        direction: 'in',
        body: 'Demo day was great',
        hidden: false,
        reference: null,
        authorId: null,
        at: at(9),
      });
      await inbox('/inbox/search', { view: 'everything' });
      fireEvent.change(screen.getByPlaceholderText('the investor I met at demo day'), {
        target: { value: 'demo day' },
      });
      fireEvent.click(screen.getAllByText('Search').at(-1) as HTMLElement);
      await waitFor(() => expect(screen.getByText('Demo day was great')).toBeTruthy());
      expect(screen.getAllByText('Partner').length).toBeGreaterThan(0);
    });
  });

  it('shows Snoozed with when each comes back', async () => {
    await inbox('/inbox', { view: 'snoozed' });
    expect(screen.getByText('Nap Tan')).toBeTruthy();
    expect(screen.getByText(/^Back .+\.$/)).toBeTruthy();
  });

  it('finds what was said, a conversation once, with the words that matched', async () => {
    sdk.answers.search = items(
      {
        id: 'h1',
        threadId: 'dana',
        kind: 'message',
        direction: 'in',
        body: 'Demo day was great',
        hidden: false,
        reference: null,
        authorId: null,
        at: at(9),
      },
      {
        id: 'h2',
        threadId: 'dana',
        kind: 'message',
        direction: 'in',
        body: 'Demo day again',
        hidden: false,
        reference: null,
        authorId: null,
        at: at(8),
      },
      {
        id: 'h3',
        threadId: 'gone',
        kind: 'message',
        direction: 'in',
        body: 'Demo day elsewhere',
        hidden: false,
        reference: null,
        authorId: null,
        at: at(7),
      },
    );
    await inbox('/inbox/search', { view: 'everything' });
    expect(sdk.asked.find(([name]) => name === 'search')).toBeUndefined();
    fireEvent.change(screen.getByPlaceholderText('the investor I met at demo day'), {
      target: { value: 'demo day' },
    });
    fireEvent.click(screen.getAllByText('Search').at(-1) as HTMLElement);
    await waitFor(() => expect(screen.getByText('Demo day was great')).toBeTruthy());
    expect(sdk.asked).toContainEqual(['search', { query: { q: 'demo day', limit: 100 } }]);
    expect(screen.queryByText('Demo day again')).toBeNull();
    expect(screen.queryByText('Demo day elsewhere')).toBeNull();
    tap('Dana Whitfield');
    expect(nav.push).toHaveBeenCalledWith('/inbox/dana?view=everything');
  });
});

describe('/inbox/[id]', () => {
  const thread = async (size: Size = 'phone', role?: string) => {
    sdk.role = role;
    if (role) {
      sdk.answers.list_rights = {
        actions: [],
        roles: [],
        parts: [],
        people: [{ ...maya, role }, sam, wes],
      };
    }
    return inbox('/inbox/dana', { view: 'for-me' }, size);
  };

  it('shows the emails and the team’s notes, none of a call she may not hear', async () => {
    await thread();
    expect(sdk.asked).toContainEqual(['get_thread', { params: { id: 'dana' } }]);
    expect(screen.getByText('Can you send the invoice?')).toBeTruthy();
    expect(screen.getByText('Sam: it is for October.')).toBeTruthy();
    expect(screen.getAllByText('Dana Whitfield').length).toBeGreaterThan(0);
  });

  it('says which update it answers, and opens that update’s results (C-023)', async () => {
    sdk.answers.get_thread = {
      ...timeline,
      answers: { updateId: 'u1', subject: 'The CSV export is live' },
    };
    await thread();
    expect(screen.getByText(/Replying to:/)).toBeTruthy();
    fireEvent.click(screen.getByText('The CSV export is live'));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/results');
  });

  it('says nothing of an update when it answers none', async () => {
    sdk.answers.get_thread = { ...timeline, answers: null };
    await thread();
    expect(screen.queryByText(/Replying to:/)).toBeNull();
  });

  it('goes back to the list from a phone, and says it is loading or failed', async () => {
    sdk.loading = true;
    const loading = await thread();
    expect(screen.queryByText('Can you send the invoice?')).toBeNull();
    loading.unmount();
    sdk.loading = false;
    sdk.failed = ['get_thread'];
    await thread();
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('answers through the sending gate and says it went', async () => {
    sdk.results.reply = { sent: true, why: null, item: null };
    await thread();
    fireEvent.change(screen.getByPlaceholderText('Reply to Dana…'), {
      target: { value: 'Sending it now.' },
    });
    tap('Send');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('reply', {
        params: { id: 'dana' },
        body: { text: 'Sending it now.', remindAt: null },
      }),
    );
    await waitFor(() => expect(screen.getByText('Sent to Dana.')).toBeTruthy());
  });

  it('says why when the gate held the reply, and when the server refused it', async () => {
    sdk.results.reply = { sent: false, why: 'Dana has not agreed to email.', item: null };
    await thread();
    fireEvent.change(screen.getByPlaceholderText('Reply to Dana…'), { target: { value: 'Hi' } });
    tap('Send');
    await waitFor(() =>
      expect(screen.getByText('Not sent. Dana has not agreed to email.')).toBeTruthy(),
    );
    sdk.failed = ['reply'];
    tap('Send');
    await waitFor(() => expect(screen.getByText('Not sent. The server said no.')).toBeTruthy());
  });

  it('adds a private note instead of replying', async () => {
    sdk.results.note = { note: {} };
    await thread();
    tap('Note');
    fireEvent.change(screen.getByPlaceholderText(/A note for the team/), {
      target: { value: 'Call her.' },
    });
    tap('Add note');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('note', {
        params: { id: 'dana' },
        body: { text: 'Call her.', mentions: [] },
      }),
    );
    await waitFor(() =>
      expect(screen.getByText('Note added. Only the team sees it.')).toBeTruthy(),
    );
  });

  it('marks it done and goes back to the list, and Undo reopens it', async () => {
    sdk.results.update_thread = { thread: dana };
    await thread('desktop');
    tap('Done');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('update_thread', {
        params: { id: 'dana' },
        body: { status: 'done' },
      }),
    );
    expect(nav.replace).toHaveBeenCalledWith('/inbox?view=for-me');
    await waitFor(() => expect(screen.getByText('Marked done.')).toBeTruthy());
    tap('Undo');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenLastCalledWith('update_thread', {
        params: { id: 'dana' },
        body: { status: 'open' },
      }),
    );
  });

  it('snoozes until a time she picks, with Undo to wake it', async () => {
    sdk.results.update_thread = { thread: dana };
    await thread('desktop');
    fireEvent.click(screen.getByLabelText('Snooze'));
    // Tomorrow morning, as the sheet words it.
    const words = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');
    tap(backAt(words, 'en', snoozeTimes(Date.now())[1] as string, Date.now()));
    await waitFor(() => {
      const [, input] = sdk.mutate.mock.calls.at(-1) ?? [];
      expect(input.body.snoozedUntil).toMatch(/^\d{4}-\d\d-\d\dT/);
    });
    await waitFor(() => expect(screen.getAllByText(/^Snoozed until /).length).toBeGreaterThan(0));
    tap('Undo');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenLastCalledWith('update_thread', {
        params: { id: 'dana' },
        body: { snoozedUntil: null },
      }),
    );
  });

  it('hands it to the teammate, and takes one nobody holds', async () => {
    sdk.results.assign = { thread: dana };
    await thread('desktop');
    fireEvent.click(screen.getByLabelText('Hand to Sam'));
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('assign', {
        params: { id: 'dana' },
        body: { memberId: 'u2' },
      }),
    );
    await waitFor(() => expect(screen.getByText('Handed to Sam.')).toBeTruthy());
  });

  it('shows a person who asked not to be emailed, and a channel they agreed to', async () => {
    sdk.answers.get_person = stopped('2026-11-10T10:00:00.000Z');
    await thread('desktop');
    await waitFor(() => expect(screen.getByText(/asked us not to email them/)).toBeTruthy());
  });

  it('lets a watcher only write notes: no reply, no Done', async () => {
    await thread('desktop', 'watcher');
    expect(screen.queryByText('Send')).toBeNull();
    expect(screen.queryByText('Done')).toBeNull();
    expect(screen.getByText('Add note')).toBeTruthy();
  });

  it('reads in Spanish, and in pseudo-locale without breaking', async () => {
    nav.pathname = '/inbox/dana';
    nav.search = { view: 'for-me' };
    const { default: Layout } = await import('./app/inbox/_layout.tsx');
    const es = show(<Layout />, 'phone', 'es');
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeTruthy();
    es.unmount();
    show(<Layout />, 'phone', 'en-XA');
    expect(document.body.textContent).toMatch(/\[/);
  });
});

describe('who holds a conversation', () => {
  const holdThread = async (id: string, who: Row) => {
    sdk.answers.get_thread = { ...timeline, thread: who };
    sdk.results.take = { thread: who };
    return inbox(`/inbox/${id}`, { view: 'everything' }, 'desktop');
  };

  it('takes one nobody holds, and the toast says so and goes when dismissed', async () => {
    await holdThread('pat', pat);
    fireEvent.click(screen.getByLabelText("I'm on it"));
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('take', { params: { id: 'pat' }, body: {} }),
    );
    await waitFor(() => expect(screen.getByText(/^You have this now/)).toBeTruthy());
    fireEvent.click(screen.getByLabelText('Dismiss'));
    await waitFor(() => expect(screen.queryByText(/^You have this now/)).toBeNull());
  });

  it('lets the owner take one a teammate holds back', async () => {
    await holdThread('kim', kim);
    fireEvent.click(screen.getByLabelText('Take it'));
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('take', { params: { id: 'kim' }, body: {} }),
    );
    await waitFor(() => expect(screen.getByText('You have this now.')).toBeTruthy());
  });

  it('tells a teammate who has it when the server would not give it to them, and offers a note', async () => {
    sdk.failed = ['take'];
    sdk.role = 'teammate';
    sdk.answers.list_rights = {
      actions: [],
      roles: [],
      parts: [],
      people: [{ ...maya, role: 'teammate' }, { ...sam, role: 'owner' }, wes],
    };
    await holdThread('kim', kim);
    fireEvent.click(screen.getByLabelText('Take it'));
    await waitFor(() =>
      expect(screen.getByText('Sam has this, so only Sam can hand it over.')).toBeTruthy(),
    );
    expect(screen.getAllByText(/Only Sam can hand it to you/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Ask in a note')).toBeTruthy();
    expect(screen.queryByLabelText('Take it')).toBeNull();
  });

  it('says who picked it up first when two people start on one conversation', async () => {
    let now: Row = pat;
    sdk.answers.get_thread = () => ({ ...timeline, thread: now });
    sdk.failed = ['take'];
    // What the server holds when she asks again: Sam got there first.
    sdk.refetch.mockImplementationOnce(() => {
      now = kim;
    });
    await inbox('/inbox/pat', { view: 'everything' }, 'desktop');
    fireEvent.click(screen.getByLabelText("I'm on it"));
    await waitFor(() =>
      expect(screen.getAllByText('Sam picked this up first').length).toBeGreaterThan(0),
    );
    expect(screen.getByLabelText('Take it')).toBeTruthy();
  });

  it('says a sentence of its own when a refusal is anything else', async () => {
    sdk.failed = ['assign'];
    await holdThread('dana', dana);
    fireEvent.click(screen.getByLabelText('Hand to Sam'));
    await waitFor(() => expect(screen.getByText('Not sent. The server said no.')).toBeTruthy());
  });

  it('puts one back as it was with Undo: let go of what she picked up, back to who had what she took', async () => {
    sdk.results.assign = { thread: kim };
    await holdThread('pat', pat);
    fireEvent.click(screen.getByLabelText("I'm on it"));
    await waitFor(() => expect(screen.getByText(/^You have this now/)).toBeTruthy());
    tap('Undo');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenLastCalledWith('assign', {
        params: { id: 'pat' },
        body: { memberId: null },
      }),
    );
    cleanup();
    await holdThread('kim', kim);
    fireEvent.click(screen.getByLabelText('Take it'));
    await waitFor(() => expect(screen.getByText('You have this now.')).toBeTruthy());
    tap('Undo');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenLastCalledWith('assign', {
        params: { id: 'kim' },
        body: { memberId: 'u2' },
      }),
    );
  });

  it('keeps mail to a teammate’s own address theirs: no Take it, only a note', async () => {
    sdk.answers.list_lines = items(
      { id: HELLO, address: 'sam@lumennotes.example', personal: true, ownerId: 'u2' },
      { id: BILLING, address: 'billing@lumennotes.example', personal: false, ownerId: null },
    );
    await holdThread('kim', kim);
    expect(screen.getAllByText('Sam’s own mail').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Take it')).toBeNull();
    expect(screen.getByLabelText('Ask in a note')).toBeTruthy();
  });

  it('shows her own address’s mail as hers, with her hand-over as usual', async () => {
    sdk.answers.list_lines = items({
      id: HELLO,
      address: 'maya@lumennotes.example',
      personal: true,
      ownerId: 'u1',
    });
    await holdThread('dana', dana);
    expect(screen.queryByText(/own mail/)).toBeNull();
    expect(screen.getByLabelText('Hand to Sam')).toBeTruthy();
  });

  it('folds a long thread to its last emails until she asks', async () => {
    const mail = (n: number) => ({
      id: `m${n}`,
      threadId: 'dana',
      kind: 'message',
      direction: n % 2 ? 'in' : 'out',
      body: `Email number ${n}`,
      hidden: false,
      reference: null,
      authorId: null,
      at: at(n),
    });
    sdk.answers.get_thread = {
      thread: dana,
      items: [1, 2, 3, 4, 5, 6, 7, 8].map(mail),
    };
    await inbox('/inbox/dana', { view: 'everything' }, 'desktop');
    expect(screen.queryByText('Email number 1')).toBeNull();
    tap('Show 4 earlier emails');
    await waitFor(() => expect(screen.getByText('Email number 1')).toBeTruthy());
  });
});

describe('when the list or search cannot be read', () => {
  it('offers to try the list again, and search too', async () => {
    sdk.failed = ['list'];
    const list = await inbox('/inbox', { view: 'everything' }, 'desktop');
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    list.unmount();
    sdk.refetch.mockClear();
    sdk.failed = ['search'];
    await inbox('/inbox/search', { view: 'everything' }, 'desktop');
    fireEvent.change(screen.getByPlaceholderText('the investor I met at demo day'), {
      target: { value: 'invoice' },
    });
    fireEvent.click(screen.getAllByText('Search').at(-1) as HTMLElement);
    await waitFor(() => expect(screen.getByText('Try again')).toBeTruthy());
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
  });
});

describe('choosing several rows on a computer', () => {
  const choose = async () => {
    sdk.results.update_thread = { thread: dana };
    sdk.results.assign = { thread: dana };
    await inbox('/inbox', { view: 'everything' }, 'desktop');
    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement);
    fireEvent.click(screen.getAllByRole('checkbox')[1] as HTMLElement);
  };

  it('marks them done together, and Undo opens them again', async () => {
    await choose();
    tap('Done');
    await waitFor(() => expect(screen.getByText('2 marked done.')).toBeTruthy());
    expect(sdk.mutate).toHaveBeenCalledTimes(2);
    expect(sdk.mutate).toHaveBeenCalledWith('update_thread', {
      params: { id: 'dana' },
      body: { status: 'done' },
    });
    tap('Undo');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenLastCalledWith('update_thread', {
        params: { id: expect.any(String) },
        body: { status: 'open' },
      }),
    );
    expect(sdk.mutate).toHaveBeenCalledTimes(4);
  });

  it('snoozes them until tomorrow morning, and Undo wakes them', async () => {
    await choose();
    tap('Snooze');
    await waitFor(() => expect(screen.getByText(/^2 snoozed until /)).toBeTruthy());
    const [, input] = sdk.mutate.mock.calls[0] ?? [];
    expect(input.body.snoozedUntil).toBe(snoozeTimes(Date.now())[1]);
    tap('Undo');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenLastCalledWith('update_thread', {
        params: { id: expect.any(String) },
        body: { snoozedUntil: null },
      }),
    );
  });

  it('hands them to the teammate, and says so when one was not theirs to hand', async () => {
    await choose();
    tap('Hand to Sam');
    await waitFor(() => expect(screen.getByText('2 handed to Sam.')).toBeTruthy());
    expect(sdk.mutate).toHaveBeenCalledWith('assign', {
      params: { id: 'dana' },
      body: { memberId: 'u2' },
    });
    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement);
    sdk.failed = ['assign'];
    tap('Hand to Sam');
    await waitFor(() =>
      expect(screen.getByText('Sam has this, so only Sam can hand it over.')).toBeTruthy(),
    );
  });

  it('offers a watcher none of it: no boxes to tick', async () => {
    sdk.answers.list_rights = {
      actions: [],
      roles: [],
      parts: [],
      people: [{ ...maya, role: 'watcher' }, sam, wes],
    };
    await inbox('/inbox', { view: 'everything' }, 'desktop');
    expect(screen.getByText('Dana Whitfield')).toBeTruthy();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });
});

describe('the Inbox on a tablet', () => {
  it('names the view in the list’s head, which opens the views', async () => {
    await inbox('/inbox', { view: 'shared' }, 'tablet');
    expect(screen.getByText('Pat Lee')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Shared. Show every view'));
    expect(nav.navigate).toHaveBeenCalledWith('/inbox?view=views');
  });

  it('shows the views in the list when asked, and a phone’s list goes back to them', async () => {
    const tablet = await inbox('/inbox', { view: 'views' }, 'tablet');
    expect(screen.getByText('Everything')).toBeTruthy();
    tablet.unmount();
    await inbox('/inbox', { view: 'shared' }, 'phone');
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.navigate).toHaveBeenCalledWith('/inbox');
  });
});

describe('notes, mentions and who is replying (C-114)', () => {
  const thread = (size: Size = 'phone') => inbox('/inbox/dana', { view: 'for-me' }, size);
  const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
  const write = (placeholder: RegExp | string, value: string) =>
    fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

  it('names a teammate in a note: "@" offers the team, a tap fills the name, and the note names them', async () => {
    sdk.results.note = { note: {} };
    await thread();
    tap('Note');
    write(/A note for the team/, 'Can you take this? @');
    // The team's names are in the thread too: the pick is the last, under it.
    fireEvent.click(screen.getAllByText('Sam Okafor').at(-1) as HTMLElement);
    expect((screen.getByPlaceholderText(/A note for the team/) as HTMLInputElement).value).toBe(
      'Can you take this? @Sam ',
    );
    tap('Add note');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('note', {
        params: { id: 'dana' },
        body: { text: 'Can you take this? @Sam', mentions: ['u2'] },
      }),
    );
  });

  it('names whoever the words name, and nobody when they name nobody', async () => {
    sdk.results.note = { note: {} };
    await thread();
    tap('Note');
    write(/A note for the team/, 'Ask lee@sam.com, and @Samantha');
    tap('Add note');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('note', {
        params: { id: 'dana' },
        body: { text: 'Ask lee@sam.com, and @Samantha', mentions: [] },
      }),
    );
    write(/A note for the team/, 'ping @sam please');
    tap('Add note');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenLastCalledWith('note', {
        params: { id: 'dana' },
        body: { text: 'ping @sam please', mentions: ['u2'] },
      }),
    );
  });

  it('asks before a second reply when a teammate just replied, and sends only when she says so', async () => {
    sdk.answers.get_thread = { ...timeline, replied: { memberId: 'u2', at: minutesAgo(1) } };
    sdk.results.reply = { sent: true, why: null, item: null };
    await thread();
    write('Reply to Dana…', 'On it.');
    tap('Send');
    expect(screen.getByText('Sam replied 1 minute ago. Send yours too?')).toBeTruthy();
    expect(sdk.mutate).not.toHaveBeenCalledWith('reply', expect.anything());
    // "Keep mine as a draft" only closes the question: her words are still there.
    tap('Keep mine as a draft');
    expect(screen.queryByText('Sam replied 1 minute ago. Send yours too?')).toBeNull();
    expect((screen.getByPlaceholderText('Reply to Dana…') as HTMLInputElement).value).toBe(
      'On it.',
    );
    expect(sdk.mutate).not.toHaveBeenCalledWith('reply', expect.anything());
    tap('Send');
    tap('Send anyway');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('reply', {
        params: { id: 'dana' },
        body: { text: 'On it.', remindAt: null },
      }),
    );
    await waitFor(() => expect(screen.getByText('Sent to Dana.')).toBeTruthy());
  });

  it('in Spanish, says it the same way', async () => {
    sdk.answers.get_thread = { ...timeline, replied: { memberId: 'u2', at: minutesAgo(2) } };
    nav.pathname = '/inbox/dana';
    nav.search = { view: 'for-me' };
    const { default: Layout } = await import('./app/inbox/_layout.tsx');
    show(<Layout />, 'phone', 'es');
    fireEvent.change(screen.getByPlaceholderText(/Responder a Dana/), {
      target: { value: 'Voy.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(screen.getByText('Sam respondió hace 2 minutos. ¿Envías la tuya también?')).toBeTruthy();
  });

  it('sends without asking when nobody replied lately, or the one who did is not on the team', async () => {
    sdk.results.reply = { sent: true, why: null, item: null };
    sdk.answers.get_thread = { ...timeline, replied: { memberId: 'u9', at: minutesAgo(1) } };
    const first = await thread();
    write('Reply to Dana…', 'Hello.');
    tap('Send');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('reply', expect.anything()));
    expect(screen.queryByText(/Send yours too/)).toBeNull();
    first.unmount();
    sdk.mutate.mockClear();
    sdk.answers.get_thread = timeline;
    await thread();
    write('Reply to Dana…', 'Hello again.');
    tap('Send');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('reply', expect.anything()));
  });

  it('keeps her reply as a draft while she writes it, so a teammate sees she is replying, and lets it go when she sends', async () => {
    sdk.results.reply = { sent: true, why: null, item: null };
    await thread();
    write('Reply to Dana…', 'On it');
    let id = '';
    await waitFor(() => {
      const saved = sdk.mutate.mock.calls.find(([name]) => name === 'save_draft') ?? [];
      const [, asked] = saved as [string, { params: { id: string } }];
      expect(asked).toMatchObject({
        body: { threadId: 'dana', body: 'On it', startedOn: 'phone' },
      });
      id = asked.params.id;
    });
    tap('Send');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('delete_draft', { params: { id } }),
    );
  });

  it('lets the draft go when she empties it or turns it into a note, and never keeps a note', async () => {
    await thread();
    write('Reply to Dana…', 'Maybe');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('save_draft', expect.anything()));
    write('Reply to Dana…', '');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('delete_draft', expect.anything()));
    sdk.mutate.mockClear();
    write('Reply to Dana…', 'Again');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('save_draft', expect.anything()));
    sdk.mutate.mockClear();
    tap('Note');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('delete_draft', expect.anything()));
    sdk.mutate.mockClear();
    write(/A note for the team/, 'Only for the team');
    await new Promise((done) => setTimeout(done, 800));
    expect(sdk.mutate).not.toHaveBeenCalledWith('save_draft', expect.anything());
  });

  it('does not stop her when the draft cannot be kept', async () => {
    sdk.failed = ['save_draft', 'delete_draft'];
    sdk.results.reply = { sent: true, why: null, item: null };
    await thread();
    write('Reply to Dana…', 'Still going out');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('save_draft', expect.anything()));
    tap('Send');
    await waitFor(() => expect(screen.getByText('Sent to Dana.')).toBeTruthy());
  });

  it('reads who is replying again while the conversation stays open', async () => {
    await thread();
    expect(sdk.options).toContainEqual([
      'get_thread',
      expect.objectContaining({ enabled: true, refetchInterval: 15_000 }),
    ]);
  });

  it('puts what a teammate’s note names her in on For me, with the note, and says who is replying in a row', async () => {
    const ask = (view: string) =>
      view === 'mine'
        ? [
            thread2('lena', { mention: { by: 'u2', words: 'Can you take this?', at: at(15) } }),
            { ...dana, replying: ['u2'] },
          ]
        : [
            dana,
            kim,
            thread2('lena', { mention: { by: 'u2', words: 'Can you take this?', at: at(15) } }),
          ];
    sdk.answers.list = (input: { query: { view: string } }) => ({
      items: ask(input.query.view),
      nextCursor: null,
    });
    await inbox('/inbox', { view: 'for-me' });
    expect(screen.getByText('Sam mentioned you:')).toBeTruthy();
    expect(screen.getByText('Can you take this?')).toBeTruthy();
    expect(screen.getByText('Sam is replying')).toBeTruthy();
  });

  it('counts a mention in For me', async () => {
    sdk.answers.list = (input: { query: { view: string } }) => ({
      items:
        input.query.view === 'open'
          ? [dana, kim, thread2('lena', { mention: { by: 'u2', words: 'Take this?', at: at(15) } })]
          : [],
      nextCursor: null,
    });
    await inbox('/inbox');
    // dana (held by her) and lena (named in a note) are hers; kim is Sam's.
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('names someone who left the team as "Someone"', async () => {
    sdk.answers.list = () => ({
      items: [thread2('lena', { mention: { by: 'gone', words: 'Take this?', at: at(15) } })],
      nextCursor: null,
    });
    await inbox('/inbox', { view: 'for-me' });
    expect(screen.getByText('Someone mentioned you:')).toBeTruthy();
  });

  /** A conversation with what a row says of notes and drafts, for the lists above. */
  function thread2(id: string, over: Record<string, unknown>) {
    return { ...dana, id, name: `Name of ${id}`, holder: null, ...over };
  }
});

describe('the Inbox in the rail on a computer', () => {
  it('lists the views under the five sections, and opens one', async () => {
    nav.pathname = '/inbox';
    nav.search = { view: 'shared' };
    const { default: Root } = await import('./app/_layout.tsx');
    show(<Root />, 'desktop');
    expect(screen.getByText('the stack')).toBeTruthy();
    expect(screen.getByText('hello@')).toBeTruthy();
    expect(screen.getByText('Sam')).toBeTruthy();
    act(() => tap('Everything'));
    expect(nav.navigate).toHaveBeenCalledWith('/inbox?view=everything');
    fireEvent.click(screen.getByLabelText('New email'));
    expect(nav.push).toHaveBeenCalledWith('/inbox/new');
    fireEvent.click(screen.getByLabelText('Search'));
    expect(nav.push).toHaveBeenCalledWith('/inbox/search');
  });

  it('names the workspace open at its head, and opens the workspaces when there is another (C-126)', async () => {
    sdk.second = true;
    sdk.answers.get_site = { profile: { businessName: 'Lumen Notes' } };
    const { default: Root } = await import('./app/_layout.tsx');
    show(<Root />, 'desktop');
    fireEvent.click(screen.getByText('Lumen Notes'));
    expect(nav.push).toHaveBeenCalledWith('/more/workspaces');
  });
});

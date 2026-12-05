// Mail that reads well (C-112): the approved views, wired to what `conversations` kept of each email.
// The shell and the API client are doubles; what a mail shows, what a tap asks of the API and where a
// link goes is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { type Size, SizeProvider } from './screens/size.tsx';
import { filled } from './test-thread.ts';

const nav = vi.hoisted(() => ({
  pathname: '/inbox/lee',
  search: { view: 'for-me' } as Record<string, string>,
  push: vi.fn(),
  navigate: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  results: {} as Record<string, unknown>,
  failed: [] as string[],
  asked: [] as [string, unknown][],
  mutate: vi.fn(),
  refetch: vi.fn(),
  opened: [] as string[],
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
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [{ id: 'a1', displayId: 'W-1', role: 'owner', isPrimary: true }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean },
  ) => {
    const on = options?.enabled !== false;
    if (on) sdk.asked.push([route.name, input]);
    const answer = sdk.answers[route.name];
    return {
      data: on
        ? filled(route.name, typeof answer === 'function' ? answer(input) : answer)
        : undefined,
      isPending: false,
      isError: false,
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
vi.mock('./screens/open-link.ts', () => ({ openLink: (url: string) => sdk.opened.push(url) }));

const maya = { userId: 'u1', name: 'Maya Ortiz', role: 'owner' };
const sam = { userId: 'u2', name: 'Sam Okafor', role: 'teammate' };
const at = (hour: number) => `2026-11-20T${String(hour).padStart(2, '0')}:00:00.000Z`;
const lee = {
  id: 'lee',
  lineId: 'line-hello',
  lineAddress: 'hello@lumennotes.example',
  peer: 'news@smallteams.example',
  personId: null,
  name: null,
  status: 'open',
  snoozedUntil: null,
  holder: null,
  last: { body: 'Issue 48', direction: 'in', at: at(13) },
  spam: false,
  showImages: false,
  createdAt: at(12),
};
const item = (id: string, over: object = {}) => ({
  id,
  threadId: 'lee',
  kind: 'message',
  direction: 'in',
  body: 'Issue 48',
  hidden: false,
  reference: null,
  authorId: null,
  mail: null,
  at: at(13),
  ...over,
});
const newsletter = {
  blocks: [
    { kind: 'heading', id: 'b0', text: 'How small teams price their plans' },
    { kind: 'para', id: 'b1', text: 'We looked at 40 small software companies.' },
    { kind: 'image', id: 'b2', alt: 'A chart of seat prices' },
    {
      kind: 'link',
      id: 'b3',
      text: 'Read the whole issue',
      address: 'smallteams.example/issues/48',
      href: 'https://smallteams.example/issues/48?utm_source=x',
    },
  ],
};
const open = (thread: object, ...items: object[]) => {
  sdk.answers.get_thread = { thread, items };
};

function show(ui: ReactNode, size: Size, locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const thread = async (size: Size = 'desktop', locale: 'en' | 'es' | 'en-XA' = 'en') => {
  const { default: Layout } = await import('./app/inbox/_layout.tsx');
  return show(<Layout />, size, locale);
};

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
  nav.pathname = '/inbox/lee';
  nav.search = { view: 'for-me' };
  sdk.answers = {
    list_rights: { actions: [], roles: [], parts: [], people: [maya, sam] },
    list: { items: [], nextCursor: null },
    list_lines: {
      items: [{ id: 'line-hello', address: 'hello@lumennotes.example' }],
      nextCursor: null,
    },
    get_person: { person: { consent: [] } },
    search: { items: [], nextCursor: null },
  };
  sdk.results = {};
  sdk.failed = [];
  sdk.asked = [];
  sdk.opened = [];
  open(lee, item('m1', { mail: newsletter }));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('pictures that wait', () => {
  it('draws a cleaned mail in her type, with a link showing where it really goes', async () => {
    await thread();
    expect(screen.getByText('How small teams price their plans')).toBeTruthy();
    expect(screen.getByText('We looked at 40 small software companies.')).toBeTruthy();
    expect(screen.getByText('smallteams.example/issues/48')).toBeTruthy();
    expect(
      screen.getByText("Pictures are off for this sender, so they can't tell you opened it."),
    ).toBeTruthy();
  });

  it('shows this mail’s pictures on a tap, and asks nothing of the server', async () => {
    await thread();
    tap('Show images');
    expect(
      screen.queryByText("Pictures are off for this sender, so they can't tell you opened it."),
    ).toBeNull();
    expect(screen.getByText('A chart of seat prices')).toBeTruthy();
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('says it is off in one line above the mail on a phone', async () => {
    await thread('phone');
    expect(screen.getByText('Pictures are off')).toBeTruthy();
  });

  it('remembers "Always show from this sender" on the conversation, and says so', async () => {
    sdk.results.show_images = { thread: { ...lee, showImages: true } };
    await thread();
    tap('Always show from this sender');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('show_images', { params: { id: 'lee' }, body: {} }),
    );
    await waitFor(() =>
      expect(
        screen.getByText('Pictures from news@smallteams.example will always show.'),
      ).toBeTruthy(),
    );
  });

  it('shows them at once once the conversation says so, or the team has written to the sender', async () => {
    open({ ...lee, showImages: true }, item('m1', { mail: newsletter }));
    const first = await thread();
    expect(screen.queryByText('Show images')).toBeNull();
    expect(screen.getByText('A chart of seat prices')).toBeTruthy();
    first.unmount();
    open(lee, item('m0', { direction: 'out', body: 'Hello' }), item('m1', { mail: newsletter }));
    await thread();
    expect(screen.queryByText('Show images')).toBeNull();
  });

  it('says a refusal in a toast when "Always show" cannot be saved', async () => {
    sdk.failed = ['show_images'];
    await thread();
    tap('Always show from this sender');
    await waitFor(() => expect(screen.getByText(/The server said no\./)).toBeTruthy());
  });
});

describe('history, a long mail, files and links', () => {
  it('folds the history a reply repeats, and opens and closes it', async () => {
    open(
      lee,
      item('m1', {
        mail: {
          blocks: [{ kind: 'para', id: 'b0', text: 'Thursday works.' }],
          quoted: 'On Mon, Dana wrote:\n\nCan we meet?',
        },
      }),
    );
    await thread();
    expect(screen.queryByText(/Can we meet\?/)).toBeNull();
    tap('Show earlier');
    expect(screen.getByText(/Can we meet\?/)).toBeTruthy();
    tap('Hide earlier');
    expect(screen.queryByText(/Can we meet\?/)).toBeNull();
  });

  it('says a forwarded mail is forwarded', async () => {
    open(
      lee,
      item('m1', {
        mail: {
          blocks: [{ kind: 'para', id: 'b0', text: 'FYI' }],
          quoted: 'From: Dana',
          forwarded: true,
        },
      }),
    );
    await thread();
    expect(screen.getByText('Show the forwarded email')).toBeTruthy();
  });

  it('shows the start of a mail too long to show whole, until she asks for all of it', async () => {
    const blocks = Array.from({ length: 45 }, (_, i) => ({
      kind: 'para',
      id: `b${i}`,
      text: `Line ${i}`,
    }));
    open(lee, item('m1', { mail: { blocks } }));
    await thread();
    expect(screen.getByText('Line 39')).toBeTruthy();
    expect(screen.queryByText('Line 40')).toBeNull();
    tap('Show the whole message');
    expect(screen.getByText('Line 44')).toBeTruthy();
    expect(screen.queryByText('Show the whole message')).toBeNull();
  });

  it('lists the files with their kind and size in her language, and opens a PDF in the viewer', async () => {
    open(
      lee,
      item('m1', {
        mail: {
          blocks: [{ kind: 'para', id: 'b0', text: 'Attached.' }],
          files: [
            { id: 'f0', name: 'Agreement.pdf', kind: 'pdf', bytes: 248 * 1024 },
            { id: 'f1', name: 'Schedule.xlsx', kind: 'sheet', bytes: 1.5 * 1024 * 1024 },
            { id: 'f2', name: 'notes.docx', kind: 'file', bytes: 2048 },
          ],
        },
      }),
    );
    await thread();
    expect(screen.getByText('PDF · 248 kB')).toBeTruthy();
    expect(screen.getByText('Spreadsheet · 1.5 MB')).toBeTruthy();
    expect(screen.getByText('File · 2 kB')).toBeTruthy();
    tap('Open');
    await waitFor(() => expect(screen.getAllByText('Agreement.pdf').length).toBeGreaterThan(1));
    expect(screen.getByText('First page')).toBeTruthy();
    // A file that is saved, not opened, opens nothing.
    fireEvent.click(screen.getAllByText('Save')[0] as HTMLElement);
    expect(screen.queryByText('First page')).not.toBeNull();
  });

  it('closes the viewer', async () => {
    open(
      lee,
      item('m1', {
        mail: {
          blocks: [],
          files: [{ id: 'f0', name: 'Photo.png', kind: 'image', bytes: 1024 }],
        },
      }),
    );
    await thread();
    tap('Open');
    await waitFor(() => expect(screen.getAllByText('Photo.png').length).toBeGreaterThan(1));
    fireEvent.click(screen.getAllByLabelText('Close')[0] as HTMLElement);
    await waitFor(() => expect(screen.getAllByText('Photo.png')).toHaveLength(1));
  });

  it('opens a link at the address it shows, and nothing else', async () => {
    await thread();
    tap('Read the whole issue');
    expect(sdk.opened).toEqual(['https://smallteams.example/issues/48?utm_source=x']);
    // Whatever got into a block that is not a web address is not opened.
    sdk.opened = [];
    cleanup();
    open(
      lee,
      item('m1', {
        mail: {
          blocks: [
            { kind: 'link', id: 'b0', text: 'Bad', address: 'x', href: 'javascript:alert(1)' },
          ],
        },
      }),
    );
    await thread();
    tap('Bad');
    expect(sdk.opened).toEqual([]);
  });

  it('says plainly when the sender could not be confirmed', async () => {
    open(
      lee,
      item('m1', {
        mail: {
          blocks: [{ kind: 'para', id: 'b0', text: 'Pay now' }],
          unconfirmed: 'paypal.example',
        },
      }),
    );
    await thread();
    expect(
      screen.getByText(
        "We couldn't confirm this came from paypal.example. Be careful with its links.",
      ),
    ).toBeTruthy();
  });

  it('reads in Spanish and in pseudo-locale', async () => {
    const spanish = await thread('desktop', 'es');
    expect(screen.queryByText('Show images')).toBeNull();
    expect(screen.getByText('Mostrar imágenes')).toBeTruthy();
    spanish.unmount();
    await thread('desktop', 'en-XA');
    expect(screen.queryByText('Show images')).toBeNull();
  });
});

describe('Spam', () => {
  it('says a conversation is in Spam, offers no composer, and moves it back with "Not spam"', async () => {
    sdk.results.not_spam = { thread: { ...lee, spam: false } };
    open({ ...lee, spam: true }, item('m1', { body: 'Buy now' }));
    await thread();
    expect(screen.getByText('This is in Spam')).toBeTruthy();
    expect(screen.queryByPlaceholderText(/Reply to/)).toBeNull();
    tap('Not spam');
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('not_spam', { params: { id: 'lee' }, body: {} }),
    );
    await waitFor(() => expect(screen.getByText(/Moved back\./)).toBeTruthy());
  });

  it('says a refusal and stays in Spam', async () => {
    sdk.failed = ['not_spam'];
    open({ ...lee, spam: true }, item('m1', { body: 'Buy now' }));
    await thread();
    tap('Not spam');
    await waitFor(() => expect(screen.getByText(/The server said no\./)).toBeTruthy());
    expect(screen.getByText('This is in Spam')).toBeTruthy();
  });

  it('has a Spam place with how many it holds, which asks for the spam view', async () => {
    nav.pathname = '/inbox';
    nav.search = {};
    sdk.answers.list = (input: { query: { view: string } }) => ({
      items:
        input.query.view === 'spam'
          ? [
              { ...lee, spam: true },
              { ...lee, id: 'x2', spam: true },
            ]
          : [],
      nextCursor: null,
    });
    await thread('phone');
    const count = screen.getAllByText('2');
    expect(count.length).toBeGreaterThan(0);
    tap('Spam');
    expect(nav.push).toHaveBeenCalledWith('/inbox?view=spam');
    expect(sdk.asked).toContainEqual(['list', { query: { view: 'spam', limit: 100 } }]);
  });

  it('lists what is in Spam when its place is open', async () => {
    nav.pathname = '/inbox';
    nav.search = { view: 'spam' };
    sdk.answers.list = (input: { query: { view: string } }) => ({
      items: input.query.view === 'spam' ? [{ ...lee, spam: true }] : [],
      nextCursor: null,
    });
    await thread('phone');
    expect(sdk.asked).toContainEqual(['list', { query: { view: 'spam', limit: 100 } }]);
  });
});

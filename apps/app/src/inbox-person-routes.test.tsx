// The person beside a thread at 1440 (C-145): under About, their page's Recent and Agreed to, from
// the same reads their page makes. The shell, the API client and the window are doubles; what the
// route asks, what the panel says and where its rows go is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';
import { filled } from './test-thread.ts';

const nav = vi.hoisted(() => ({
  pathname: '/inbox/dana',
  search: {} as Record<string, string>,
  push: vi.fn(),
  navigate: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  asked: [] as [string, unknown][],
}));

vi.mock('react-native', async (actual) => ({
  ...(await actual<typeof import('react-native')>()),
  // A founder's laptop: the person sits beside the thread from 1440 px.
  useWindowDimensions: () => ({ width: 1440, height: 900, scale: 1, fontScale: 1 }),
}));
vi.mock('expo-router', () => ({
  router: nav,
  usePathname: () => nav.pathname,
  useGlobalSearchParams: () => nav.search,
  Slot: () => null,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useAccountSwitch: () => ({ accountId: 'a1', setAccountId: () => true }),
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
      refetch: vi.fn(),
    };
  },
  useAction: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('./shell.ts', () => ({
  PrototypeFonts: ({ children }: { children: ReactNode }) => children,
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('./fonts.ts', () => ({ useThemeFonts: () => true }));

const HELLO = 'line-hello';
const IMPORTED = '2026-11-15T15:10:00.000Z';
const at = (hour: number) => `2026-11-20T${String(hour).padStart(2, '0')}:00:00.000Z`;
/** One of Dana's conversations (or someone else's), its newest words at an hour. */
const talk = (id: string, hour: number, personId: string | null = 'p1') => ({
  id,
  lineId: HELLO,
  lineAddress: 'hello@lumennotes.example',
  peer: 'dana@example.com',
  personId,
  name: 'Dana Whitfield',
  status: 'open',
  snoozedUntil: null,
  holder: null,
  last: { body: `Words of ${id}`, direction: 'in', at: at(hour) },
  createdAt: at(hour - 1),
});
const dana = talk('dana', 14);
const older = [talk('invoice', 11), talk('setup', 10), talk('hello', 9)];
const someoneElse = talk('kim', 15, 'p2');
const timeline = {
  thread: dana,
  items: [
    {
      id: 'i1',
      threadId: 'dana',
      kind: 'message',
      direction: 'in',
      body: 'Words of dana',
      hidden: false,
      reference: null,
      authorId: null,
      at: at(14),
    },
  ],
};
const send = {
  id: 's1',
  personId: 'p1',
  template: { id: 't1', name: 'Password reset' },
  to: 'Dana Whitfield',
  from: 'hello@lumennotes.example',
  subject: 'Reset your password',
  body: 'Hi Dana, here is your link.',
  status: 'sent',
  why: '',
  balance: false,
  messageId: null,
  at: at(12),
};
const cell = (channel: string, state: string, source: string | null = null) => ({
  channel,
  state,
  source,
  evidence: source ? 'beta-users.csv' : null,
  at: source ? IMPORTED : null,
});
const topic = (key: string, email: ReturnType<typeof cell>) => ({
  key,
  name: null,
  about: null,
  starter: true,
  agreed: 0,
  askable: 0,
  from: 'none',
  at: null,
  channels: [email, cell('text', 'unknown')],
});
/** Dana's record and grid: a yes to the newsletter and updates from the import, offers unasked. */
const said = (email = cell('email', 'agreed', 'import'), grid = email) => ({
  person: { id: 'p1', kind: null, consent: [email, cell('text', 'unknown')] },
  topics: [
    topic('newsletter', grid),
    topic('updates', grid),
    topic('offers', cell('email', 'unknown')),
  ],
  mergeWith: null,
  undo: null,
});
const items = (...rows: object[]) => ({ items: rows, nextCursor: null });
/** The inbox's newest hundred, which their Recent reads; the list pane's own view stays empty. */
const everything =
  (...rows: object[]) =>
  (input: { query: { view: string } }) =>
    input.query.view === 'all' ? items(...rows) : items();

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="desktop">{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const open = async (locale: 'en' | 'es' = 'en') => {
  const { default: Layout } = await import('./app/inbox/_layout.tsx');
  return show(<Layout />, locale);
};

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
  nav.pathname = '/inbox/dana';
  nav.search = {};
  sdk.asked = [];
  sdk.answers = {
    list_rights: {
      actions: [],
      roles: [],
      parts: [],
      people: [{ userId: 'u1', name: 'Maya Ortiz', role: 'owner' }],
    },
    list: everything(dana, ...older, someoneElse),
    list_lines: items({ id: HELLO, address: 'hello@lumennotes.example' }),
    get_thread: timeline,
    get_person: said(),
    list_product_sends: items(send),
    search: items(),
  };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('the person beside a thread at 1440 (C-145)', () => {
  it('lists their newest three as their page does, the open one marked, and her product’s send', async () => {
    await open();
    // The same reads as their page: the inbox's newest hundred and her product's sends to them.
    expect(sdk.asked).toContainEqual([
      'list_product_sends',
      { query: { limit: 50, person: 'p1' } },
    ]);
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getAllByText('Words of dana').length).toBeGreaterThan(0);
    expect(screen.getByText('Reset your password')).toBeTruthy();
    expect(screen.getByText('Words of invoice')).toBeTruthy();
    // Only three: the oldest waits behind See all, and someone else's never shows.
    expect(screen.queryByText('Words of setup')).toBeNull();
    expect(screen.queryByText('Words of kim')).toBeNull();
    expect(screen.getAllByText(/ · open now$/)).toHaveLength(1);
    expect(screen.getAllByText(/ · from your product$/)).toHaveLength(1);
  });

  it('opens a conversation in the inbox, her product’s send in Sent, and See all their page', async () => {
    await open();
    fireEvent.click(screen.getByText('Words of invoice'));
    expect(nav.push).toHaveBeenCalledWith('/inbox/invoice?view=for-me');
    fireEvent.click(screen.getByText('Reset your password'));
    expect(nav.push).toHaveBeenCalledWith('/inbox/product-s1?view=sent');
    // Four conversations; the send is no conversation, so it is not counted.
    fireEvent.click(screen.getByText('See all 4'));
    expect(nav.push).toHaveBeenCalledWith('/people/p1');
  });

  it('opens nothing again from the conversation already open', async () => {
    await open();
    const marked = screen.getByText(/ · open now$/);
    fireEvent.click(marked);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('offers no See all when the rows show every conversation', async () => {
    sdk.answers.list = everything(dana, someoneElse);
    sdk.answers.list_product_sends = items();
    await open();
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.queryByText(/^See all/)).toBeNull();
  });

  it('lists each topic they said yes to by email, with where and when', async () => {
    await open();
    expect(screen.getByText('Agreed to')).toBeTruthy();
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.getByText('Product updates')).toBeTruthy();
    expect(screen.getAllByText('Your import · Nov 15')).toHaveLength(2);
    // Unasked is nothing said.
    expect(screen.queryByText('Offers')).toBeNull();
  });

  it('shows the stop alone once they asked us to stop', async () => {
    const stop = { ...cell('email', 'stopped', 'reply'), evidence: null };
    sdk.answers.get_person = said(stop, cell('email', 'agreed', 'import'));
    await open();
    // About says it, and Agreed to says only the stop.
    expect(screen.getAllByText('Asked us to stop')).toHaveLength(2);
    expect(screen.queryByText('Newsletter')).toBeNull();
    expect(screen.queryByText('Product updates')).toBeNull();
  });

  it('shows the stop alone when every topic is stopped by email', async () => {
    const stop = cell('email', 'stopped', 'page');
    const record = said();
    sdk.answers.get_person = {
      ...record,
      topics: record.topics.map((x) => ({ ...x, channels: [stop, cell('text', 'unknown')] })),
    };
    await open();
    // Their record still says Agreed under About; Agreed to says the stop alone.
    expect(screen.getAllByText('Asked us to stop')).toHaveLength(1);
    expect(screen.queryByText('Newsletter')).toBeNull();
  });

  it('says nothing under About before they wrote or answered', async () => {
    sdk.answers.list = everything(someoneElse);
    sdk.answers.list_product_sends = items();
    sdk.answers.get_person = said(cell('email', 'unknown'));
    await open();
    expect(screen.queryByText('Recent')).toBeNull();
    expect(screen.queryByText('Agreed to')).toBeNull();
  });

  it('says it in Spanish', async () => {
    await open('es');
    expect(screen.getByText('Boletín')).toBeTruthy();
    expect(screen.getByText('Ver las 4')).toBeTruthy();
  });
});

// The AI's sort and draft (C-022), wired to what `conversations` and `contacts` say of each mail: the sort
// tag on the rows, and on a thread the sort, its questions, its draft and what she does with them. The
// shell and the API client are doubles; what shows, what each tap asks of the API and what it never asks
// (a send) is tested.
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
  options: [] as [string, { refetchInterval?: unknown }][],
  role: undefined as string | undefined,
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
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [{ id: 'a1', displayId: 'W-1', role: sdk.role ?? 'owner', isPrimary: true }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean; refetchInterval?: unknown },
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

const maya = { userId: 'u1', name: 'Maya Ortiz', role: 'owner' };
const sam = { userId: 'u2', name: 'Sam Okafor', role: 'teammate' };
const at = (hour: number) => `2026-11-20T${String(hour).padStart(2, '0')}:00:00.000Z`;
const row = (id: string, over: object = {}) => ({
  id,
  lineId: 'line-hello',
  lineAddress: 'hello@lumennotes.example',
  peer: `${id}@example.com`,
  personId: 'p1',
  name: `${id[0]?.toUpperCase()}${id.slice(1)} Park`,
  status: 'open',
  snoozedUntil: null,
  holder: null,
  last: { body: `Words from ${id}`, direction: 'in', at: at(13) },
  spam: false,
  showImages: false,
  createdAt: at(12),
  ...over,
});
const item = (over: object = {}) => ({
  id: 'm1',
  threadId: 'lee',
  kind: 'message',
  direction: 'in',
  body: 'Can two of us share one notebook?',
  hidden: false,
  reference: null,
  authorId: null,
  mail: null,
  at: at(13),
  ...over,
});
const sort = (over: object = {}) => ({
  kind: 'sales-lead',
  sure: 'high',
  why: 'Asks about plans.',
  filed: false,
  costMicros: 1500,
  drafted: true,
  dial: { kind: 'sales-lead', setting: 'suggest' },
  ...over,
});
const draft = (over: object = {}) => ({
  id: 'd1',
  state: 'ready',
  body: 'Hi Lee, yes: on the team plan two of you can share one notebook.',
  sure: 'high',
  why: 'From Sharing help',
  followUp: false,
  remembered: false,
  ...over,
});
const says = (over: object = {}) => ({
  status: 'on',
  sort: sort(),
  forMate: null,
  draft: draft(),
  remember: true,
  ...over,
});
const ask = (name: string) => sdk.mutate.mock.calls.filter(([n]) => n === name);
const draftAction = (action: string) => [
  ['answer_draft', { params: { id: 'lee' }, body: { action } }],
];
const forAnswer = (answer: string) => [['answer_for', { params: { id: 'lee' }, body: { answer } }]];

function show(ui: ReactNode, size: Size, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const inbox = async (size: Size = 'desktop', locale: 'en' | 'es' = 'en') => {
  const { default: Layout } = await import('./app/inbox/_layout.tsx');
  return show(<Layout />, size, locale);
};
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
const reply = () => screen.getByPlaceholderText('Reply to Lee…') as HTMLTextAreaElement;

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
  nav.pathname = '/inbox/lee';
  nav.search = { view: 'for-me' };
  sdk.role = undefined;
  sdk.answers = {
    list_rights: { actions: [], roles: [], parts: [], people: [maya, sam] },
    list: { items: [row('lee')], nextCursor: null },
    list_lines: {
      items: [{ id: 'line-hello', address: 'hello@lumennotes.example' }],
      nextCursor: null,
    },
    get_person: { person: { consent: [], kind: 'customer', suggestion: null } },
    get_thread: { thread: row('lee'), items: [item()] },
    get_ai: says(),
    list_ai: { items: [] },
    search: { items: [], nextCursor: null },
  };
  sdk.results = {};
  sdk.failed = [];
  sdk.asked = [];
  sdk.options = [];
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('the sort on the rows', () => {
  beforeEach(() => {
    nav.pathname = '/inbox';
  });

  it('asks once for the rows read, and says each sort beside its row', async () => {
    sdk.answers.list = { items: [row('lee'), row('ana'), row('kim')], nextCursor: null };
    sdk.answers.list_ai = {
      items: [
        { id: 'lee', kind: 'sales-lead', sure: 'high', filed: false, forYou: false },
        { id: 'ana', kind: 'billing', sure: 'low', filed: false, forYou: false },
        { id: 'kim', kind: 'support', sure: 'high', filed: false, forYou: true },
      ],
    };
    await inbox();
    expect(sdk.asked).toContainEqual(['list_ai', { query: { ids: 'lee,ana,kim' } }]);
    expect(screen.getByText(/Sales lead/)).toBeTruthy();
    expect(screen.getByText(/Not sure/)).toBeTruthy();
    expect(screen.getByText(/For you\?/)).toBeTruthy();
  });

  it('says what it filed, apart from what the provider filed', async () => {
    sdk.answers.list_ai = {
      items: [{ id: 'lee', kind: 'spam', sure: 'high', filed: true, forYou: false }],
    };
    await inbox();
    expect(screen.getByText(/Filed: spam/)).toBeTruthy();
  });

  it('reads as it always did while the AI is off, and asks nothing for what she wrote', async () => {
    await inbox();
    expect(screen.queryByText(/Sales lead/)).toBeNull();
    cleanup();
    sdk.asked = [];
    nav.pathname = '/inbox/sent';
    await inbox();
    expect(sdk.asked.find(([name]) => name === 'list_ai')).toBeUndefined();
  });
});

describe('the AI on a thread', () => {
  it('says the sort and the draft with where it came from', async () => {
    await inbox();
    expect(screen.getByText('Draft from the AI')).toBeTruthy();
    expect(screen.getByText(/two of you can share one notebook/)).toBeTruthy();
    expect(screen.getByText('Sales lead')).toBeTruthy();
    expect(sdk.asked).toContainEqual(['get_ai', { params: { id: 'lee' } }]);
  });

  it('says what it cost as the cent it is under, in her language', async () => {
    await inbox();
    tap('Why');
    expect(
      screen.getByText(
        'Asks about plans. Sorting it and writing the draft cost under $0.01, from your balance.',
      ),
    ).toBeTruthy();
    tap('Hide');
    expect(screen.queryByText(/cost under/)).toBeNull();
  });

  it('reads again every few seconds while a draft is on its way, and not otherwise', async () => {
    sdk.answers.get_ai = says({ status: 'drafting', draft: null });
    await inbox();
    expect(screen.getByText('Writing a draft…')).toBeTruthy();
    const poll = sdk.options.find(([name]) => name === 'get_ai')?.[1].refetchInterval as (q: {
      state: { data?: { status: string } };
    }) => unknown;
    expect(poll({ state: { data: { status: 'drafting' } } })).toBe(4000);
    expect(poll({ state: { data: { status: 'on' } } })).toBe(false);
  });

  it('puts the draft in her reply on "Use this draft", and only her own Send sends it', async () => {
    sdk.results.answer_draft = says({ draft: draft({ state: 'used' }) });
    await inbox();
    tap('Use this draft');
    await waitFor(() => expect(reply().value).toMatch(/^Hi Lee, yes: on the team plan/));
    expect(ask('answer_draft')).toEqual(draftAction('use'));
    expect(ask('reply')).toHaveLength(0);
    expect(ask('write')).toHaveLength(0);
  });

  it('keeps what she had written, and Undo takes the draft back out', async () => {
    sdk.results.answer_draft = says();
    await inbox();
    fireEvent.change(reply(), { target: { value: 'One moment.' } });
    tap('Use this draft');
    await waitFor(() => expect(reply().value).toMatch(/^One moment\.\n\nHi Lee/));
    sdk.answers.get_ai = says({ draft: draft({ state: 'used' }) });
    cleanup();
    await inbox();
    // A fresh screen has nothing typed, so Undo only tells the server.
    tap('Undo');
    await waitFor(() => expect(ask('answer_draft')).toContainEqual(draftAction('unuse')[0]));
  });

  it('makes the words hers on "Edit first": in her reply, and the card put away', async () => {
    await inbox();
    tap('Edit first');
    await waitFor(() => expect(reply().value).toMatch(/^Hi Lee/));
    await waitFor(() => expect(ask('answer_draft')).toEqual(draftAction('away')));
    expect(ask('reply')).toHaveLength(0);
  });

  it('puts the draft away on its cross', async () => {
    await inbox();
    fireEvent.click(screen.getByLabelText('Put the draft away'));
    await waitFor(() => expect(ask('answer_draft')).toEqual(draftAction('away')));
  });

  it('leaves a mail it was not sure of to her: "Write it yourself"', async () => {
    sdk.answers.get_ai = says({
      sort: sort({ sure: 'low' }),
      draft: draft({ state: 'unsure', body: '', sure: 'low', why: '' }),
    });
    await inbox();
    tap('Write it yourself');
    await waitFor(() => expect(ask('answer_draft')).toEqual(draftAction('away')));
  });

  it('says why angry mail waits for her Send', async () => {
    sdk.answers.get_ai = says({ sort: sort({ kind: 'angry' }) });
    await inbox();
    expect(screen.getByText(/Angry mail never goes to Lee without you/)).toBeTruthy();
  });

  it('says a teammate answered first, with Put it away', async () => {
    sdk.answers.get_thread = {
      thread: row('lee'),
      items: [item(), item({ id: 'm2', direction: 'out', authorId: 'u2', at: at(14) })],
      replied: { memberId: 'u2', at: new Date(Date.now() - 60_000).toISOString() },
    };
    await inbox();
    expect(screen.getByText('Sam answered Lee 1 minute ago.')).toBeTruthy();
    tap('Put it away');
    await waitFor(() => expect(ask('answer_draft')).toEqual(draftAction('away')));
  });

  it('offers "Remember this answer" once her Send went from the draft, and keeps it once', async () => {
    sdk.answers.get_ai = says({ draft: draft({ state: 'sent' }) });
    await inbox();
    tap('Remember this answer');
    await waitFor(() => expect(ask('answer_draft')).toEqual(draftAction('remember')));
    cleanup();
    sdk.answers.get_ai = says({ draft: draft({ state: 'sent', remembered: true }) });
    await inbox();
    expect(screen.queryByText('Remember this answer')).toBeNull();
  });

  it('asks "For Sam?" with what each answer does, and Yes tells the server', async () => {
    sdk.answers.get_ai = says({ forMate: { memberId: 'u2', why: 'Sam answered Lee before.' } });
    await inbox();
    expect(screen.getByText('For Sam?')).toBeTruthy();
    tap('Yes');
    await waitFor(() => expect(ask('answer_for')).toEqual(forAnswer('yes')));
  });

  it('asks "For you?", and No leaves it in Shared', async () => {
    sdk.answers.get_ai = says({ forMate: { memberId: 'u1', why: 'You answered Lee before.' } });
    await inbox();
    expect(screen.getByText('For you?')).toBeTruthy();
    tap('No');
    await waitFor(() => expect(ask('answer_for')).toEqual(forAnswer('no')));
  });

  it('reads again, and says nothing, when someone held the mail meanwhile', async () => {
    sdk.answers.get_ai = says({ forMate: { memberId: 'u1', why: 'You answered Lee before.' } });
    sdk.failed = ['answer_for'];
    await inbox();
    tap('Yes');
    await waitFor(() => expect(sdk.refetch).toHaveBeenCalled());
    expect(screen.queryByText('The server said no.')).toBeNull();
  });

  it('shows a phone the question in the holder bar’s place, and "No, I’m on it" takes it', async () => {
    sdk.answers.get_ai = says({ forMate: { memberId: 'u2', why: 'Sam answered Lee before.' } });
    await inbox('phone');
    tap("No, I'm on it");
    await waitFor(() => expect(ask('answer_for')).toEqual(forAnswer('no')));
  });

  describe('a kind for a new person', () => {
    beforeEach(() => {
      sdk.answers.get_person = {
        person: {
          consent: [],
          kind: null,
          suggestion: { kind: 'candidate', why: 'She sent a portfolio.', at: at(13) },
        },
      };
      sdk.answers.get_ai = says({ sort: sort({ kind: 'candidate' }) });
    });

    it('asks it as a question, and Yes sets it', async () => {
      await inbox();
      expect(screen.getByText('Make Lee a Candidate?')).toBeTruthy();
      tap('Yes');
      await waitFor(() =>
        expect(ask('set_kind')).toEqual([
          ['set_kind', { params: { id: 'p1' }, body: { kind: 'candidate' } }],
        ]),
      );
    });

    it('No throws the suggestion away and sets nothing', async () => {
      await inbox();
      tap('No');
      await waitFor(() =>
        expect(ask('dismiss_kind_suggestion')).toEqual([
          ['dismiss_kind_suggestion', { params: { id: 'p1' } }],
        ]),
      );
      expect(ask('set_kind')).toHaveLength(0);
    });

    it('does not ask about someone who already has a kind', async () => {
      sdk.answers.get_person = {
        person: {
          consent: [],
          kind: 'customer',
          suggestion: { kind: 'candidate', why: 'x', at: at(13) },
        },
      };
      await inbox();
      expect(screen.queryByText('Make Lee a Candidate?')).toBeNull();
    });
  });

  it('puts a filed mail back', async () => {
    sdk.answers.get_ai = says({ sort: sort({ kind: 'notification', filed: true }), draft: null });
    await inbox();
    tap('Put it back');
    await waitFor(() =>
      expect(ask('unfile')).toEqual([['unfile', { params: { id: 'lee' }, body: {} }]]),
    );
  });

  it('says it is off until it knows her business, and Teach it opens what Reach knows', async () => {
    sdk.answers.get_ai = { status: 'off', sort: null, forMate: null, draft: null, remember: false };
    await inbox();
    tap('Teach it');
    expect(nav.push).toHaveBeenCalledWith('/more/brain');
  });

  it('says a draft did not come, and Try again asks for it', async () => {
    sdk.answers.get_ai = says({ status: 'failed', draft: null });
    await inbox();
    tap('Try again');
    await waitFor(() =>
      expect(ask('retry_ai')).toEqual([['retry_ai', { params: { id: 'lee' }, body: {} }]]),
    );
  });

  it('shows a watcher nothing of it, and asks nothing', async () => {
    sdk.role = 'watcher';
    sdk.answers.list_rights = {
      actions: [],
      roles: [],
      parts: [],
      people: [{ ...maya, role: 'watcher' }, sam],
    };
    await inbox();
    expect(screen.queryByText('Draft from the AI')).toBeNull();
    expect(sdk.asked.find(([name]) => name === 'get_ai')).toBeUndefined();
  });

  describe('the dial (C-075)', () => {
    const on = (setting: string, over: object = {}) => {
      sdk.answers.get_ai = says({
        sort: sort({ dial: { kind: 'sales-lead', setting } }),
        ...over,
      });
    };

    it('says which dial the mail follows under the sort’s why, and See the dial opens it', async () => {
      on('suggest');
      await inbox();
      expect(screen.queryByText('The dial for Sales leads: Suggest.')).toBeNull();
      tap('Why');
      expect(screen.getByText('The dial for Sales leads: Suggest.')).toBeTruthy();
      tap('See the dial');
      expect(nav.push).toHaveBeenCalledWith({
        pathname: '/more/ai',
        params: { open: 'sales-lead' },
      });
    });

    it('names the flag’s dial when the sort flagged the mail, and opens that one', async () => {
      sdk.answers.get_ai = says({
        sort: sort({ kind: 'support', dial: { kind: 'legal', setting: 'suggest' } }),
      });
      await inbox();
      tap('Why');
      expect(screen.getByText('The dial for Legal: Suggest.')).toBeTruthy();
      tap('See the dial');
      expect(nav.push).toHaveBeenCalledWith({ pathname: '/more/ai', params: { open: 'legal' } });
    });

    it('on Ask first the card’s one action sends it as hers: use it, then her reply', async () => {
      on('ask');
      sdk.results.answer_draft = says({ draft: draft({ state: 'used' }) });
      sdk.results.reply = { sent: true, why: null, item: item({ direction: 'out', id: 'm2' }) };
      await inbox();
      expect(screen.queryByText('Use this draft')).toBeNull();
      tap('Send to Lee');
      await waitFor(() => expect(ask('reply')).toHaveLength(1));
      expect(ask('answer_draft')).toEqual(draftAction('use'));
      expect(ask('reply')[0]).toEqual([
        'reply',
        {
          params: { id: 'lee' },
          body: {
            text: 'Hi Lee, yes: on the team plan two of you can share one notebook.',
            remindAt: null,
          },
        },
      ]);
      // Only her tap sent it, and not as a written email.
      expect(ask('write')).toHaveLength(0);
    });

    it('says why nothing went when the gate held it, and the draft stays hers to try again', async () => {
      on('ask');
      sdk.results.reply = { sent: false, why: 'Lee asked to stop emails.', item: null };
      await inbox();
      tap('Send to Lee');
      await waitFor(() => expect(screen.getByText(/Lee asked to stop emails/)).toBeTruthy());
    });

    it('does not offer Send on Suggest, or on a draft she is told is not a draft', async () => {
      on('suggest');
      await inbox();
      expect(screen.queryByText('Send to Lee')).toBeNull();
      expect(screen.getByText('Use this draft')).toBeTruthy();
      cleanup();
      on('ask', { draft: draft({ state: 'unsure', body: '', sure: 'low', why: '' }) });
      await inbox();
      expect(screen.queryByText('Send to Lee')).toBeNull();
      tap('Write it yourself');
    });

    it('on Off says why there is no draft, and holds nothing back from her to see', async () => {
      on('off', { draft: null });
      await inbox();
      // It had drafted: Off puts that draft aside, and the line says so (HOME-12).
      expect(screen.getByText('Its dial is Off, so a draft is put aside.')).toBeTruthy();
      expect(screen.queryByText('Draft from the AI')).toBeNull();
      tap('See the dial');
      expect(nav.push).toHaveBeenCalledWith({
        pathname: '/more/ai',
        params: { open: 'sales-lead' },
      });
    });

    it('does not offer to keep an answer when that dial is Off', async () => {
      sdk.answers.get_ai = says({ draft: draft({ state: 'sent' }), remember: false });
      await inbox();
      expect(screen.queryByText('Remember this answer')).toBeNull();
      expect(screen.getByText("Sent from the AI's draft.")).toBeTruthy();
    });
  });

  it('says it in Spanish', async () => {
    await inbox('desktop', 'es');
    expect(screen.queryByText('Draft from the AI')).toBeNull();
    expect(screen.getByText(es['app.ai.draft.title'])).toBeTruthy();
    expect(screen.getByText(es['app.ai.draft.use'])).toBeTruthy();
  });
});

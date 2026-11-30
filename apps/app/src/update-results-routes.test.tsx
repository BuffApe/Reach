// The update's results and the pause on bounces (C-016): the approved views, wired to what `flows` answers. The shell,
// the API client and the router are doubles; what the screens ask, what they say and where each tap leads is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  canGoBack: vi.fn(() => true),
  search: {} as Record<string, string>,
  /** What Write to us opened: a mail to Reach's support (C-130). */
  opened: [] as string[],
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  asked: {} as Record<string, unknown>,
  mutated: [] as { route: string; input: unknown }[],
  pending: [] as string[],
  errored: [] as string[],
  reset: vi.fn(),
}));

vi.mock('./screens/open-page.ts', () => ({ openPage: (url: string) => nav.opened.push(url) }));
vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
  Redirect: ({ href }: { href: string }) => <span>redirected to {href}</span>,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({ user: { name: 'Maya Torres', email: 'maya@example.com' } }),
}));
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
    mutate: (input: unknown) => {
      sdk.mutated.push({ route: route.name, input });
    },
    isPending: sdk.pending.includes(route.name),
    isError: sdk.errored.includes(route.name),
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
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
/** The row of a list under "The people behind each number": its label also names a figure above it. */
const row = (label: string) => fireEvent.click(screen.getAllByText(label).at(-1) as HTMLElement);

const paused = {
  by: 'rule',
  since: '2026-11-22T14:00:00.000Z',
  updateId: 'u1',
  sent: 287,
  bounced: 43,
  complained: 5,
  rule: { bouncedN: 5, bouncedPer: 100, complaintsN: 1, complaintsPer: 1000 },
  stopped: 48,
  flows: ['Welcome new people'],
  // Nothing she approved waits: Resume lets only her flow go on.
  waiting: null,
};
/** What `flows` says of an update the next day: 287 went, 281 got there, 142 opened it, 6 bounced. */
const results = (over: object = {}) => ({
  subject: 'The CSV export is live',
  sent: 287,
  sentAt: '2026-11-19T15:00:00.000Z',
  delivered: 281,
  opened: 142,
  clicked: 36,
  bounced: 6,
  complained: 0,
  replied: 4,
  spentCents: 4,
  updatedAt: '2026-11-22T14:00:00.000Z',
  paused: null,
  ...over,
});
const people = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Person ${i}` }));

beforeEach(() => {
  sdk.answers = {
    get_update_results: results(),
    get_update: { update: { id: 'u1', lineId: 'l1' } },
    list_lines: {
      items: [{ id: 'l1', kind: 'email', address: 'hello@lumennotes.example' }],
      nextCursor: null,
    },
  };
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  sdk.mutated = [];
  sdk.pending = [];
  sdk.errored = [];
  nav.search = { id: 'u1' };
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const page = async () => (await import('./app/flows/send/[id]/results/index.tsx')).default;
const peoplePage = async () => (await import('./app/flows/send/[id]/results/[kind].tsx')).default;

describe('The results', () => {
  it('say how it went the next day: who it went to, the figures, what it cost, and where replies are', async () => {
    const Results = await page();
    show(<Results />);
    expect(sdk.asked.get_update_results).toEqual({ params: { id: 'u1' } });
    expect(screen.getByText('The CSV export is live')).toBeTruthy();
    expect(screen.getByText('Sent Nov 19, 2026 · 287 people')).toBeTruthy();
    expect(screen.getByText(/Updated Nov 22, 2026/)).toBeTruthy();
    expect(screen.getAllByText('281').length).toBeGreaterThan(0);
    expect(screen.getAllByText('142').length).toBeGreaterThan(0);
    expect(screen.getByText('$0.04')).toBeTruthy();
    expect(
      screen.getByText(
        'Replies to hello@lumennotes.example land in your inbox, each linked to this update. An unsubscribe or a stop is honored at once.',
      ),
    ).toBeTruthy();
    // Nothing is paused: no banner, and nothing to resume.
    expect(screen.queryByText('Sending is paused')).toBeNull();
    expect(screen.queryByText('Resume sending')).toBeNull();
  });

  describe('and its replies (C-023)', () => {
    const replies = [
      {
        id: 'r1',
        name: 'Priya Nair',
        kind: 'conversation',
        words: 'Does the export keep my tags?',
        at: '2026-11-19T15:40:00.000Z',
        threadId: 'thread-priya',
      },
      {
        id: 'r2',
        name: 'jon@example.com',
        kind: 'unsubscribe',
        words: 'Please unsubscribe me.',
        at: '2026-11-19T16:05:00.000Z',
        threadId: null,
      },
      {
        id: 'r3',
        name: 'Theo Park',
        kind: 'stop',
        words: 'STOP',
        at: '2026-11-20T13:10:00.000Z',
        threadId: null,
      },
    ];

    it('name each reply with its words and what it was taken as, in place of the list of people', async () => {
      sdk.answers = { ...sdk.answers, get_update_replies: { replies } };
      const Results = await page();
      show(<Results />);
      expect(sdk.asked.get_update_replies).toEqual({ params: { id: 'u1' } });
      expect(screen.getByText('Priya Nair')).toBeTruthy();
      expect(screen.getByText('“Does the export keep my tags?”')).toBeTruthy();
      expect(screen.getByText('A conversation in your inbox')).toBeTruthy();
      expect(screen.getByText('Unsubscribed at once')).toBeTruthy();
      expect(screen.getByText('Stopped at once')).toBeTruthy();
      // The replies are named, so the count's own list of people is not offered too.
      expect(screen.queryByText('They arrive in maya@example.com')).toBeNull();
    });

    it('open the conversation a reply became, and nothing for an unsubscribe or a stop', async () => {
      sdk.answers = { ...sdk.answers, get_update_replies: { replies } };
      const Results = await page();
      show(<Results />);
      tap('Priya Nair');
      expect(nav.push).toHaveBeenLastCalledWith('/inbox/thread-priya?view=for-me');
      nav.push.mockClear();
      tap('Theo Park');
      tap('jon@example.com');
      expect(nav.push).not.toHaveBeenCalled();
    });

    it('say them in Spanish', async () => {
      sdk.answers = { ...sdk.answers, get_update_replies: { replies } };
      const Results = await page();
      show(<Results />, 'es');
      expect(screen.getByText('Una conversación en tu bandeja')).toBeTruthy();
    });
  });

  it('open each count to the people behind it, and leave out a count with nobody in it', async () => {
    const Results = await page();
    show(<Results />);
    row('Opened');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/results/opened');
    row('Clicked');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/results/clicked');
    row('Replies');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/results/replied');
    expect(screen.getByText('They arrive in maya@example.com')).toBeTruthy();
    row('Bounced');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/results/bounced');
    // Nobody marked it as spam, so that list is not offered.
    expect(screen.queryByText('Marked as spam')).toBeNull();
  });

  it('say sending is paused and why, with the numbers, who it stopped and what waits, and resume it', async () => {
    sdk.answers = {
      ...sdk.answers,
      get_update_results: results({ bounced: 43, complained: 5, replied: 2, paused }),
    };
    const Results = await page();
    show(<Results />);
    expect(screen.getAllByText('Sending is paused').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Sending paused because/)[0]?.textContent).toBe(
      'Sending paused because 43 of 287 bounced (it pauses above 5 in 100) and 5 marked it as spam (above 1 in 1,000). Reach has stopped emailing those 48 addresses, so Resume won\'t send to them. Receipts, sign-in codes and password resets still go. Updates, and your flow "Welcome new people", wait.',
    );
    // The spam list is there now, and both lists say what Reach did.
    expect(screen.getAllByText('Reach has stopped emailing them').length).toBeGreaterThanOrEqual(2);
    row('Marked as spam');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/results/complained');
    // Resume asks first (SEND-02): with no update waiting, only the flow carries on.
    tap('Resume sending');
    expect(sdk.mutated).toEqual([]);
    expect(screen.getByText('No update is waiting; 1 flow carries on.')).toBeTruthy();
    expect(
      screen.getByText(
        'Reach still skips the 48 addresses that bounced or marked an email as spam.',
      ),
    ).toBeTruthy();
    tap('Resume 1 flow');
    expect(sdk.mutated).toEqual([{ route: 'resume_sending', input: { body: {} } }]);
  });

  it('name what Resume lets go: the update, to how many people, the most it takes, and the flows after (SEND-02)', async () => {
    const waiting = {
      subject: 'Search finds words in your notes',
      updates: 1,
      people: 239,
      atMostCents: 3,
    };
    const flows = ['Welcome new people', 'Trial ending', 'Newsletter'];
    sdk.answers = {
      ...sdk.answers,
      get_update_results: results({ paused: { ...paused, flows, waiting } }),
    };
    const Results = await page();
    const first = show(<Results />);
    tap('Resume sending');
    expect(
      screen.getByText(
        '“Search finds words in your notes” goes to 239 people, at most $0.03. Then 3 flows carry on.',
      ),
    ).toBeTruthy();
    tap('Keep it paused');
    expect(sdk.mutated).toEqual([]);
    tap('Resume sending');
    tap('Resume and send to 239 people');
    expect(sdk.mutated).toEqual([{ route: 'resume_sending', input: { body: {} } }]);
    first.unmount();
    // Two updates, and no flow after them; one person; in Spanish too.
    sdk.mutated = [];
    sdk.answers = {
      ...sdk.answers,
      get_update_results: results({
        paused: {
          ...paused,
          flows: [],
          stopped: 1,
          waiting: { ...waiting, updates: 2, people: 1 },
        },
      }),
    };
    const two = show(<Results />);
    tap('Resume sending');
    expect(
      screen.getByText(
        '“Search finds words in your notes” and 1 more update go to 1 person, at most $0.03.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText('Reach still skips the address that bounced or marked an email as spam.'),
    ).toBeTruthy();
    expect(screen.getByText('Resume and send to 1 person')).toBeTruthy();
    two.unmount();
    sdk.answers = {
      ...sdk.answers,
      get_update_results: results({
        paused: { ...paused, flows: [], stopped: 0, waiting: { ...waiting, updates: 3 } },
      }),
    };
    const many = show(<Results />, 'es');
    tap('Reanudar los envíos');
    expect(
      screen.getByText(
        '“Search finds words in your notes” y 2 actualizaciones más salen a 239 personas, como mucho 0,03 US$.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Reach sigue omitiendo/)).toBeNull();
    many.unmount();
    sdk.answers = {
      ...sdk.answers,
      get_update_results: results({ paused: { ...paused, flows: [], waiting: null } }),
    };
    show(<Results />);
    tap('Resume sending');
    expect(screen.getByText('Nothing is waiting to go.')).toBeTruthy();
    expect(screen.getAllByText('Resume sending')).toHaveLength(2);
  });

  it("say Reach's team paused it, with no numbers and no Resume, and Write to us opens a mail (C-130)", async () => {
    nav.opened.length = 0;
    sdk.answers = {
      ...sdk.answers,
      get_update_results: results({
        bounced: 4,
        paused: {
          by: 'reach',
          since: '2026-11-22T14:00:00.000Z',
          flows: ['Welcome new people'],
          support: 'support@buffape.com',
        },
      }),
    };
    const Results = await page();
    show(<Results />);
    expect(screen.getAllByText('Reach’s team paused your sending').length).toBeGreaterThan(0);
    // What still goes, in the console's one sentence, two lines at 390 (CONSOLE-04).
    expect(
      screen.getAllByText('Texts, replies to one person, receipts and sign-in codes still go.')
        .length,
    ).toBeGreaterThan(0);
    // Nobody here is blamed: not the rule, and not the numbers.
    expect(document.body.textContent).not.toMatch(/it pauses above|marked it as spam \(above/);
    // Resume is not offered for it; Write to us takes its place.
    expect(screen.queryByText('Resume sending')).toBeNull();
    tap('Write to us');
    expect(nav.opened).toEqual(['mailto:support@buffape.com']);
    expect(sdk.mutated).toEqual([]);
  });

  it("don't resume twice while it is resuming, and say so in Spanish", async () => {
    sdk.answers = { ...sdk.answers, get_update_results: results({ paused }) };
    sdk.pending = ['resume_sending'];
    const Results = await page();
    show(<Results />, 'es');
    tap('Reanudar los envíos');
    tap('Reanudar 1 flujo');
    expect(sdk.mutated).toEqual([]);
  });

  it('wait for the numbers, say when they cannot be read, and read them again', async () => {
    sdk.loading = true;
    sdk.answers = {};
    const Results = await page();
    const first = show(<Results />);
    expect(screen.queryByText('Sent Nov 19, 2026 · 287 people')).toBeNull();
    first.unmount();
    sdk.loading = false;
    sdk.failed = ['get_update_results'];
    show(<Results />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    expect(sdk.reset).toHaveBeenCalled();
  });

  it('go back to where she came from, or to the card', async () => {
    const Results = await page();
    show(<Results />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalled();
    cleanup();
    nav.canGoBack.mockReturnValue(false);
    show(<Results />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/flows/send/u1/card');
  });

  it('say nothing about when it went for an update that has sent nothing yet', async () => {
    sdk.answers = {
      ...sdk.answers,
      get_update_results: results({ sent: 0, sentAt: null, updatedAt: null, spentCents: 0 }),
    };
    const Results = await page();
    show(<Results />);
    expect(screen.queryByText(/Sent Nov/)).toBeNull();
    expect(screen.queryByText(/Updated Nov/)).toBeNull();
  });
});

describe('The people behind a count', () => {
  it('names them, with why, and opens one', async () => {
    nav.search = { id: 'u1', kind: 'bounced' };
    sdk.answers = { get_update_result_people: { total: 8, people: people(8) } };
    const People = await peoplePage();
    show(<People />);
    expect(sdk.asked.get_update_result_people).toEqual({
      params: { id: 'u1' },
      query: { kind: 'bounced' },
    });
    expect(screen.getByText('Bounced')).toBeTruthy();
    expect(screen.getByText('Person 0')).toBeTruthy();
    expect(screen.getAllByText("It didn't get through").length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "Reach has stopped emailing these addresses. Resume sending won't send to them.",
      ),
    ).toBeTruthy();
    // Five are named; the other three are behind "and 3 more".
    expect(screen.getByText('and 3 more')).toBeTruthy();
    tap('Person 0');
    expect(nav.push).toHaveBeenLastCalledWith('/people/p0');
  });

  it('is the same for who opened it, without the note about stopped addresses', async () => {
    nav.search = { id: 'u1', kind: 'opened' };
    sdk.answers = { get_update_result_people: { total: 2, people: people(2) } };
    const People = await peoplePage();
    show(<People />);
    // The title and each row's note use the same words.
    expect(screen.getAllByText('Opened it').length).toBeGreaterThan(2);
    expect(screen.queryByText(/stopped emailing/)).toBeNull();
    expect(screen.queryByText(/and \d+ more/)).toBeNull();
    expect(sdk.asked.get_update_result_people).toEqual({
      params: { id: 'u1' },
      query: { kind: 'opened' },
    });
  });

  it('names the ones who marked it as spam, and waits and retries like every list', async () => {
    nav.search = { id: 'u1', kind: 'complained' };
    sdk.answers = {};
    sdk.failed = ['get_update_result_people'];
    const People = await peoplePage();
    show(<People />);
    expect(sdk.asked.get_update_result_people).toEqual({
      params: { id: 'u1' },
      query: { kind: 'complained' },
    });
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalled();
    cleanup();
    nav.canGoBack.mockReturnValue(false);
    show(<People />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/flows/send/u1/results');
  });

  it('goes back to the results for a list that is not one', async () => {
    nav.search = { id: 'u1', kind: 'sold' };
    const People = await peoplePage();
    show(<People />);
    expect(screen.getByText('redirected to /flows/send/u1/results')).toBeTruthy();
  });
});

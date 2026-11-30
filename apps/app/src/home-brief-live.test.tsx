import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { ApiCallError } from '@buffcore/sdk';
import { QueryClient } from '@buffcore/sdk/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { HomeView } from './screens/HomeView.tsx';
import type { Listed } from './screens/inbox-data.ts';
import { SizeProvider } from './screens/size.tsx';
import { useHomeBrief } from './screens/use-home-brief.ts';
import { writeDomainSkip } from './screens/workspace-choice.ts';

const mock = vi.hoisted(() => ({
  call: vi.fn(),
  push: vi.fn(),
  switchAI: vi.fn(),
  account: 'a1',
  user: 'maya',
  role: 'owner',
}));
const api = { call: mock.call };
const cache = new QueryClient();
const people = [
  { userId: 'maya', name: 'Maya Torres', role: 'owner' },
  { userId: 'sam', name: 'Sam Taylor', role: 'teammate' },
];

vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api, queryClient: cache }),
  useAccountId: () => mock.account,
  useMe: () => ({
    user: { id: mock.user, name: people.find((p) => p.userId === mock.user)?.name },
    accounts: [{ id: mock.account, role: mock.role }],
  }),
}));
vi.mock('@buffcore/sdk/react', async (original) => ({
  ...(await original<typeof import('@buffcore/sdk/react')>()),
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: route.name === 'get_kinds' ? { items: [] } : { people },
  }),
  useAction: () => ({ mutateAsync: mock.switchAI }),
}));
vi.mock('expo-router', () => ({
  router: { push: mock.push },
  useFocusEffect: (effect: Parameters<typeof useEffect>[0]) => useEffect(effect, [effect]),
}));

const now = new Date(2026, 10, 20, 8, 20);
const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3_600_000).toISOString();
const row = (id: string, name: string, hoursAgo: number, over: Partial<Listed> = {}): Listed => ({
  id,
  name,
  personId: null,
  peer: 'hello@example.test',
  status: 'open',
  lineId: 'hello',
  lineAddress: 'reach@example.test',
  holder: null,
  last: { direction: 'in', at: at(hoursAgo), body: 'A question about my plan.' },
  snoozedUntil: null,
  spam: false,
  showImages: false,
  forwardedFrom: null,
  mention: null,
  replying: [],
  noReplySince: null,
  brief: { mail: true, mentioned: false },
  createdAt: at(hoursAgo),
  ...over,
});
const held = row('held', 'Owned question', 4, { holder: { memberId: 'maya', since: at(10) } });
const waiting = row('waiting', 'Waiting longer', 72, {
  holder: { memberId: 'sam', since: at(76) },
  replying: ['sam'],
});
const late = row('late', 'Waiting since yesterday', 25);
const reminder = row('reminder', 'Reminder came back', 5, {
  noReplySince: at(5),
  last: { direction: 'out', at: at(5), body: 'An answer.' },
});
const olderMention = row('answered', 'Already answered', 4, {
  mention: { by: 'sam', words: 'Can you take this?', at: at(6) },
  last: { direction: 'out', at: at(4), body: 'An answer.' },
});
const asked = row('asked', 'AI has a question', 5);
const machine = row('machine', 'Machine alert', 50);
const call = row('call', 'Phone call', 55, { brief: { mail: false, mentioned: false } });
const edge = row('edge', 'Exactly one day', 24);
const mentioned = row('mentioned', 'New mention', 7, { brief: { mail: true, mentioned: true } });
const sort = (id: string, over: object = {}) => ({
  id,
  kind: 'support',
  filed: false,
  forYou: false,
  sure: 'high',
  ...over,
});
const week = { sorted: 3, drafts: 2, sent: 1, costMicros: 7_100, drawnCents: 1 };
let failure: Error | undefined;
let receivedMail: boolean;
let stateOn: boolean;

const lookup = (route: { name: string }, input: { query?: { view?: string; cursor?: string } }) => {
  const { view, cursor } = input.query ?? {};
  if (route.name === 'list' && view === 'open') {
    return cursor
      ? { items: receivedMail ? [waiting, edge, asked, mentioned] : [], nextCursor: null }
      : {
          items: receivedMail ? [held, late, machine, call, reminder, olderMention] : [],
          nextCursor: receivedMail ? 'open-more' : null,
          brief: { receivedMail, answered: [{ memberId: 'sam', count: 2 }] },
        };
  }
  if (route.name === 'list' && view === 'mine') {
    return cursor
      ? { items: receivedMail ? [asked, held, olderMention] : [], nextCursor: null }
      : {
          items: receivedMail ? [late, reminder, mentioned] : [],
          nextCursor: receivedMail ? 'mine-more' : null,
        };
  }
  if (route.name === 'list_ai')
    return { items: [sort('asked', { forYou: true }), sort('machine', { kind: 'notification' })] };
  if (route.name === 'ai_state') return { on: stateOn, by: 'maya', at: at(0) };
  if (failure) throw failure;
  return { week, handled: 3, earlier: 2_000, items: [] };
};

beforeEach(() => {
  mock.account = 'a1';
  mock.user = 'maya';
  mock.role = 'owner';
  mock.call.mockReset().mockImplementation(async (route, input) => lookup(route, input));
  mock.push.mockClear();
  mock.switchAI
    .mockReset()
    .mockImplementation(async ({ body: { on } }) => ({ on, by: 'maya', at: at(0) }));
  cache.clear();
  window.localStorage.clear();
  failure = undefined;
  receivedMail = true;
  stateOn = true;
  vi.useFakeTimers({ toFake: ['Date'], now });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function Home({ next }: { next: 'website' | 'domain' | null }) {
  const { domainSkipped, ...props } = useHomeBrief(next);
  return (
    <HomeView
      {...props}
      name="Maya"
      today=""
      balance="$10.00"
      siteRead
      emailSent
      domain={domainSkipped ? 'skipped' : 'none'}
      next={next}
      onBalance={vi.fn()}
      onNext={vi.fn()}
    />
  );
}

function view(next: 'website' | 'domain' | null = null, locale = 'en') {
  return (
    <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale, pseudo: true })}>
      <SizeProvider size="phone">
        <Home next={next} />
      </SizeProvider>
    </I18nProvider>
  );
}

const requests = (name: string) =>
  mock.call.mock.calls.filter(([r]) => r.name === name).map(([, input]) => input);

it('loads every page, puts the oldest risk first, and uses the record’s full totals and carried cent', async () => {
  render(view());
  expect(screen.getByText(en['app.home.brief.loading'])).toBeTruthy();
  await screen.findByRole('link', { name: '6 Need you' });
  const names =
    /Waiting longer|Waiting since yesterday|Reminder came back|New mention|AI has a question|Owned question/;
  expect(screen.getAllByText(names).map((el) => el.textContent)).toEqual([
    'Waiting longer',
    'Waiting since yesterday',
    'Reminder came back',
    'New mention',
    'AI has a question',
    'Owned question',
  ]);
  for (const name of ['Machine alert', 'Phone call', 'Exactly one day', 'Already answered']) {
    expect(screen.queryByText(name)).toBeNull();
  }
  expect(requests('list').map(({ query }) => [query.view, query.cursor])).toEqual([
    ['open', undefined],
    ['mine', undefined],
    ['open', 'open-more'],
    ['mine', 'mine-more'],
  ]);
  expect(requests('list_ai')[0].query.ids).toContain('waiting');
  expect(requests('list_ai')[0].query.ids).toContain('asked');
  expect(requests('list_ai_record')).toEqual([
    {
      query: { limit: 1, weekFrom: new Date(2026, 10, 19).toISOString() },
    },
  ]);
  expect(screen.getByText(/\$0\.01 from your balance/)).toBeTruthy();
  expect(screen.getByText('Sam answered 2 and holds 1.')).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: '2 At risk' }));
  fireEvent.click(screen.getByRole('link', { name: '6 Need you' }));
  fireEvent.click(screen.getByRole('link', { name: '3 Handled by AI' }));
  expect(mock.push.mock.calls).toEqual([
    ['/inbox/waiting?view=everything'],
    ['/inbox?view=for-me'],
    ['/more/ai/record'],
  ]);
});

it('refreshes when Home is opened again, reports a failure, and retries', async () => {
  const first = render(view());
  await screen.findByRole('link', { name: '6 Need you' });
  first.unmount();
  failure = new ApiCallError(500, {});
  render(view());
  await screen.findByText(en['app.home.brief.error.title']);
  expect(requests('ai_state')).toHaveLength(2);
  failure = undefined;
  fireEvent.click(screen.getByText(en['app.load.retry']));
  await screen.findByRole('link', { name: '6 Need you' });
  expect(requests('ai_state')).toHaveLength(3);
});

it('keeps the last brief offline and refreshes on reconnect', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const app = render(view());
  await screen.findByRole('link', { name: '6 Need you' });
  online.mockReturnValue(false);
  act(() => window.dispatchEvent(new Event('offline')));
  expect(screen.getByText(/As of 8:20/)).toBeTruthy();
  expect(screen.getByText('Waiting longer')).toBeTruthy();
  expect(requests('ai_state')).toHaveLength(1);
  mock.account = 'a2';
  app.rerender(view());
  expect(screen.getByText(en['app.home.brief.error.title'])).toBeTruthy();
  expect(screen.queryByText('Waiting longer')).toBeNull();
  mock.account = 'a1';
  app.rerender(view());
  online.mockReturnValue(true);
  act(() => window.dispatchEvent(new Event('online')));
  await screen.findByRole('link', { name: '6 Need you' });
  expect(screen.queryByText(/As of/)).toBeNull();
  expect(requests('ai_state')).toHaveLength(2);
});

it('has a first morning after setup and leaves a new workspace on setup before its first message', async () => {
  receivedMail = false;
  const app = render(view('website'));
  await act(async () => {});
  expect(screen.queryByText(en['app.home.brief.first.title'])).toBeNull();
  app.rerender(view());
  expect(screen.getByText(en['app.home.brief.first.title'])).toBeTruthy();
});

it('can show the first brief after skipping a domain and keeps the address step', async () => {
  receivedMail = false;
  await writeDomainSkip('a1');
  render(view('domain'));
  await screen.findByText(en['app.home.brief.first.title']);
  expect(screen.getByText(en['app.home.next.domain.action'])).toBeTruthy();
});

it('shows the AI switch to the Owner, and supports turning it back on and Undo', async () => {
  stateOn = false;
  render(view());
  await screen.findByText(/Maya switched the AI off at/);
  fireEvent.click(screen.getByText(en['app.aiRecord.off.switch']));
  await screen.findByText(en['app.aiRecord.on.again']);
  fireEvent.click(screen.getByText(en['app.aiRecord.on.undo']));
  await screen.findByText(/Maya switched the AI off at/);
  expect(mock.switchAI.mock.calls).toEqual([[{ body: { on: true } }], [{ body: { on: false } }]]);
});

it('can show a shorter brief when the optional record is missing', async () => {
  mock.user = 'sam';
  mock.role = 'teammate';
  failure = new ApiCallError(404, {});
  render(view());
  await screen.findByText('Waiting longer');
  expect(screen.queryByText(en['app.aiRecord.title'])).toBeNull();
});

it('keeps the last brief when a native-style connection failure interrupts the read', async () => {
  const app = render(view());
  await screen.findByRole('link', { name: '6 Need you' });
  app.unmount();
  failure = new TypeError('Network request failed');
  render(view());
  await screen.findByText(/As of 8:20/);
  expect(screen.getByText('Waiting longer')).toBeTruthy();
});

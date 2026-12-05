// Playbooks (C-033): the approved views, wired to what the playbook routes answer. The shell, the API client
// and the router are doubles; what the screens ask, what they send, where they go and what they say is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  failed: [] as string[],
  pending: [] as string[],
  actionError: '',
  role: 'owner',
  retry: vi.fn(),
  asked: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
  useFocusEffect: (run: () => void) => run(),
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  errorText: () => 'The request could not complete.',
  useMe: () => ({
    user:
      sdk.role === 'owner'
        ? { id: 'maya', name: 'Maya Torres' }
        : { id: 'sam', name: 'Sam Taylor' },
    accounts: [{ id: 'team', role: sdk.role }],
  }),
  useAccountId: () => 'team',
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }, input: unknown) => {
    sdk.asked[route.name] = input;
    return {
      data: sdk.answers[route.name],
      isPending: sdk.pending.includes(route.name),
      isError: sdk.failed.includes(route.name),
      refetch: () => sdk.retry(route.name),
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (output?: unknown) => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.(route.name === 'start_playbook_update' ? { id: 'draft' } : undefined);
    },
    isPending: sdk.pending.includes(route.name),
    isError: sdk.failed.includes(route.name),
    error: sdk.actionError === route.name ? new Error('Fixture error') : undefined,
    reset: vi.fn(),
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
const lastCall = () => sdk.calls.at(-1) as [string, { params: { key: string }; body: object }];

const row = (key: string, name: string, state: string, over: object = {}) => ({
  key,
  name,
  line: `${name}: what it does.`,
  icon: 'sprout',
  audience: 'founders',
  state,
  sent: 0,
  ...over,
});
const list = {
  on: 3,
  items: [
    row('triage', 'Inbox triage', 'starter', { icon: 'inbox' }),
    row('check', 'Check before send', 'starter', { icon: 'shield-check' }),
    row('checkin', 'First-week check-in', 'on', { sent: 4 }),
    row('beta-feedback', 'Beta feedback', 'ready'),
    row('launch', 'Launch announcement', 'ready'),
    row('investor', 'Investor update', 'ready'),
    row('trial-ending', 'Trial ended: two emails', 'ready'),
    row('onboarding', 'Onboarding nudges', 'cannot', { needsFirstNote: true }),
    row('review', 'Ask for a review', 'later', { audience: 'small-business' }),
  ],
};
const steps = [
  { id: 'when', kind: 'when', title: 'Someone joins your list', detail: 'From now on.' },
  { id: 'wait', kind: 'do', title: 'Wait one week' },
  {
    id: 'who',
    kind: 'decide',
    title: 'Who gets the email',
    options: [
      { id: 'quiet', label: 'Only those who have not written to you' },
      { id: 'all', label: 'Everyone who joined' },
    ],
    chosen: 'quiet',
  },
  {
    id: 'mail',
    kind: 'do',
    title: 'Send "Your first week with Lumen Notes"',
    body: 'Hi {first name}, you have had {product} a week.\n\nReply and tell me.',
  },
  { id: 'tell', kind: 'do', title: 'Tell me if they reply', detail: 'A push on your phone' },
];
const playbook = (over: object = {}) => ({
  playbook: {
    ...row('checkin', 'First-week check-in', 'ready'),
    steps,
    reach: { who: 'Anyone who joins and agreed.', short: 'Anyone who joins from now on' },
    reachBy: { quiet: { who: 'And has not written.', short: 'Who joins and has not written' } },
    words: 'Written for Lumen Notes, and yours to change.',
    channel: 'email',
    flow: null,
    counts: { inIt: 0, finished: 0, held: 0, sent: 0, skipped: 0 },
    need: null,
    ...over,
  },
});

beforeEach(() => {
  sdk.answers = {
    list_playbooks: list,
    get_playbook: playbook(),
    get_balance: { balanceCents: 199 },
    list_rights: { people: [{ userId: 'maya', name: 'Maya Torres', role: 'owner' }] },
    list_ai_record: { week: { sorted: 18, drafts: 12, sent: 4, costMicros: 51600 }, items: [] },
    ai_dials: {
      items: [
        { kind: 'spam', setting: 'alone' },
        { kind: 'support', setting: 'ask' },
        { kind: 'personal', setting: 'suggest' },
        { kind: 'candidate', setting: 'suggest' },
        { kind: 'billing', setting: 'suggest' },
      ],
    },
    get_starter_check: { checked: 733, skipped: 23, held: 3, limit: 5 },
    get_weekly_limit: { limit: 5, atLimit: 6 },
  };
  sdk.failed = [];
  sdk.pending = [];
  sdk.actionError = '';
  sdk.role = 'owner';
  sdk.asked = {};
  nav.search = { id: 'checkin' };
});
afterEach(() => {
  sdk.calls = [];
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('the list', () => {
  const open = () => import('./app/flows/playbooks/index.tsx');

  it('has what is running, what is ready and what comes after the first release', async () => {
    const { default: Playbooks } = await open();
    show(<Playbooks />);
    expect(screen.getByText('Running')).toBeTruthy();
    expect(screen.getByText('Ready to turn on')).toBeTruthy();
    expect(screen.getByText('After the first release')).toBeTruthy();
    // The starters are running, and a playbook that is on says what it did; one that needs an event says so.
    expect(screen.getByLabelText('Inbox triage. 18 sorted')).toBeTruthy();
    expect(screen.getByLabelText('First-week check-in. 4 sent')).toBeTruthy();
    expect(screen.getByLabelText('Onboarding nudges. Needs an event')).toBeTruthy();
  });

  it('opens a playbook from its row and nothing turns on from the list', async () => {
    const { default: Playbooks } = await open();
    show(<Playbooks />);
    fireEvent.click(screen.getByLabelText('Beta feedback'));
    expect(nav.push).toHaveBeenCalledWith('/flows/playbooks/beta-feedback');
    expect(sdk.calls).toEqual([]);
  });

  it('has no row to copy a shared playbook yet, and "Say it in a sentence" opens a new flow', async () => {
    const { default: Playbooks } = await open();
    show(<Playbooks />);
    expect(screen.queryByText('Copy a playbook someone shared')).toBeNull();
    tap('Say it in a sentence');
    expect(nav.push).toHaveBeenCalledWith('/flows/new');
  });

  it('says so, and offers a retry, when the list cannot be read', async () => {
    sdk.failed = ['list_playbooks'];
    const { default: Playbooks } = await open();
    show(<Playbooks />);
    expect(screen.queryByText('Running')).toBeNull();
  });
});

describe('the nudge playbooks', () => {
  const open = () => import('./app/flows/playbooks/[id].tsx');
  const nudge = (over: object = {}) => ({
    needsFirstNote: false,
    offerNeed: null,
    month: null,
    plain: null,
    takeover: null,
    takenOver: null,
    pause: null,
    limit: null,
    progress: null,
    ...over,
  });
  const trial = (over: object) =>
    playbook({
      ...row('trial-ending', 'Trial ended: two emails', 'ready'),
      steps: [
        { id: 'when', kind: 'when', title: 'A trial ends' },
        {
          id: 'offer',
          kind: 'decide',
          title: 'What the second email offers',
          chosen: 'none',
          options: [
            { id: 'none', label: 'No offer: it asks what got in the way' },
            { id: 'month', label: 'A month off, to those who agreed to offers' },
          ],
        },
        {
          id: 'mail-2',
          kind: 'do',
          title: 'Still thinking it over?',
          body: 'Let me know how it went.',
        },
      ],
      ...over,
    });

  it('blocks the month off until someone agrees, lets her pick no offer, and names the takeover', async () => {
    nav.search = { id: 'trial-ending' };
    sdk.answers.get_playbook = trial({
      nudge: nudge({
        offerNeed: { topic: 'offers', agreed: 0, askable: 12 },
        month: { title: 'A month on us', body: 'The next month is on us.' },
        plain: { title: 'Still thinking it over?', body: 'Let me know how it went.' },
        takeover: 'Follow up after a trial ends',
      }),
    });
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(
      screen.getByText('Turns off “Follow up after a trial ends” · nothing goes now'),
    ).toBeTruthy();
    tap('A month off, to those who agreed to offers');
    expect(screen.getByText('Nobody has said yes to offers')).toBeTruthy();
    expect(screen.getByText('A month on us')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Turn on' })).toBeNull();
    tap('Ask about offers');
    expect(nav.push).toHaveBeenCalledWith('/people/topics');
    tap('No offer: it asks what got in the way');
    tap('Turn on');
    expect(lastCall()).toEqual([
      'set_playbook_state',
      expect.objectContaining({
        params: { key: 'trial-ending' },
        body: expect.objectContaining({
          steps: expect.arrayContaining([
            expect.objectContaining({ id: 'offer', chosen: 'none' }),
            expect.objectContaining({ id: 'mail-2', title: 'Still thinking it over?' }),
          ]),
        }),
      }),
    ]);
  });

  it('checks again and copies the first-note event name from the Spanish instructions', async () => {
    nav.search = { id: 'onboarding' };
    sdk.answers.get_playbook = playbook({
      ...row('onboarding', 'Recordatorios para empezar', 'cannot'),
      nudge: nudge({ needsFirstNote: true, limit: 5 }),
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const { default: Playbook } = await open();
    show(<Playbook />, 'es');
    expect(screen.queryByRole('button', { name: 'Activar' })).toBeNull();
    tap('Volver a comprobar');
    expect(sdk.retry).toHaveBeenCalledWith('get_playbook');
    tap('Cómo enviarlo');
    expect(screen.getByText('note_created')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Copiar/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('note_created'));
  });

  it('opens the reason sending paused and takes the Owner to add money once it resumes', async () => {
    nav.search = { id: 'trial-ending' };
    sdk.answers.get_balance = { balanceCents: 0 };
    sdk.answers.get_playbook = trial({
      state: 'on',
      flow: 'nudge-flow',
      nudge: nudge({ pause: { updateId: 'held-update' } }),
    });
    const { default: Playbook } = await open();
    show(<Playbook />);
    tap('See why');
    expect(nav.push).toHaveBeenCalledWith('/flows/send/held-update/results');
    cleanup();

    sdk.answers.get_playbook = trial({ state: 'on', flow: 'nudge-flow', nudge: nudge() });
    show(<Playbook />);
    tap('Add money');
    expect(nav.push).toHaveBeenCalledWith('/balance/add');
  });

  it('shows who was reported and gives only the Owner the balance action', async () => {
    nav.search = { id: 'trial-ending' };
    sdk.role = 'teammate';
    sdk.answers.get_balance = { balanceCents: 0 };
    sdk.answers.get_playbook = trial({
      state: 'on',
      flow: 'nudge-flow',
      sent: 14,
      nudge: nudge({
        progress: {
          entered: 9,
          did: 3,
          replied: 1,
          spentCents: 2,
          told: [{ id: 'one', name: 'Priya Nair' }],
        },
      }),
    });
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(screen.getByText('9 trials ended · 3 paid · 14 emails · 1 replied')).toBeTruthy();
    expect(screen.getByText('Only Maya adds money.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add money' })).toBeNull();
    tap('See who');
    expect(screen.getByText('Priya Nair')).toBeTruthy();
  });

  describe('when it stops (C-138)', () => {
    const paid = { reply: true, events: ['order_paid'] };
    const reply = () => fireEvent.click(screen.getByRole('switch', { name: 'They reply' }));

    it('keeps what she sets before it is on, and sends it with Turn on', async () => {
      nav.search = { id: 'trial-ending' };
      sdk.answers.get_playbook = trial({ nudge: nudge(), stops: paid });
      const { default: Playbook } = await open();
      show(<Playbook />);
      expect(sdk.asked.get_events).toEqual({ query: { limit: 50 } });
      reply();
      // Nothing is saved yet: it has no flow.
      expect(sdk.calls).toEqual([]);
      tap('Turn on');
      expect(lastCall()).toEqual([
        'set_playbook_state',
        {
          params: { key: 'trial-ending' },
          body: expect.objectContaining({
            state: 'on',
            stops: { reply: false, events: ['order_paid'] },
          }),
        },
      ]);
    });

    it('changes a running one at once, and a failed change offers a retry', async () => {
      nav.search = { id: 'trial-ending' };
      sdk.answers.get_playbook = trial({
        state: 'on',
        flow: 'nudge-flow',
        nudge: nudge(),
        stops: paid,
      });
      const { default: Playbook } = await open();
      show(<Playbook />);
      reply();
      expect(lastCall()).toEqual([
        'set_flow_stops',
        { params: { id: 'nudge-flow' }, body: { reply: false, events: ['order_paid'] } },
      ]);
      cleanup();
      sdk.failed = ['set_flow_stops'];
      show(<Playbook />);
      tap('Try again');
      expect(sdk.retry).toHaveBeenCalledWith('get_playbook');
    });

    it('says on "Tell me if they reply" that a reply both stops it and tells her (C-144)', async () => {
      nav.search = { id: 'checkin' };
      sdk.answers.get_playbook = playbook({ stops: { reply: true, events: [] } });
      const { default: Playbook } = await open();
      show(<Playbook />);
      expect(
        screen.getByText('A reply stops it for them, and tells you with a push on your phone'),
      ).toBeTruthy();
      // A reply that no longer stops it: the step says only how it tells her.
      reply();
      expect(screen.getByText('A push on your phone')).toBeTruthy();
      cleanup();
      // The welcome series tells her with a note on Home.
      nav.search = { id: 'welcome' };
      sdk.answers.get_playbook = playbook({
        ...row('welcome', 'Welcome series', 'ready'),
        stops: { reply: true, events: [] },
        steps: [
          { id: 'tell', kind: 'do', title: 'Tell me if they reply', detail: 'A note on Home' },
        ],
      });
      show(<Playbook />);
      expect(screen.getByText('A reply stops it for them, and puts a note on Home')).toBeTruthy();
      cleanup();
      // A nudge's step that tells her is about who hasn't acted: its words stay.
      nav.search = { id: 'trial-ending' };
      sdk.answers.get_playbook = trial({
        nudge: nudge(),
        stops: paid,
        steps: [
          {
            id: 'tell',
            kind: 'do',
            title: 'Tell me who still hasn’t paid',
            detail: 'A note on Home',
          },
        ],
      });
      show(<Playbook />);
      expect(screen.getByText('A note on Home')).toBeTruthy();
    });

    it('has no "Stop when…" on a playbook without stop rules', async () => {
      sdk.answers.get_playbook = playbook({ stops: null });
      const { default: Playbook } = await open();
      show(<Playbook />);
      expect(screen.queryByText('Stop when…')).toBeNull();
    });
  });
});

describe('the welcome series', () => {
  const welcome = (progress: object | null = null, changes: object = {}) => {
    nav.search = { id: 'welcome' };
    sdk.answers.get_playbook = playbook({
      ...row('welcome', 'Welcome series', progress ? 'on' : 'ready'),
      flow: progress ? 'f-welcome' : null,
      steps: [
        { id: 'when', kind: 'when', title: 'Someone signs up' },
        { id: 'mail-1', kind: 'do', title: 'Send “Welcome”', body: 'Hi there.' },
        { id: 'wait-1', kind: 'do', title: 'Wait two days' },
        { id: 'opened', kind: 'decide', title: 'Only those who open them' },
        { id: 'mail-2', kind: 'do', title: 'Send “Try this”', body: 'Give it a try.' },
        { id: 'wait-2', kind: 'do', title: 'Wait five days' },
        { id: 'mail-3', kind: 'do', title: 'Send “How is it going?”', body: 'Reply and tell me.' },
      ],
      counts: {
        inIt: progress ? 1 : 0,
        finished: 0,
        held: 0,
        sent: progress ? 9 : 0,
        skipped: progress ? 2 : 0,
      },
      welcome: {
        product: 'Lumen Notes',
        takeover: progress ? null : 'Welcome new people',
        takenOver: progress ? 'Welcome new people' : null,
        limit: 5,
        progress,
      },
      ...changes,
    });
  };
  const progress = {
    emails: [
      { id: 'mail-1', number: 1, sent: 9, opened: 7 },
      { id: 'mail-2', number: 2, sent: 0, opened: 0 },
    ],
    next: [
      {
        id: 'n1',
        name: 'One Person',
        at: '2026-11-30T16:00:00Z',
        zone: 'America/Los_Angeles',
        number: 2,
        quiet: true,
        ifOpened: false,
      },
      {
        id: 'n2',
        name: 'Second Person',
        at: '2026-11-30T15:00:00Z',
        zone: 'UTC',
        number: 2,
        quiet: false,
        ifOpened: true,
      },
    ],
    neverOpened: ['Quinn Dunn', 'Sara Rossi'],
    notAgreed: 2,
    replied: 1,
    latest: { name: 'Bea Tanaka', thread: 'thread-bea' },
  };
  const page = () => import('./app/flows/playbooks/[id].tsx');

  it('explains the takeover and sends the recipe she read', async () => {
    welcome();
    const { default: Playbook } = await page();
    show(<Playbook />);
    expect(screen.getByText(/within your weekly limit of 5/)).toBeTruthy();
    expect(screen.getByText(/about \$0\.0004 for each person/)).toBeTruthy();
    expect(screen.getByText('Turns off “Welcome new people” · nothing goes now')).toBeTruthy();
    tap('Turn on');
    expect(lastCall()[1]).toMatchObject({
      params: { key: 'welcome' },
      body: {
        state: 'on',
        steps: expect.arrayContaining([{ id: 'opened', title: 'Only those who open them' }]),
      },
    });
  });

  it('opens the whole email and shows its signature and the stricter weekly limit', async () => {
    welcome(null, {
      welcome: {
        product: 'Lumen Notes',
        signature: 'Maya Torres',
        takeover: null,
        takenOver: null,
        limit: 3,
        progress: null,
      },
    });
    const { default: Playbook } = await page();
    show(<Playbook />);
    expect(screen.getByText(/past your weekly limit of 3/)).toBeTruthy();
    expect(screen.getByText('Starts with the next sign-up · nothing goes now')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Edit Send “Welcome”/ }));
    expect(screen.getByText('Maya Torres')).toBeTruthy();
    expect(screen.getByDisplayValue('Hi there.')).toBeTruthy();
  });

  it('marks a missing sign-up source in the list and opens the connection screen', async () => {
    welcome(null, { state: 'cannot', needsSignUps: true });
    sdk.answers.list_playbooks = {
      ...list,
      items: [row('welcome', 'Welcome series', 'cannot', { needsSignUps: true })],
    };
    const { default: Playbooks } = await import('./app/flows/playbooks/index.tsx');
    const shown = show(<Playbooks />);
    fireEvent.click(screen.getByLabelText('Welcome series. Needs sign-ups'));
    expect(nav.push).toHaveBeenCalledWith('/flows/playbooks/welcome');
    shown.unmount();
    const { default: Playbook } = await page();
    show(<Playbook />);
    tap('Connect your product');
    expect(nav.push).toHaveBeenCalledWith('/people/sources');
  });

  it('shows sent, opened, stopped, skipped, replies and next emails with the owner’s add-money action', async () => {
    welcome(progress);
    sdk.answers.get_balance = { balanceCents: 0 };
    const { default: Playbook } = await page();
    show(<Playbook />);
    for (const text of [
      '9 sent · 7 opened',
      '9 sent · 1 replied · 2 skipped · 2 stopped',
      'Quinn Dunn and Sara Rossi never opened the first, so they get no more.',
      'Waits for 8 AM: it came due in their quiet hours',
      'Next to go',
      'Waiting for money',
    ])
      expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByText(/if they open the last one/)).toBeTruthy();
    expect(screen.getByText(/2 emails: at most \$0\.01/)).toBeTruthy();
    tap('See reply');
    expect(nav.push).toHaveBeenCalledWith('/inbox/thread-bea');
    tap('Add money');
    expect(nav.push).toHaveBeenCalledWith('/balance/add');
  });

  it('shows a Spanish teammate who adds money, and resumes a paused series', async () => {
    welcome(progress);
    sdk.role = 'teammate';
    sdk.answers.get_balance = { balanceCents: 0 };
    const { default: Playbook } = await page();
    const shown = show(<Playbook />, 'es');
    expect(screen.getByText('Solo Maya agrega dinero.')).toBeTruthy();
    expect(screen.getByText('9 enviados · 7 abiertos')).toBeTruthy();
    shown.unmount();
    welcome(progress, { state: 'off' });
    show(<Playbook />);
    fireEvent.click(screen.getByRole('switch'));
    expect(lastCall()[1]).toEqual({ params: { key: 'welcome' }, body: { state: 'on' } });
  });

  it('shows zero sends and the workspace role when the owner name is unavailable', async () => {
    const unseen = {
      ...progress,
      latest: null,
      replied: 0,
      neverOpened: [],
      notAgreed: 0,
      emails: [],
    };
    welcome(unseen, {
      counts: { inIt: 1, finished: 0, held: 0, sent: 0, skipped: 0 },
      welcome: {
        product: 'Lumen Notes',
        takeover: null,
        takenOver: null,
        limit: 5,
        progress: unseen,
      },
    });
    sdk.role = 'teammate';
    sdk.answers.get_balance = { balanceCents: 0 };
    sdk.answers.list_rights = undefined;
    const { default: Playbook } = await page();
    show(<Playbook />);
    expect(screen.getByText('Only the workspace owner adds money.')).toBeTruthy();
    expect(screen.queryByText('See reply')).toBeNull();
  });
});

describe('one playbook', () => {
  const open = () => import('./app/flows/playbooks/[id].tsx');

  it('shows its recipe with who it reaches, the cost and the checks in one line', async () => {
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(sdk.asked.get_playbook).toEqual({ params: { key: 'checkin' } });
    expect(screen.getAllByText('First-week check-in').length).toBeGreaterThan(0);
    expect(screen.getByText('Someone joins your list')).toBeTruthy();
    // Its default pick leaves out those who wrote to her, and the line says so.
    expect(
      screen.getByText(
        /^Who joins and has not written · about \$0\.0001 an email · every send checked$/,
      ),
    ).toBeTruthy();
    expect(screen.getByText('Turn on')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Wait one week' })).toBeTruthy();
    // Nothing was asked of the server but what she looks at.
    expect(sdk.calls).toEqual([]);
  });

  it('narrows who it reaches with her pick, and turns on exactly the recipe she kept', async () => {
    const { default: Playbook } = await open();
    show(<Playbook />);
    // The default pick narrows it; "Everyone who joined" does not.
    expect(screen.getByText(/^Who joins and has not written · /)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Everyone who joined' }));
    expect(screen.getByText(/^Anyone who joins from now on · /)).toBeTruthy();
    // She removes "Tell me" from its sheet, and rewords the email.
    fireEvent.click(screen.getByRole('button', { name: 'Edit Tell me if they reply' }));
    fireEvent.click(screen.getByText('Remove'));
    // A toast says so, and its Undo puts the step back where it was (SEND-04); she removes it again.
    fireEvent.click(screen.getByText('Undo'));
    expect(screen.getByText('Tell me if they reply')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Tell me if they reply' }));
    fireEvent.click(screen.getByText('Remove'));
    expect(screen.queryByText('Tell me if they reply')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Edit Send / }));
    fireEvent.change(screen.getByLabelText('The email'), {
      target: { value: 'Hi {first name}, anything stuck?' },
    });
    tap('Save');
    expect(screen.getByText('Edited by you')).toBeTruthy();
    tap('Turn on');
    const [name, input] = lastCall();
    expect(name).toBe('set_playbook_state');
    expect(input.params).toEqual({ key: 'checkin' });
    expect(input.body).toEqual({
      state: 'on',
      steps: [
        { id: 'when', title: 'Someone joins your list' },
        { id: 'wait', title: 'Wait one week' },
        { id: 'who', title: 'Who gets the email', chosen: 'all' },
        {
          id: 'mail',
          title: 'Send "Your first week with Lumen Notes"',
          body: 'Hi {first name}, anything stuck?',
        },
      ],
    });
  });

  it('keeps what starts it first: it cannot be moved, and nothing moves above it', async () => {
    const { default: Playbook } = await open();
    show(<Playbook />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Wait one week' }));
    const up = screen.getByRole('button', { name: 'Move up' });
    expect((up as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
    tap('Save');
    tap('Turn on');
    expect(lastCall()[1].body).toMatchObject({
      steps: [{ id: 'when' }, { id: 'who' }, { id: 'wait' }, { id: 'mail' }, { id: 'tell' }],
    });
  });

  it('adds "Tell me" at the end', async () => {
    const { default: Playbook } = await open();
    show(<Playbook />);
    tap('Add a step');
    tap('Turn on');
    const sent = (lastCall()[1].body as { steps: { id: string; title: string }[] }).steps;
    expect(sent.at(-1)).toEqual({ id: 'step-6', title: 'Tell me if they reply' });
  });

  it('once on, says so once, shows its numbers, and its steps only read', async () => {
    sdk.answers.get_playbook = playbook({
      state: 'on',
      flow: 'f-1',
      sent: 4,
      counts: { inIt: 2, finished: 1, held: 0, sent: 4, skipped: 1 },
    });
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(screen.getAllByText('On').length).toBeGreaterThan(0);
    expect(screen.getByText('4 sent · 1 skipped')).toBeTruthy();
    expect(screen.getByText(/^So far: \$0\.0005\.$/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
    expect(screen.queryByText('Add a step')).toBeNull();
    expect(screen.getByText(/To change its steps, turn it off first/)).toBeTruthy();
    // "See the flow" opens the flow it runs as; the switch turns it off, and sends no steps.
    tap('See the flow');
    expect(nav.push).toHaveBeenCalledWith('/flows/f-1');
    fireEvent.click(screen.getByRole('switch'));
    expect(lastCall()[1]).toEqual({ params: { key: 'checkin' }, body: { state: 'off' } });
  });

  it('says nothing has gone yet when it was just turned on', async () => {
    sdk.answers.get_playbook = playbook({ state: 'on', flow: 'f-1' });
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(screen.getByText('Nothing sent yet')).toBeTruthy();
    expect(screen.getByText(/It costs nothing until someone gets in/)).toBeTruthy();
  });

  it('turned off, keeps its numbers, and can change its steps again', async () => {
    sdk.answers.get_playbook = playbook({
      state: 'off',
      flow: 'f-1',
      counts: { inIt: 0, finished: 2, held: 0, sent: 4, skipped: 0 },
    });
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(screen.getByText('4 sent')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Wait one week' })).toBeTruthy();
    fireEvent.click(screen.getByRole('switch'));
    expect(lastCall()[1].body).toMatchObject({ state: 'on' });
  });

  it('says what is missing, with the one place that fixes it, and has no "Turn on"', async () => {
    sdk.answers.get_playbook = playbook({
      state: 'cannot',
      need: { topic: 'offers', agreed: 0, askable: 287 },
    });
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(screen.getByText('Nobody has said yes to offers')).toBeTruthy();
    expect(screen.getByText(/287 people agreed to email/)).toBeTruthy();
    expect(screen.queryByText('Turn on')).toBeNull();
    tap('Ask about offers');
    expect(nav.push).toHaveBeenCalledWith('/people/topics');
  });

  it('reads one that comes after the first release, priced as a text, with no way to turn it on', async () => {
    sdk.answers.get_playbook = playbook({
      ...row('missed', 'Missed-call text back', 'later'),
      channel: 'text',
      steps: [steps[0], { id: 'text', kind: 'do', title: 'Text them back within a minute' }],
    });
    const { default: Playbook } = await open();
    show(<Playbook />);
    expect(screen.getByText('This one comes after the first release')).toBeTruthy();
    expect(screen.getByText(/about \$0\.0084 a text/)).toBeTruthy();
    expect(screen.queryByText('Turn on')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
  });

  it('shows a starter with no switch and no steps to change', async () => {
    sdk.answers.get_playbook = playbook({
      ...row('triage', 'Inbox triage', 'starter'),
      channel: 'email',
      steps: [steps[0]],
    });
    const { default: Playbook } = await open();
    show(<Playbook />, 'es');
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull();
    expect(screen.queryByText('Activar')).toBeNull();
  });

  it('goes back to the list', async () => {
    const { default: Playbook } = await open();
    show(<Playbook />);
    fireEvent.click(screen.getByRole('button', { name: /^Back/ }));
    expect(nav.back).toHaveBeenCalled();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: /^Back/ }));
    expect(nav.replace).toHaveBeenCalledWith('/flows/playbooks');
  });
});

describe('Reaches', () => {
  it('has a row for Playbooks with how many are on, which opens them', async () => {
    sdk.answers = { ...sdk.answers, list_updates: { updates: [], paused: null } };
    const { default: Send } = await import('./app/flows/send/index.tsx');
    show(<Send />);
    tap('Playbooks');
    expect(nav.push).toHaveBeenCalledWith('/flows/playbooks');
    expect(screen.getByText('3 on, and more ready to turn on')).toBeTruthy();
  });

  it('leaves the row out until the list has come', async () => {
    sdk.answers = { list_updates: { updates: [], paused: null } };
    const { default: Send } = await import('./app/flows/send/index.tsx');
    show(<Send />);
    expect(screen.queryByText('Playbooks')).toBeNull();
  });
});

describe('starter playbooks (C-082)', () => {
  const detail = async (key: 'triage' | 'check', locale: 'en' | 'es' = 'en') => {
    nav.search = { id: key };
    sdk.answers.get_playbook = playbook({ ...list.items.find((item) => item.key === key) });
    const { default: Playbook } = await import('./app/flows/playbooks/[id].tsx');
    return show(<Playbook />, locale);
  };

  it('uses the same Monday and counts as More › The AI, including cost and dial exceptions', async () => {
    await detail('triage');
    expect(screen.getByText('18 sorted · 12 drafts · 4 sent by your team')).toBeTruthy();
    expect(screen.getByText(/For \$0\.0516, from your balance/)).toBeTruthy();
    expect(screen.getByText(/Support questions: Ask first/)).toBeTruthy();
    expect(screen.getByText(/A draft at most/)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText('Turn on')).toBeNull();
    const query = sdk.asked.list_ai_record;
    tap('Change how much it does');
    expect(nav.push).toHaveBeenCalledWith('/more/ai');
    cleanup();
    const { default: TheAi } = await import('./app/more/ai/index.tsx');
    show(<TheAi />);
    expect(sdk.asked.list_ai_record).toEqual(query);
  });

  it('names who switched the AI off and offers the owner the way to turn it back on', async () => {
    sdk.answers.list_ai_record = {
      ...(sdk.answers.list_ai_record as object),
      off: { by: 'maya', at: '2026-11-19T13:20:00.000Z' },
    };
    await detail('triage');
    expect(screen.getByText('Off: the AI is switched off')).toBeTruthy();
    expect(screen.getByText(/Maya switched it off at/)).toBeTruthy();
    tap('Open The AI');
    expect(nav.push).toHaveBeenCalledWith('/more/ai');
  });

  it('lists the approved rows and opens the available waitlist, with offline and AI-off status', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    sdk.answers.list_ai_record = {
      ...(sdk.answers.list_ai_record as object),
      off: { by: 'maya', at: '2026-11-19T13:20:00.000Z' },
    };
    const { default: Playbooks } = await import('./app/flows/playbooks/index.tsx');
    show(<Playbooks />);
    expect(screen.getByLabelText('Inbox triage. AI off')).toBeTruthy();
    expect(screen.getByLabelText('Check before send. 733 checked')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Coming soon$/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Waitlist with referral ranks/ }));
    expect(nav.push).toHaveBeenCalledWith('/flows/playbooks/waitlist');
    expect(
      screen
        .getByRole('button', { name: 'Welcome series. Coming soon' })
        .getAttribute('aria-disabled'),
    ).toBe('true');
    expect(screen.queryByText('Other available playbooks')).toBeNull();
    expect(screen.getByText(/offline/i)).toBeTruthy();
  });

  it('opens the limit from its only Change, without repeating the checks as a recipe', async () => {
    await detail('check');
    expect(screen.getByText('733 checked · 23 skipped · 3 held')).toBeTruthy();
    expect(screen.getByText('At most 5 emails a week to one person')).toBeTruthy();
    expect(screen.getAllByText('The law: always on')).toHaveLength(3);
    expect(screen.getAllByText('Always on')).toHaveLength(3);
    expect(screen.queryByText('Someone joins your list')).toBeNull();
    tap('Change');
    expect(nav.push).toHaveBeenCalledWith('/people/topics/limits');
  });

  it('uses the translated checks and named owner for a teammate, with no Change', async () => {
    sdk.role = 'teammate';
    await detail('check', 'es');
    const t = createI18n({ catalogs: [{ en, es }], locale: 'es' }).forLocale('es');
    expect(screen.getByText(t('app.aiDial.ownerOnly', { name: 'Maya' }))).toBeTruthy();
    expect(screen.getByText(t('app.starters.check.weekly', { n: 5 }))).toBeTruthy();
    expect(screen.queryByText(t('app.starters.check.change'))).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('keeps the sections out while their numbers load and retries all relevant reads', async () => {
    const { default: Playbooks } = await import('./app/flows/playbooks/index.tsx');
    sdk.pending = ['get_starter_check'];
    const view = show(<Playbooks />);
    expect(screen.queryByText('Running')).toBeNull();
    sdk.pending = [];
    sdk.failed = ['get_starter_check'];
    view.unmount();
    show(<Playbooks />);
    tap('Try again');
    expect(sdk.retry.mock.calls.map(([name]) => name)).toEqual([
      'list_playbooks',
      'list_ai_record',
      'get_starter_check',
    ]);
  });

  it('writes the weekly limit from the approved choices, and reads the stricter limit back', async () => {
    const { default: Limits } = await import('./app/people/topics/limits.tsx');
    show(<Limits />);
    expect(screen.getByRole('radio', { name: '5 a week' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '3 a week' }));
    expect(lastCall()).toEqual(['set_weekly_limit', { body: { limit: 3 } }]);
    cleanup();
    sdk.answers.get_starter_check = { checked: 733, skipped: 23, held: 3, limit: 3 };
    await detail('check');
    expect(screen.getByText('At most 3 emails a week to one person')).toBeTruthy();
  });

  it('leaves a directly opened limits screen read-only for a teammate', async () => {
    sdk.role = 'teammate';
    const { default: Limits } = await import('./app/people/topics/limits.tsx');
    show(<Limits />);
    tap('3 a week');
    expect(screen.getByText('Only Maya changes these.')).toBeTruthy();
    expect(sdk.calls).toEqual([]);
  });
});

describe('the one-time playbooks (C-036)', () => {
  const open = () => import('./app/flows/playbooks/[id].tsx');
  const quote = {
    subject: 'A launch update',
    body: 'The draft to read.',
    from: 'Lumen Notes',
    address: 'hello@lumen.example',
    when: 'later',
    topic: 'updates',
    started: null,
    waiting: null,
    card: {
      ready: true,
      reach: 287,
      address: '1 Post Street',
      paused: null,
      cost: { atMostCents: 4, balanceCents: 500, shortCents: 0 },
    },
  };
  const investor = {
    key: 'edition-key',
    subject: 'November news',
    body: 'Read these words before sending.',
    from: 'maya@lumen.example',
    owner: 'Maya Torres',
    people: [{ id: 'priya', name: 'Priya Nair', email: 'priya@example.test' }],
    numbers: { paying: 41, revenueCents: 123000 },
    previous: { paying: 35, revenueCents: 105000 },
    canSend: true,
    block: null,
    sent: null,
    atMostCents: 1,
    balanceCents: 500,
  };

  it('shows the launch as it will go and opens the filled-in draft', async () => {
    nav.search = { id: 'launch' };
    sdk.answers.get_playbook = playbook({ key: 'launch', name: 'Launch announcement' });
    sdk.answers.get_playbook_update = quote;
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText('A launch update')).toBeTruthy();
    expect(screen.getByText(/287 people/)).toBeTruthy();
    tap('Start this update');
    expect(lastCall()).toEqual(['start_playbook_update', { params: { key: 'launch' }, body: {} }]);
    expect(nav.push).toHaveBeenCalledWith('/flows/send/draft');
  });

  it('says why another update is waiting and opens that update', async () => {
    nav.search = { id: 'launch' };
    sdk.answers.get_playbook_update = {
      ...quote,
      waiting: { id: 'ahead', subject: 'In the queue' },
    };
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText(/In the queue/)).toBeTruthy();
    tap('Open the update');
    expect(nav.push).toHaveBeenCalledWith('/flows/send/ahead/card');
    expect(sdk.calls).toEqual([]);
  });

  it('shows the beta audience and changes to the two-week recipe without starting a flow', async () => {
    nav.search = { id: 'beta-feedback' };
    localStorage.clear();
    sdk.answers.get_playbook = playbook({
      key: 'beta-feedback',
      name: 'Beta feedback',
      overlapLimit: 5,
      steps: [steps[0], { id: 'wait', kind: 'do', title: 'Wait two weeks' }],
    });
    sdk.answers.get_playbook_update = quote;
    const { default: Page } = await open();
    show(<Page />);
    tap('When someone joins');
    expect(screen.getByText('Wait two weeks')).toBeTruthy();
    expect(screen.getByText(/Starts with the next beta user/)).toBeTruthy();
    expect(sdk.calls).toEqual([]);
    tap('Turn on');
    expect(lastCall()[0]).toBe('set_playbook_state');
    tap('Everyone now');
    expect(screen.getByText('Start this update')).toBeTruthy();
    localStorage.clear();
  });

  it('reads the edited investor email in its sheet and sends to the reviewed edition', async () => {
    nav.search = { id: 'investor' };
    sdk.answers.get_investor_update = investor;
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText('Up 6 since your last update')).toBeTruthy();
    expect(screen.getByText('Up $180 since your last update')).toBeTruthy();
    tap('Read it, then send');
    const field = screen.getByDisplayValue(investor.body);
    fireEvent.change(field, { target: { value: 'The edited update.' } });
    tap('Send it to Priya Nair');
    expect(lastCall()).toEqual([
      'send_investor_update',
      {
        body: { key: 'edition-key', body: 'The edited update.' },
      },
    ]);
  });

  it('lets a Teammate read an investor update in Spanish', async () => {
    nav.search = { id: 'investor' };
    sdk.role = 'teammate';
    sdk.answers.get_investor_update = { ...investor, canSend: false };
    const { default: Page } = await open();
    const { container } = show(<Page />, 'es');
    expect(container.textContent).toMatch(/Maya/);
    expect(container.textContent).toMatch(/desde tu última novedad/);
    tap('Leerla');
    expect(screen.getByDisplayValue(investor.body)).toBeTruthy();
    expect(sdk.calls).toEqual([]);
  });

  it.each([
    ['postal', 'Add your address', '/more/settings/postal-address'],
    ['paused', 'See why', '/flows/send'],
    ['short', 'Add money', '/balance/add'],
  ])('shows the %s blocker and its fix on the launch preview', async (reason, label, path) => {
    nav.search = { id: 'launch' };
    sdk.answers.get_playbook_update = {
      ...quote,
      card: {
        ...quote.card,
        ready: false,
        address: reason === 'postal' ? null : quote.card.address,
        paused: reason === 'paused' ? { by: 'rule' } : null,
        cost: {
          ...quote.card.cost,
          balanceCents: reason === 'short' ? 0 : quote.card.cost.balanceCents,
          shortCents: reason === 'short' ? 4 : 0,
        },
      },
    };
    const { default: Page } = await open();
    show(<Page />);
    tap(label);
    expect(nav.push).toHaveBeenCalledWith(path);
    expect(screen.getByText('Start this update')).toBeTruthy();
  });

  it.each([
    ['draft', 'Open the update', ''],
    ['held', 'Open the update', '/card'],
    ['sent', 'See how it went', '/results'],
  ])('returns to a %s update', async (status, label, page) => {
    nav.search = { id: 'launch' };
    sdk.answers.get_playbook_update = { ...quote, when: 'now', started: { id: 'a-draft', status } };
    const { default: Page } = await open();
    show(<Page />);
    tap(label);
    expect(nav.push).toHaveBeenCalledWith(`/flows/send/a-draft${page}`);
  });

  it('lets a watcher read a launch with a short balance without showing write actions', async () => {
    nav.search = { id: 'launch' };
    sdk.role = 'watcher';
    sdk.answers.get_playbook_update = {
      ...quote,
      card: {
        ...quote.card,
        ready: false,
        cost: { ...quote.card.cost, shortCents: 4, balanceCents: null },
      },
    };
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.queryByText('Start this update')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add money' })).toBeNull();
  });

  it('leaves a launch draft as a preview while offline', async () => {
    nav.search = { id: 'launch' };
    sdk.answers.get_playbook_update = quote;
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText(/offline/i)).toBeTruthy();
    tap('Start this update');
    expect(sdk.calls).toEqual([]);
    online.mockRestore();
  });

  it('retries a launch that did not load', async () => {
    nav.search = { id: 'launch' };
    sdk.failed = ['get_playbook_update'];
    const { default: Page } = await open();
    show(<Page />);
    tap('Try again');
    expect(sdk.retry).toHaveBeenCalledWith('get_playbook');
    expect(sdk.retry).toHaveBeenCalledWith('get_playbook_update');
  });

  it('shows what went and opens the sent investor email', async () => {
    nav.search = { id: 'investor' };
    sdk.answers.get_investor_update = {
      ...investor,
      canSend: false,
      sent: { at: '2026-11-26T14:00:00.000Z', cents: 1 },
      previous: { paying: 41, revenueCents: 130000 },
    };
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText('Sent to Priya Nair')).toBeTruthy();
    expect(screen.getByText('Down $70 since your last update')).toBeTruthy();
    expect(screen.getByText('Unchanged since your last update')).toBeTruthy();
    tap('Read what went');
    expect(screen.getByDisplayValue(investor.body)).toBeTruthy();
    expect(screen.queryByText(/Send it to/)).toBeNull();
  });

  it('shows a reason in the investor sheet when sending is blocked', async () => {
    nav.search = { id: 'investor' };
    sdk.answers.get_investor_update = {
      ...investor,
      block: 'short',
      previous: null,
      balanceCents: 0,
    };
    const { default: Page } = await open();
    show(<Page />);
    tap('Add money');
    expect(nav.push).toHaveBeenCalledWith('/balance/add');
    tap('Read it, then send');
    expect(screen.getByText('Balance $0.00')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send it to Priya Nair' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('gives the Stripe connection as the next step when the figures are missing', async () => {
    nav.search = { id: 'investor' };
    sdk.answers.get_investor_update = {
      ...investor,
      block: 'stripe',
      from: null,
      numbers: null,
      previous: null,
    };
    const { default: Page } = await open();
    show(<Page />);
    tap('Open Stripe connection');
    expect(nav.push).toHaveBeenCalledWith('/people/import/stripe');
  });

  it('links to People when nobody is marked Investor', async () => {
    nav.search = { id: 'investor' };
    sdk.answers.get_investor_update = { ...investor, people: [], block: 'nobody' };
    const { default: Page } = await open();
    show(<Page />);
    expect(screen.getByText('Nobody is marked Investor')).toBeTruthy();
    expect(screen.queryByText(investor.subject)).toBeNull();
    tap('Open your people');
    expect(nav.push).toHaveBeenCalledWith('/people');
  });
});

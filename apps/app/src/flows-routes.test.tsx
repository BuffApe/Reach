// Flows (C-068): the approved views, wired to what the flow engine answers. The shell, the API client and
// the router are doubles; what the screens ask, what they save, where they go and what they say is tested.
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
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  results: {} as Record<string, unknown>,
  failed: [] as string[],
  loading: false,
  refetch: vi.fn(),
  asked: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
  reset: vi.fn(),
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({ user: { name: 'Maya Torres' } }),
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
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.(sdk.results[route.name]);
    },
    isPending: false,
    isError: sdk.failed.includes(route.name),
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
/** Her sentence's box, the screen's first thing, with no label over it (SEND-17). */
const box = () =>
  screen.getByPlaceholderText('For example: when a trial ends, email them twice, then tell me.');
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
/** A step's pencil, which opens its sheet (SEND-03). */
const pencil = (title: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Edit ${title}` }));
/** The step sheet's Remove, alone at its end. */
const remove = () => fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
/** The steps the last call saved. */
const saved = () => {
  const [, input] = sdk.calls.at(-1) ?? ['', { body: { steps: [] } }];
  return (input as { body: { steps: { kind: string; settings: { subject?: string } }[] } }).body
    .steps;
};

const choices = {
  starters: [
    { id: 'welcome', name: 'Welcome new people', preview: 'When someone joins, a welcome.' },
    { id: 'trial', name: 'Follow up after a trial ends', preview: 'Two emails, then tell me.' },
    { id: 'thanks', name: 'Thank someone who pays', preview: 'A short thank-you.' },
  ],
  messages: [
    { id: 'welcome', subject: 'Welcome', body: 'Hi, and welcome.' },
    { id: 'trial_ended', subject: 'Your trial has ended', body: 'Hi, your trial has ended.' },
    { id: 'thanks', subject: 'Thank you', body: 'Hi, thank you.' },
  ],
  events: [
    { id: 'signed_up', name: 'Someone joins' },
    { id: 'trial_ended', name: 'A trial ends without paying' },
  ],
};
const send = (subject: string, body: string, transactional = false) => ({
  kind: 'send',
  settings: { channel: 'email', topic: 'updates', transactional, subject, body },
});
const wait = (minutes: number) => ({ kind: 'wait', settings: { minutes } });
const alert = (text: string) => ({ kind: 'alert', settings: { text } });
const counts = (over: object = {}) => ({
  inIt: 0,
  finished: 0,
  held: 0,
  sent: 0,
  replied: 0,
  stopped: 0,
  ...over,
});
const flow = (
  id: string,
  name: string,
  state: 'draft' | 'on' | 'paused',
  trigger: object,
  steps: object[],
  c: object = {},
) => ({
  id,
  name,
  stops: { reply: true, events: [] as string[] },
  state,
  trigger,
  source: 'owner',
  steps: steps.map((step, position) => ({ position, ...step })),
  counts: counts(c),
});
const welcome = flow(
  'f-welcome',
  'Welcome new people',
  'on',
  { kind: 'event', event: 'signed_up' },
  [send('Welcome', 'Hi, and welcome.'), alert('Someone got it.')],
  { inIt: 4, finished: 14, sent: 14 },
);
const trial = flow(
  'f-trial',
  'Follow up after a trial ends',
  'on',
  { kind: 'event', event: 'trial_ended' },
  [wait(2880), send('Your trial has ended', 'Hi, your trial has ended.')],
  { inIt: 3, held: 2 },
);
const dark = flow('f-dark', 'Dark mode email', 'paused', { kind: 'manual' }, [
  send('Dark mode', 'Hi.'),
]);
const connected = {
  source: { id: 's1', name: 'Lumen Notes', hint: 'a1b2', createdAt: '2026-11-01T00:00:00.000Z' },
  events: [],
  zone: 'America/New_York',
};
/** Her product's last events, newest first, a test among them (C-138: what a wait or a stop names). */
const productEvents = {
  ...connected,
  events: ['setup_done', 'order_paid', 'test_event', 'setup_done'].map((name, i) => ({
    id: `e${i}`,
    name,
    who: null,
    said: null,
    test: name === 'test_event',
    origin: 'product',
    at: new Date(Date.UTC(2026, 10, 20, 12 - i)).toISOString(),
  })),
};

beforeEach(() => {
  sdk.answers = {
    list_flows: { items: [welcome, trial, dark] },
    get_recipe_choices: choices,
    get_events: connected,
    get_balance: { balanceCents: 199, level: 'ok' },
  };
  sdk.results = {};
  sdk.failed = [];
  sdk.loading = false;
  sdk.asked = {};
  nav.search = {};
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  cleanup();
  vi.clearAllMocks();
});

describe('Flows', () => {
  const open = () => import('./app/flows/index.tsx');

  it('lists what is running, waiting for her and off, each as a short recipe', async () => {
    const { default: Flows } = await open();
    show(<Flows />);
    // Each group's title once: no row repeats it (SEND-05). What each sent is at its end, and
    // only the one that waits for her has a chip.
    expect(screen.getAllByText('Running')).toHaveLength(1);
    expect(screen.getAllByText('Waiting for you')).toHaveLength(1);
    expect(screen.getAllByText('Off')).toHaveLength(1);
    expect(screen.getByText('14 sent')).toBeTruthy();
    expect(screen.getAllByText('Needs you')).toHaveLength(1);
    expect(screen.getByText('Someone joins · Send "Welcome" · Tell the team')).toBeTruthy();
    expect(
      screen.getByText('A trial ends without paying · Wait 2 days · Send "Your trial has ended"'),
    ).toBeTruthy();
    expect(screen.getByText('You or your product start it · Send "Dark mode"')).toBeTruthy();
  });

  it('opens one, starts a new one, and goes back to Reaches', async () => {
    const { default: Flows } = await open();
    show(<Flows />);
    tap('Dark mode email');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/f-dark');
    tap('New flow');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/new');
    tap('Templates');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/templates');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/reaches');
  });

  it('says there are none, and in Spanish', async () => {
    sdk.answers = { ...sdk.answers, list_flows: { items: [] } };
    const { default: Flows } = await open();
    show(<Flows />);
    expect(screen.getByText('No flows yet')).toBeTruthy();
    cleanup();
    sdk.answers = { ...sdk.answers, list_flows: { items: [welcome] } };
    show(<Flows />, 'es');
    // The words of each step are hers; the names of events come from the choices (English here).
    expect(screen.getByText('Someone joins · Enviar «Welcome» · Avisar al equipo')).toBeTruthy();
  });

  it('shows a failed load with a retry, and the loading state', async () => {
    const { default: Flows } = await open();
    sdk.failed = ['list_flows'];
    show(<Flows />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    cleanup();
    sdk.failed = [];
    sdk.loading = true;
    show(<Flows />);
    expect(screen.queryByText('Running')).toBeNull();
  });
});

describe('Reaches', () => {
  it('asks what to tell people, and has a row that opens Flows with how many run and wait', async () => {
    const { default: Reaches } = await import('./app/reaches.tsx');
    show(<Reaches />);
    expect(screen.getByPlaceholderText('What do you want to tell people?')).toBeTruthy();
    expect(screen.getByText('1 running, 1 waiting')).toBeTruthy();
    tap('Flows');
    expect(nav.push).toHaveBeenLastCalledWith('/flows');
    cleanup();
    sdk.answers = { ...sdk.answers, list_flows: { items: [] } };
    show(<Reaches />);
    expect(screen.getByText('What runs on its own, and what is waiting for you')).toBeTruthy();
  });
});

describe('One flow', () => {
  const open = () => import('./app/flows/[id].tsx');
  const see = (f: object) => {
    sdk.answers = { ...sdk.answers, get_flow: { flow: f } };
    nav.search = { id: (f as { id: string }).id };
  };

  it('opens the welcome playbook from the flow that runs it', async () => {
    see({ ...welcome, managed: 'welcome', state: 'paused' });
    const { default: Flow } = await open();
    show(<Flow />);
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
    tap('Open welcome playbook');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/playbooks/welcome');
  });

  it('says who gets in, where they come from, who is in it and what it costs', async () => {
    see(welcome);
    sdk.answers = {
      ...sdk.answers,
      get_events: {
        ...connected,
        events: [
          {
            id: 'e1',
            name: 'signed_up',
            who: 'Ana',
            said: null,
            test: false,
            origin: 'product',
            at: new Date(Date.now() - 6 * 60_000).toISOString(),
          },
        ],
      },
    };
    const { default: Flow } = await open();
    show(<Flow />);
    expect(sdk.asked.get_flow).toEqual({ params: { id: 'f-welcome' } });
    expect(screen.getAllByText('Welcome new people').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Anyone your product tells us about: Someone joins · about/),
    ).toBeTruthy();
    expect(screen.getByText('In it now 4 · Finished 14 · Replied 0')).toBeTruthy();
    // Where they come from, who it goes to and what it costs sit behind one fold row; when they
    // leave is "Stop when…", under the steps (C-138).
    tap('Who, where from, and cost');
    expect(
      screen.getByText('From your product: when Someone joins, last one 6 minutes ago'),
    ).toBeTruthy();
    expect(screen.getByText(/14 emails so far/)).toBeTruthy();
    expect(screen.getByText('14 sent so far')).toBeTruthy();
    // Each step in its own words.
    expect(screen.getByText('Send "Welcome"')).toBeTruthy();
    expect(screen.getByText('Tell the team')).toBeTruthy();
    tap('See who is in it');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/f-welcome/people');
    tap(/From your product/);
    expect(nav.push).toHaveBeenLastCalledWith('/people/sources');
  });

  it('says the address an email goes from, and Sent from changes it (C-144)', async () => {
    const line = (id: string, address: string) => ({
      id,
      kind: 'email',
      address,
      status: 'active',
      personal: false,
      ready: true,
    });
    sdk.answers = {
      ...sdk.answers,
      list_lines: {
        items: [line('l-hello', 'hello@lumen.example'), line('l-help', 'help@lumen.example')],
        nextCursor: null,
      },
    };
    see(dark);
    const { default: Flow } = await open();
    show(<Flow />);
    // Nothing names a line: it goes from the workspace's own.
    expect(screen.getByText('From hello@lumen.example')).toBeTruthy();
    pencil('Send "Dark mode"');
    expect(screen.getByText('Sent from')).toBeTruthy();
    tap('help@lumen.example');
    const [step] = saved() as unknown as { settings: { line?: string } }[];
    expect(step?.settings.line).toBe('l-help');
  });

  // The flow's own switch comes first; "They reply" is below it.
  const flowSwitch = () => screen.getAllByRole('switch')[0] as HTMLElement;

  it('turns it off, and on, with the switch', async () => {
    see(welcome);
    const { default: Flow } = await open();
    show(<Flow />);
    fireEvent.click(flowSwitch());
    expect(sdk.calls).toEqual([
      ['set_flow_state', { params: { id: 'f-welcome' }, body: { state: 'paused' } }],
    ]);
    cleanup();
    sdk.calls = [];
    see(dark);
    show(<Flow />);
    tap('Who, where from, and cost');
    expect(screen.getByText('You or your product start it, one person at a time')).toBeTruthy();
    fireEvent.click(flowSwitch());
    expect(sdk.calls).toEqual([
      ['set_flow_state', { params: { id: 'f-dark' }, body: { state: 'on' } }],
    ]);
  });

  it('cannot be turned on while her product has no events connected', async () => {
    see(
      flow('f-x', 'Welcome', 'draft', { kind: 'event', event: 'signed_up' }, [
        send('Welcome', 'Hi.'),
      ]),
    );
    sdk.answers = { ...sdk.answers, get_events: { source: null, events: [] } };
    const { default: Flow } = await open();
    show(<Flow />);
    expect(screen.getByText('Your product’s events are not connected')).toBeTruthy();
    // The switch does nothing: nobody can get in yet.
    fireEvent.click(flowSwitch());
    expect(sdk.calls).toEqual([]);
    tap('Connect events');
    expect(nav.push).toHaveBeenLastCalledWith('/people/sources');
  });

  it('says a send is held, and warns when another flow already does the same job', async () => {
    see(
      flow('f-copy', 'Trial copy', 'paused', { kind: 'event', event: 'trial_ended' }, [
        send('Your trial has ended', 'Hi.'),
      ]),
    );
    const { default: Flow } = await open();
    show(<Flow />);
    expect(screen.getByText('“Follow up after a trial ends” is already on')).toBeTruthy();
    cleanup();
    see(trial);
    show(<Flow />);
    expect(screen.getByText('Some sends are held')).toBeTruthy();
    expect(screen.getByText(/2 sends are held/)).toBeTruthy();
  });

  it('only reads while it is on: no pencil, no Add a step', async () => {
    see(trial);
    const { default: Flow } = await open();
    show(<Flow />);
    expect(screen.getByText('To change its steps, turn it off first.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit Then, 2 days later' })).toBeNull();
    expect(screen.queryByText('Add a step')).toBeNull();
  });

  it('changes how long it waits, which message, and what starts it, and saves each at once', async () => {
    see({ ...trial, state: 'paused' });
    const { default: Flow } = await open();
    show(<Flow />);
    // The wait reads its timing back, and its sheet sets any length (C-138).
    pencil('Then, 2 days later');
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '3' } });
    expect(sdk.calls.at(-1)).toEqual([
      'update_flow',
      {
        params: { id: 'f-trial' },
        body: {
          steps: [wait(4320), send('Your trial has ended', 'Hi, your trial has ended.')],
        },
      },
    ]);
    tap('Done');
    pencil('Send "Your trial has ended"');
    tap('Welcome');
    expect(saved()[1]?.settings.subject).toBe('Welcome');
    tap('Done');
    // The start picker (C-136) says a product's start as its own name: the approved prototype's words.
    pencil('Your product sends trial_ended');
    tap('You or your product start it');
    expect(sdk.calls.at(-1)).toEqual([
      'update_flow',
      { params: { id: 'f-trial' }, body: { trigger: { kind: 'manual' } } },
    ]);
  });

  it('sends one of her templates from the Send step, and back to an email Reach wrote (C-135)', async () => {
    sdk.answers = {
      ...sdk.answers,
      list_templates: {
        templates: [
          {
            id: 'tpl-1',
            purpose: 'transactional',
            channel: 'email',
            name: 'Receipt',
            lineId: null,
            current: 1,
            last: null,
            usedBy: [],
            opening: 'Hi {first name}, thanks for your order.',
          },
        ],
      },
    };
    see({ ...trial, state: 'paused' });
    const { default: Flow } = await open();
    show(<Flow />);
    pencil('Send "Your trial has ended"');
    expect(screen.getByText('Your templates')).toBeTruthy();
    expect(screen.getByText('Written by Reach')).toBeTruthy();
    tap('Receipt');
    expect(saved()[1]).toEqual({
      kind: 'send',
      settings: {
        channel: 'email',
        topic: 'updates',
        transactional: true,
        subject: '',
        template: 'tpl-1',
      },
    });
    tap('Thank you');
    expect(saved()[1]?.settings).toMatchObject({ subject: 'Thank you', body: 'Hi, thank you.' });
    tap('Done');
  });

  it('asks to be turned on again once it was changed while off (C-135)', async () => {
    const activation = { at: '2026-11-20T10:00:00.000Z', by: null, changedSince: true };
    see({ ...trial, state: 'paused', activation });
    const { default: Flow } = await open();
    show(<Flow />);
    expect(screen.getByText('Turn it on again to use your changes')).toBeTruthy();
    cleanup();
    see({ ...trial, state: 'paused', activation: { ...activation, changedSince: false } });
    show(<Flow />);
    expect(screen.queryByText('Turn it on again to use your changes')).toBeNull();
  });

  it('moves a step, removes it and puts it back, and adds one', async () => {
    see({ ...welcome, state: 'paused' });
    const { default: Flow } = await open();
    show(<Flow />);
    pencil('Tell the team');
    tap('Move up');
    expect(saved().map((s) => s.kind)).toEqual(['alert', 'send']);
    remove();
    // The row that was open goes, and the list has one step left (the data here does not change by itself).
    expect(saved()).toHaveLength(1);
    tap('Undo');
    // Put back where it was: on the list the screen has (it does not change by itself here), 3.
    expect(saved()).toHaveLength(3);
    expect(screen.queryByText('Undo')).toBeNull();
    // Add a step offers a wait, a Decide or telling her (C-144): nothing is added until she picks.
    const before = sdk.calls.length;
    tap('Add a step');
    expect(sdk.calls).toHaveLength(before);
    expect(
      screen.getByText('A while, a time on their clock, or until they do something'),
    ).toBeTruthy();
    tap('Decide');
    // Last, and with no wait for something before it, it checks the last email.
    expect(saved().at(-1)).toEqual({
      kind: 'decide',
      settings: { when: { unopened: true }, ifMatch: 'end', otherwise: 'go' },
    });
  });

  it('adds a wait of a day from Add a step, and its sheet opens on it (C-144)', async () => {
    see({ ...welcome, state: 'paused' });
    const { default: Flow } = await open();
    show(<Flow />);
    tap('Add a step');
    tap('Wait');
    expect(saved().at(-1)).toEqual({ kind: 'wait', settings: { minutes: 1440 } });
    cleanup();
    sdk.calls = [];
    show(<Flow />);
    tap('Add a step');
    tap('Tell me');
    expect(saved().at(-1)).toMatchObject({ kind: 'alert' });
  });

  it('keeps one step at least, and shows a failed save with a retry', async () => {
    see(dark);
    const { default: Flow } = await open();
    show(<Flow />);
    pencil('Send "Dark mode"');
    remove();
    expect(sdk.calls).toEqual([]);
    cleanup();
    sdk.failed = ['update_flow'];
    show(<Flow />);
    tap('Try again');
    expect(sdk.reset).toHaveBeenCalled();
  });

  it('goes back to the list', async () => {
    see(dark);
    const { default: Flow } = await open();
    show(<Flow />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/flows');
  });
});

describe('Who is in a flow', () => {
  it('names those in it with where they are, and those who finished, with the rest counted', async () => {
    nav.search = { id: 'f-welcome' };
    sdk.answers = {
      ...sdk.answers,
      get_flow: { flow: welcome },
      get_flow_people: {
        inIt: [
          // Monday 23 November, 9 am in Madrid: their time, not the phone's.
          {
            id: 'p1',
            name: 'Priya Nair',
            held: false,
            nextAt: '2026-11-23T08:00:00.000Z',
            zone: 'Europe/Madrid',
          },
          { id: 'p2', name: 'Theo Rossi', held: true, heldFor: null, nextAt: null, zone: null },
          { id: 'p3', name: '', held: false, heldFor: null, nextAt: null, zone: null },
          // Held for the value its email waits for, said on one line (C-144).
          {
            id: 'p5',
            name: 'Lena Park',
            held: true,
            heldFor: 'plan name',
            nextAt: null,
            zone: null,
          },
        ],
        finished: [{ id: 'p4', name: 'Ana Ruiz' }],
        finishedMore: 13,
        replied: [],
        stopped: [],
      },
    };
    const { default: People } = await import('./app/flows/[id]/people.tsx');
    show(<People />);
    expect(screen.getByText('Priya Nair')).toBeTruthy();
    expect(screen.getByText('Next email, their time')).toBeTruthy();
    expect(screen.getByText('Monday, 9:00 AM')).toBeTruthy();
    expect(screen.getByText(/^Held · a send waits/)).toBeTruthy();
    expect(screen.getByText('Held · no plan name yet')).toBeTruthy();
    expect(screen.getByText(/^In it · on its way/)).toBeTruthy();
    expect(screen.getByText('Ana Ruiz')).toBeTruthy();
    expect(screen.getByText('and 13 more')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it('names who replied and who it stopped for early, each with why and when (C-138)', async () => {
    nav.search = { id: 'f-welcome' };
    sdk.answers = {
      ...sdk.answers,
      get_flow: {
        flow: { ...welcome, counts: counts({ inIt: 1, finished: 6, replied: 1, stopped: 3 }) },
      },
      get_flow_people: {
        inIt: [],
        finished: [],
        finishedMore: 0,
        replied: [{ id: 'p1', name: 'Dana Kim', at: '2026-11-25T14:12:00.000Z' }],
        stopped: [
          {
            id: 'p2',
            name: 'Theo Park',
            why: 'event',
            event: 'order_paid',
            at: '2026-11-24T19:48:00.000Z',
          },
          {
            id: 'p3',
            name: 'Priya Nair',
            why: 'waited',
            event: 'setup_done',
            at: '2026-11-22T17:02:00.000Z',
          },
          { id: 'p4', name: '', why: 'unsubscribed', event: null, at: '2026-11-21T10:00:00.000Z' },
        ],
      },
    };
    const { default: People } = await import('./app/flows/[id]/people.tsx');
    show(<People />);
    expect(screen.getByText('In it now 1 · Finished 6 · Replied 1 · Stopped 3')).toBeTruthy();
    expect(screen.getByText('Stopped early')).toBeTruthy();
    expect(screen.getByText('Dana Kim')).toBeTruthy();
    expect(screen.getByText('Nov 25')).toBeTruthy();
    expect(screen.getByText('Paid')).toBeTruthy();
    expect(screen.getByText('Did setup_done')).toBeTruthy();
    expect(screen.getByText('Unsubscribed')).toBeTruthy();
    expect(screen.getByText('Nov 24')).toBeTruthy();
  });
});

describe('A new flow', () => {
  const open = () => import('./app/flows/new.tsx');
  const trialRecipe = {
    understood: true,
    name: 'Follow up after a trial ends',
    trigger: { kind: 'event', event: 'trial_ended' },
    steps: [
      wait(2880),
      send('Your trial has ended', 'Hi, your trial has ended.'),
      alert('Someone got it.'),
    ],
  };

  it('starts from a starting point, shows the recipe back, and makes nothing until she confirms', async () => {
    sdk.results = { make_recipe: trialRecipe, create_flow: { flow: { id: 'f-new' } } };
    sdk.answers = { ...sdk.answers, get_events: productEvents };
    const { default: FlowNew } = await open();
    show(<FlowNew />);
    tap('Follow up after a trial ends');
    expect(sdk.calls).toEqual([['make_recipe', { body: { starter: 'trial' } }]]);
    expect(screen.getByText('Then, 2 days later')).toBeTruthy();
    expect(screen.getByText('Send "Your trial has ended"')).toBeTruthy();
    // Nothing made yet.
    expect(sdk.calls.some(([name]) => name === 'create_flow')).toBe(false);
    // The stop rules she sets before it is made go with it (C-138).
    tap('Add an event');
    tap('order_paid');
    tap('Use this recipe');
    expect(sdk.calls.at(-1)).toEqual([
      'create_flow',
      {
        body: {
          name: trialRecipe.name,
          trigger: trialRecipe.trigger,
          steps: trialRecipe.steps,
          stops: { reply: true, events: ['order_paid'] },
        },
      },
    ]);
    expect(nav.replace).toHaveBeenLastCalledWith('/flows/f-new');
  });

  it('reads her sentence, shows it back for her to check, and asks to choose when it cannot', async () => {
    sdk.results = { make_recipe: trialRecipe, create_flow: { flow: { id: 'f-said' } } };
    const { default: FlowNew } = await open();
    show(<FlowNew />);
    const said = "When someone's trial ends without paying, email them twice, then tell me.";
    fireEvent.change(box(), { target: { value: said } });
    tap('Make the steps');
    expect(sdk.calls).toEqual([['make_recipe', { body: { sentence: said } }]]);
    expect(screen.getByText(`You said: “${said}”`)).toBeTruthy();
    tap('Looks right');
    expect(sdk.calls.at(-1)?.[0]).toBe('create_flow');
    cleanup();
    sdk.calls = [];
    sdk.results = {
      make_recipe: { understood: false, name: '', trigger: { kind: 'manual' }, steps: [] },
    };
    show(<FlowNew />);
    fireEvent.change(box(), {
      target: { value: 'Make my customers love me.' },
    });
    tap('Make the steps');
    expect(
      screen.getByText("We couldn't turn that into steps. Try saying it another way."),
    ).toBeTruthy();
    // Nothing typed asks nothing.
    cleanup();
    sdk.calls = [];
    show(<FlowNew />);
    tap('Make the steps');
    expect(sdk.calls).toEqual([]);
  });

  it('says when a running flow does the same job, and turns it off from here', async () => {
    sdk.results = { make_recipe: trialRecipe, set_flow_state: { flow: trial } };
    const { default: FlowNew } = await open();
    show(<FlowNew />);
    tap('Follow up after a trial ends');
    expect(screen.getByText('“Follow up after a trial ends” is already on')).toBeTruthy();
    tap('“Follow up after a trial ends” is already on');
    tap('Turn that one off');
    expect(sdk.calls.at(-1)).toEqual([
      'set_flow_state',
      { params: { id: 'f-trial' }, body: { state: 'paused' } },
    ]);
    expect(screen.getByText('“Follow up after a trial ends” is off')).toBeTruthy();
  });

  it('edits the recipe before it is made, and goes back to the list', async () => {
    sdk.results = { make_recipe: trialRecipe };
    sdk.answers = { ...sdk.answers, list_flows: { items: [] } };
    const { default: FlowNew } = await open();
    show(<FlowNew />);
    tap('Welcome new people');
    pencil('Then, 2 days later');
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '3' } });
    tap('Move down');
    remove();
    tap('Undo');
    tap('Add a step');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/flows');
  });

  it('starts blank, adds its first step, and makes a flow that starts by hand', async () => {
    sdk.results = { create_flow: { flow: { id: 'f-blank' } } };
    const { default: FlowNew } = await open();
    show(<FlowNew />);
    // Nothing is made, and nothing can be confirmed, until there is a step: the last way in opens
    // Add a step, a wait, a Decide or telling her (C-144).
    tap('Step by step');
    expect(screen.queryByText('Tell the team')).toBeNull();
    tap('Tell me');
    expect(screen.getAllByText('Tell the team').length).toBeGreaterThan(0);
    expect(screen.getByText('You or your product start it')).toBeTruthy();
    tap('Use this recipe');
    expect(sdk.calls.at(-1)).toEqual([
      'create_flow',
      {
        body: {
          name: 'My flow',
          trigger: { kind: 'manual' },
          steps: [{ kind: 'alert', settings: { text: 'A flow you made needs a look.' } }],
          stops: { reply: true, events: [] },
        },
      },
    ]);
    expect(nav.replace).toHaveBeenLastCalledWith('/flows/f-blank');
  });

  it('shows a failed load or a failed make with a retry', async () => {
    const { default: FlowNew } = await open();
    sdk.failed = ['make_recipe'];
    show(<FlowNew />);
    tap('Try again');
    expect(sdk.reset).toHaveBeenCalled();
    cleanup();
    sdk.failed = ['get_recipe_choices'];
    show(<FlowNew />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
  });
});

describe('Flows, more states', () => {
  const openFlow = () => import('./app/flows/[id].tsx');

  it('says whom a receipt goes to, and what starts one by hand or at a time', async () => {
    const receipt = flow('f-receipt', 'Receipts', 'on', { kind: 'manual' }, [
      send('Receipt', 'Thanks.', true),
    ]);
    sdk.answers = { ...sdk.answers, get_flow: { flow: receipt } };
    nav.search = { id: 'f-receipt' };
    const { default: Flow } = await openFlow();
    show(<Flow />);
    tap('Who, where from, and cost');
    expect(screen.getByText(/^Everyone it is for/)).toBeTruthy();
    expect(screen.getByText(/Anyone you or your product starts it for/)).toBeTruthy();
    cleanup();
    const timed = flow(
      'f-time',
      'Mondays',
      'draft',
      { kind: 'time', at: '09:00', when: { kind: 'weekly', day: 'mon' } },
      [alert('Look')],
    );
    sdk.answers = { ...sdk.answers, get_flow: { flow: timed } };
    nav.search = { id: 'f-time' };
    show(<Flow />);
    tap('Who, where from, and cost');
    expect(screen.getByText("At a set time, on each person's own clock")).toBeTruthy();
  });

  it('shows a flow that has not answered yet as loading, and a failed switch with a retry', async () => {
    nav.search = { id: 'f-dark' };
    sdk.loading = true;
    const { default: Flow } = await openFlow();
    show(<Flow />);
    expect(screen.queryByText('Send "Dark mode"')).toBeNull();
    cleanup();
    sdk.loading = false;
    sdk.answers = { ...sdk.answers, get_flow: { flow: dark } };
    sdk.failed = ['set_flow_state'];
    show(<Flow />);
    tap('Try again');
    expect(sdk.reset).toHaveBeenCalled();
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('says nobody is in a flow, loads, fails with a retry, and goes back to the flow', async () => {
    nav.search = { id: 'f-dark' };
    sdk.answers = {
      ...sdk.answers,
      get_flow: { flow: dark },
      get_flow_people: { inIt: [], finished: [], finishedMore: 0, replied: [], stopped: [] },
    };
    const { default: People } = await import('./app/flows/[id]/people.tsx');
    show(<People />);
    expect(screen.getByText('Nobody is in it right now.')).toBeTruthy();
    cleanup();
    sdk.failed = ['get_flow_people'];
    show(<People />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    cleanup();
    sdk.failed = [];
    sdk.loading = true;
    show(<People />);
    expect(screen.queryByText('Nobody is in it right now.')).toBeNull();
    cleanup();
    sdk.loading = false;
    nav.canGoBack.mockReturnValue(false);
    show(<People />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/flows/f-dark');
  });
});

describe('Timing you can set (C-138)', () => {
  const open = () => import('./app/flows/[id].tsx');
  const waitForSetup = { kind: 'wait', settings: { event: 'setup_done', withinMinutes: 7200 } };
  const didSetup = {
    kind: 'decide',
    settings: { when: { waited: true }, ifMatch: 'end', otherwise: 'go' },
  };
  const morning = { kind: 'wait', settings: { at: '09:00', weekdays: true } };
  const nudge = send('Finish setting up', 'Hi.');
  /** Her onboarding flow: wait for setup, Decide, the morning, the nudge; it stops for a reply or a payment. */
  const onboarding = (state: 'on' | 'paused') => ({
    ...flow('f-onb', 'Help new people finish setup', state, { kind: 'event', event: 'signed_up' }, [
      waitForSetup,
      didSetup,
      morning,
      nudge,
    ]),
    stops: { reply: true, events: ['order_paid'] },
  });
  const see = (f: object) => {
    sdk.answers = { ...sdk.answers, get_flow: { flow: f }, get_events: productEvents };
    nav.search = { id: 'f-onb' };
  };
  /** The steps of the last save. */
  const stepsSaved = () =>
    (sdk.calls.at(-1) as [string, { body: { steps: { kind: string; settings: object }[] } }])[1]
      .body.steps;

  it('reads each wait back, says what Decide checks, and sums up when it stops', async () => {
    see(onboarding('on'));
    const { default: Flow } = await open();
    show(<Flow />);
    expect(sdk.asked.get_events).toEqual({ query: { limit: 50 } });
    expect(screen.getByText('Then, wait up to 5 days for setup_done')).toBeTruthy();
    expect(screen.getByText('Goes on as soon as they do, or after 5 days')).toBeTruthy();
    expect(screen.getByText('If they did setup_done while waiting')).toBeTruthy();
    expect(screen.getByText('Then, at 9:00 AM their time on a weekday')).toBeTruthy();
    expect(screen.getByText('Stops when they reply or pay')).toBeTruthy();
    expect(screen.getByText('Stop when…')).toBeTruthy();
    expect(
      screen.getByText('A change reaches the people in it from their next step.'),
    ).toBeTruthy();
  });

  it('changes when it stops while it runs, each change at once', async () => {
    see(onboarding('on'));
    const { default: Flow } = await open();
    show(<Flow />);
    const stops = (body: object) => ['set_flow_stops', { params: { id: 'f-onb' }, body }];
    fireEvent.click(screen.getByRole('switch', { name: 'They reply' }));
    expect(sdk.calls.at(-1)).toEqual(stops({ reply: false, events: ['order_paid'] }));
    // Her product's last events, each once, never a test, and none already there.
    tap('Add an event');
    expect(screen.queryByText('test_event')).toBeNull();
    tap('setup_done');
    expect(sdk.calls.at(-1)).toEqual(stops({ reply: false, events: ['order_paid', 'setup_done'] }));
    // Still open, with nothing left to add.
    expect(screen.getByText('Every event your product sent is already here.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove order_paid' }));
    expect(sdk.calls.at(-1)).toEqual(stops({ reply: false, events: ['setup_done'] }));
  });

  it('sets a wait to a time of day, and a Decide on it checks the last email instead', async () => {
    see(onboarding('paused'));
    const { default: Flow } = await open();
    show(<Flow />);
    pencil('Then, wait up to 5 days for setup_done');
    expect(screen.getByLabelText('Give up after')).toBeTruthy();
    tap('Until a time, their time');
    expect(stepsSaved().slice(0, 2)).toEqual([
      { kind: 'wait', settings: { at: '09:00', weekdays: false } },
      // No wait for something before it any more: it checks the last email.
      { kind: 'decide', settings: { when: { unopened: true }, ifMatch: 'end', otherwise: 'go' } },
    ]);
    tap('Done');
    pencil('Then, at 9:00 AM their time on a weekday');
    expect(
      screen.getByText('Their own time zone, else their phone’s, else yours (Eastern Time).'),
    ).toBeTruthy();
    tap('5:00 PM');
    expect(stepsSaved()[2]).toEqual({ kind: 'wait', settings: { at: '17:00', weekdays: true } });
    tap('A while');
    expect(stepsSaved()[2]).toEqual({ kind: 'wait', settings: { minutes: 1440 } });
  });

  it('keeps a length that fits, and holds one past a year or empty until it does', async () => {
    see({ ...trial, state: 'paused' });
    const { default: Flow } = await open();
    show(<Flow />);
    pencil('Then, 2 days later');
    const saves = sdk.calls.length;
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '400' } });
    expect(screen.getByText('That’s more than a year. Make it 365 days or less.')).toBeTruthy();
    // The sheet heads with her draft read back, while the row keeps the wait that fit (C-144).
    expect(screen.getByText('Then, 400 days later')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit Then, 2 days later' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '' } });
    expect(screen.getByText('Say how long, as a whole number.')).toBeTruthy();
    expect(screen.getByText('This wait can’t be kept yet')).toBeTruthy();
    tap('Hours');
    expect(sdk.calls).toHaveLength(saves);
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '3' } });
    expect(stepsSaved()[0]).toEqual({ kind: 'wait', settings: { minutes: 180 } });
  });

  it('waits for something her product says, and Decide ends it or goes on', async () => {
    see(onboarding('paused'));
    const { default: Flow } = await open();
    show(<Flow />);
    tap('Go on');
    expect(stepsSaved()[1]).toEqual({
      kind: 'decide',
      settings: { when: { waited: true }, ifMatch: 'go', otherwise: 'go' },
    });
    pencil('If they did setup_done while waiting');
    tap('They didn’t open the last email');
    expect(stepsSaved()[1]).toMatchObject({ settings: { when: { unopened: true } } });
    tap('Done');
    pencil('Then, at 9:00 AM their time on a weekday');
    tap('Until they do something');
    // A wait for something names her product's newest event until she picks another.
    expect(stepsSaved()[2]).toEqual({
      kind: 'wait',
      settings: { event: 'setup_done', withinMinutes: 1440 },
    });
    tap('Done');
    pencil('Then, wait up to 5 days for setup_done');
    // "Stop when…" names order_paid too; the sheet's choice is the last one drawn.
    fireEvent.click(screen.getAllByText('order_paid').at(-1) as HTMLElement);
    expect(stepsSaved()[0]).toEqual({
      kind: 'wait',
      settings: { event: 'order_paid', withinMinutes: 7200 },
    });
  });
});

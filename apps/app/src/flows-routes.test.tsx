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
const counts = (over: object = {}) => ({ inIt: 0, finished: 0, held: 0, sent: 0, ...over });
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
    expect(screen.getByText('In it now 4 · Finished 14')).toBeTruthy();
    // Where they come from, who it goes to and what it costs sit behind one fold row.
    tap('Who, where from, when they leave, and cost');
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

  it('turns it off, and on, with the switch', async () => {
    see(welcome);
    const { default: Flow } = await open();
    show(<Flow />);
    fireEvent.click(screen.getByRole('switch'));
    expect(sdk.calls).toEqual([
      ['set_flow_state', { params: { id: 'f-welcome' }, body: { state: 'paused' } }],
    ]);
    cleanup();
    sdk.calls = [];
    see(dark);
    show(<Flow />);
    tap('Who, where from, when they leave, and cost');
    expect(screen.getByText('You or your product start it, one person at a time')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch'));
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
    fireEvent.click(screen.getByRole('switch'));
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
    expect(screen.queryByRole('button', { name: 'Edit Wait 2 days' })).toBeNull();
    expect(screen.queryByText('Add a step')).toBeNull();
  });

  it('changes how long it waits, which message, and what starts it, and saves each at once', async () => {
    see({ ...trial, state: 'paused' });
    const { default: Flow } = await open();
    show(<Flow />);
    pencil('Wait 2 days');
    tap('Three days');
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
    pencil('A trial ends without paying');
    tap('You or your product start it');
    expect(sdk.calls.at(-1)).toEqual([
      'update_flow',
      { params: { id: 'f-trial' }, body: { trigger: { kind: 'manual' } } },
    ]);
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
    tap('Add a step');
    expect(saved()).toHaveLength(3);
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
          { id: 'p1', name: 'Priya Nair', held: false, nextAt: '2026-11-19T15:00:00.000Z' },
          { id: 'p2', name: 'Theo Rossi', held: true, nextAt: null },
          { id: 'p3', name: '', held: false, nextAt: null },
        ],
        finished: [{ id: 'p4', name: 'Ana Ruiz' }],
        finishedMore: 13,
      },
    };
    const { default: People } = await import('./app/flows/[id]/people.tsx');
    show(<People />);
    expect(screen.getByText('Priya Nair')).toBeTruthy();
    expect(screen.getByText(/^Waiting · the email goes/)).toBeTruthy();
    expect(screen.getByText(/^Held · a send waits/)).toBeTruthy();
    expect(screen.getByText(/^In it · on its way/)).toBeTruthy();
    expect(screen.getByText('Ana Ruiz')).toBeTruthy();
    expect(screen.getByText('and 13 more')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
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
    const { default: FlowNew } = await open();
    show(<FlowNew />);
    tap('Follow up after a trial ends');
    expect(sdk.calls).toEqual([['make_recipe', { body: { starter: 'trial' } }]]);
    expect(screen.getByText('Wait 2 days')).toBeTruthy();
    expect(screen.getByText('Send "Your trial has ended"')).toBeTruthy();
    // Nothing made yet.
    expect(sdk.calls.some(([name]) => name === 'create_flow')).toBe(false);
    tap('Use this recipe');
    expect(sdk.calls.at(-1)).toEqual([
      'create_flow',
      { body: { name: trialRecipe.name, trigger: trialRecipe.trigger, steps: trialRecipe.steps } },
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
    pencil('Wait 2 days');
    tap('Three days');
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
    // Nothing is made, and nothing can be confirmed, until there is a step: the last way in adds one.
    tap('Step by step');
    expect(screen.getByText('Tell the team')).toBeTruthy();
    expect(screen.getByText('You or your product start it')).toBeTruthy();
    tap('Use this recipe');
    expect(sdk.calls.at(-1)).toEqual([
      'create_flow',
      {
        body: {
          name: 'My flow',
          trigger: { kind: 'manual' },
          steps: [{ kind: 'alert', settings: { text: 'A flow you made needs a look.' } }],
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
    tap('Who, where from, when they leave, and cost');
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
    tap('Who, where from, when they leave, and cost');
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
      get_flow_people: { inIt: [], finished: [], finishedMore: 0 },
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

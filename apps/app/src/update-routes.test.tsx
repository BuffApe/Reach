// Telling people something (C-013): the approved views (the entry, the draft and the people behind its count),
// wired to what `flows` answers. The shell, the API client and the router are doubles; what the screens ask, what
// they save, where they go and what they say is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { dayTime } from './screens/formats.ts';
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
  /** What each write answers, by route name. */
  results: {} as Record<string, unknown>,
  loading: false,
  /** A write that has not answered yet. */
  pending: false,
  failed: [] as string[],
  refetch: vi.fn(),
  asked: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
  reset: vi.fn(),
}));

vi.mock('./screens/open-page.ts', () => ({ openPage: (url: string) => nav.opened.push(url) }));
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
    isPending: sdk.pending,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
const field = (label: string) => screen.getByPlaceholderText(label) as HTMLInputElement;
/** What the writes of one route were asked, in order. */
const asked = (name: string) =>
  sdk.calls.filter(([route]) => route === name).map(([, input]) => input);

const draft = (over: object = {}) => ({
  id: 'u1',
  status: 'draft',
  intent: 'Tell my beta users the CSV export is live.',
  fromNote: false,
  subject: 'The CSV export is live',
  body: 'Hi there,\n\nYou can now export every note.',
  lineId: 'l1',
  channel: 'email',
  topic: 'updates',
  when: 'later',
  templateId: null,
  createdAt: '2026-11-18T13:55:00.000Z',
  ...over,
});
const view = (update: object = {}, audience: object = {}, span: object | null = null) => ({
  update: draft(update),
  audience: {
    filter: { tag: 'beta user' },
    topic: 'updates',
    total: 300,
    agreed: 287,
    names: ['Priya Nair', 'Marcus Bell', 'Dana Whitfield'],
    zones: { file: 212, area: 61, business: 14 },
    ...audience,
  },
  span: span ?? { first: '2026-11-19T10:00:00.000Z', last: '2026-11-19T18:00:00.000Z' },
});
const hello = { id: 'l1', kind: 'email', address: 'hello@lumennotes.example', ownerId: 'm1' };
const support = { id: 'l2', kind: 'email', address: 'support@lumennotes.example', ownerId: null };
const phone = { id: 'l3', kind: 'phone', address: '+14155550100', ownerId: null };
const topics = {
  total: 300,
  topics: [
    { key: 'newsletter', name: null, about: null, starter: true, agreed: 10 },
    { key: 'updates', name: null, about: null, starter: true, agreed: 287 },
    { key: 'beta-news', name: 'Beta news', about: null, starter: false, agreed: 4 },
  ],
};
const look = {
  layouts: [],
  signatures: [
    {
      id: 'l1',
      kind: 'line',
      name: 'hello@lumennotes.example',
      body: 'Maya\nLumen Notes',
      saved: true,
    },
  ],
};
const named = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Person ${i}`,
    heard: { source: 'import', evidence: 'beta-users.csv', at: '2026-11-15T10:00:00.000Z' },
  }));

beforeEach(() => {
  sdk.answers = {
    list_updates: {
      updates: [
        {
          id: 'u1',
          subject: 'The CSV export is live',
          status: 'draft',
          when: 'later',
          agreed: 287,
          createdAt: '2026-11-18T13:55:00.000Z',
        },
        {
          id: 'u0',
          subject: '',
          status: 'scheduled',
          when: 'later',
          agreed: 12,
          createdAt: '2026-11-17T13:55:00.000Z',
        },
      ],
    },
    list_flows: { items: [] },
    get_update: view(),
    get_update_people: { topic: 'updates', agreed: 287, people: named(100) },
    list_lines: { items: [hello, support, phone], nextCursor: null },
    get_topics: topics,
    get_look: look,
  };
  sdk.results = {};
  sdk.loading = false;
  sdk.pending = false;
  sdk.failed = [];
  sdk.asked = {};
  nav.search = {};
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('What to tell people', () => {
  const page = () => import('./app/flows/send/index.tsx');

  it('lists the updates she has made, where each stands, and opens one', async () => {
    const { default: Send } = await page();
    show(<Send />);
    expect(screen.getByText('The CSV export is live')).toBeTruthy();
    expect(screen.getByText('Draft')).toBeTruthy();
    expect(screen.getByText('287 people · not sent yet')).toBeTruthy();
    // An update with no subject is still an update; one that is scheduled says when.
    expect(screen.getByText('Your update')).toBeTruthy();
    expect(screen.getByText('12 people · tomorrow at 10:00 AM')).toBeTruthy();
    tap('The CSV export is live');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1');
  });

  it("says Reach's team paused it, lets her draft anyway, and Write to us opens a mail (C-130)", async () => {
    nav.opened.length = 0;
    nav.push.mockClear();
    sdk.answers.list_updates = {
      ...(sdk.answers.list_updates as object),
      paused: { by: 'reach', support: 'support@buffape.com' },
    };
    const { default: Send } = await page();
    show(<Send />);
    expect(screen.getByText('Reach’s team paused your sending')).toBeTruthy();
    expect(screen.queryByText('See why')).toBeNull();
    tap('Write to us');
    expect(nav.opened).toEqual(['mailto:support@buffape.com']);
    expect(nav.push).not.toHaveBeenCalled();
    // Drafting is still open.
    expect(screen.getByPlaceholderText('What do you want to tell people?')).toBeTruthy();
  });

  it('says sending is paused, lets her draft anyway, and opens the results that say why (C-016)', async () => {
    sdk.answers.list_updates = {
      ...(sdk.answers.list_updates as object),
      paused: { updateId: 'u9' },
    };
    const { default: Send } = await page();
    show(<Send />);
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    tap('See why');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u9/results');
    // Drafting is still open.
    expect(screen.getByPlaceholderText('What do you want to tell people?')).toBeTruthy();
  });

  it('starts an update from what she types and the release note she pastes, and opens its draft', async () => {
    sdk.results.start_update = view({ id: 'u9' });
    const { default: Send } = await page();
    show(<Send />);
    const draftIt = () => screen.getByText('Draft it').closest('button') as HTMLButtonElement;
    expect(draftIt().disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText('What do you want to tell people?'), {
      target: { value: '  Tell my beta users the CSV export is live.  ' },
    });
    tap('Add a release note');
    fireEvent.change(screen.getByPlaceholderText(/^Paste a release note/), {
      target: { value: 'CSV export is live. ' },
    });
    expect(draftIt().disabled).toBe(false);
    fireEvent.click(draftIt());
    expect(asked('start_update')).toEqual([
      {
        body: { intent: 'Tell my beta users the CSV export is live.', note: 'CSV export is live.' },
      },
    ]);
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u9');
  });

  it('does not start an update while one is starting, or before there is anything to say', async () => {
    const { default: Send } = await page();
    sdk.answers = {};
    sdk.pending = true;
    show(<Send />);
    fireEvent.change(screen.getByPlaceholderText('What do you want to tell people?'), {
      target: { value: 'Say hello' },
    });
    fireEvent.click(screen.getByText('Draft it'));
    expect(asked('start_update')).toEqual([]);
  });

  it('opens Flows and Templates, says how many flows run, and says when there are no updates', async () => {
    const { default: Send } = await page();
    sdk.answers = { ...sdk.answers, list_updates: { updates: [] } };
    show(<Send />);
    expect(screen.getByText('Nothing yet. What you tell people will be listed here.')).toBeTruthy();
    expect(screen.getByText('What runs on its own, and what is waiting for you')).toBeTruthy();
    tap('Flows');
    expect(nav.push).toHaveBeenLastCalledWith('/flows');
    tap('Templates');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/templates');
  });

  it('is the screen of the Reaches tab too, and shows a failed load with a retry', async () => {
    const { default: Reaches } = await import('./app/reaches.tsx');
    sdk.failed = ['list_updates'];
    show(<Reaches />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    expect(sdk.reset).toHaveBeenCalled();
    cleanup();
    sdk.failed = [];
    sdk.loading = true;
    show(<Reaches />);
    expect(screen.queryByText('Recent updates')).toBeNull();
  });

  it('speaks Spanish and the pseudo-locale', async () => {
    const { default: Send } = await page();
    show(<Send />, 'es');
    expect(screen.getByText('Borrador')).toBeTruthy();
    show(<Send />, 'en-XA');
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});

describe('The draft', () => {
  const page = () => import('./app/flows/send/[id].tsx');
  /** Its When and From lines open their choices under them. */
  const when = () => fireEvent.click(screen.getByRole('button', { name: /^When: / }));
  const from = () => fireEvent.click(screen.getByRole('button', { name: /^Send it from: / }));
  beforeEach(() => {
    nav.search = { id: 'u1' };
  });

  it('says who gets it, when, from where, and where each time zone came from', async () => {
    const { default: Update } = await page();
    show(<Update />);
    expect(sdk.asked.get_update).toEqual({ params: { id: 'u1' } });
    expect(screen.getByText('287 beta users · product updates')).toBeTruthy();
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('Tomorrow, 10:00 AM their time')).toBeTruthy();
    // When it starts and ends, in her own time, and where the zones came from: under When.
    expect(screen.queryByText(/^It goes out person by person/)).toBeNull();
    when();
    expect(
      screen.getByText(/^It goes out person by person at 10 AM their time: it starts at /),
    ).toBeTruthy();
    expect(
      screen.getByText('212 from your file, 61 from phone area codes, 14 use your time zone.'),
    ).toBeTruthy();
    // The draft is in the composer, ending with her line's signature.
    expect(field('Subject').value).toBe('The CSV export is live');
    expect(screen.getByText('Maya · Lumen Notes')).toBeTruthy();
    expect(
      screen.getByText(
        "Written from what you typed, in your product's voice. Change anything you like.",
      ),
    ).toBeTruthy();
  });

  it('says the draft came from the release note, and that nobody has agreed when nobody has', async () => {
    sdk.answers = {
      ...sdk.answers,
      get_update: view({ fromNote: true }, { agreed: 0, names: [] }, null),
    };
    const { default: Update } = await page();
    show(<Update />);
    expect(screen.getByText(/^Written from the release note you pasted/)).toBeTruthy();
    expect(screen.getByText('Nobody yet.')).toBeTruthy();
  });

  it('saves what she types a moment after she stops, once, and before she opens the people', async () => {
    vi.useFakeTimers();
    const { default: Update } = await page();
    show(<Update />);
    fireEvent.change(field('Subject'), { target: { value: 'CSV export is here' } });
    fireEvent.change(field('Subject'), { target: { value: 'CSV export is here!' } });
    expect(asked('change_update')).toEqual([]);
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(asked('change_update')).toEqual([
      {
        params: { id: 'u1' },
        body: {
          subject: 'CSV export is here!',
          body: 'Hi there,\n\nYou can now export every note.',
        },
      },
    ]);
    // Typing again and leaving at once does not lose it.
    fireEvent.change(screen.getByPlaceholderText('Write your reply'), {
      target: { value: 'Short.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Who gets it: / }));
    expect(asked('change_update').at(-1)).toEqual({
      params: { id: 'u1' },
      body: { subject: 'CSV export is here!', body: 'Short.' },
    });
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/people');
    // An empty body is never saved: the server would refuse it.
    const before = asked('change_update').length;
    fireEvent.change(screen.getByPlaceholderText('Write your reply'), { target: { value: ' ' } });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(asked('change_update')).toHaveLength(before);
  });

  it('changes the time and the line at once, and closes', async () => {
    const { default: Update } = await page();
    show(<Update />);
    when();
    tap('Right now');
    expect(asked('change_update')).toEqual([{ params: { id: 'u1' }, body: { when: 'now' } }]);
    from();
    tap('support@lumennotes.example');
    expect(asked('change_update').at(-1)).toEqual({ params: { id: 'u1' }, body: { lineId: 'l2' } });
    // Only her email lines are offered.
    expect(screen.queryByText('+14155550100')).toBeNull();
    // A task: Close, and the draft is kept.
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/reaches');
  });

  it('is a sheet over Reaches on a computer', async () => {
    const { default: Update } = await page();
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
    render(
      <I18nProvider translator={translator}>
        <SizeProvider size="desktop">
          <Update />
        </SizeProvider>
      </I18nProvider>,
    );
    expect(screen.getByPlaceholderText('What do you want to tell people?')).toBeTruthy();
    expect(screen.getByText('287 beta users · product updates')).toBeTruthy();
  });

  it('says it goes right now, and when quiet hours stop it', async () => {
    sdk.answers = { ...sdk.answers, get_update: view({ when: 'now' }, {}, null) };
    const { default: Update } = await page();
    show(<Update />);
    expect(screen.getByText('Right now')).toBeTruthy();
    when();
    expect(
      screen.getByText(
        'It goes out right now. Where it is night (9:00 PM to 8:00 AM their time), people get it at 8:00 AM.',
      ),
    ).toBeTruthy();
  });

  it('says there is no email address yet when she has no email line', async () => {
    sdk.answers = {
      ...sdk.answers,
      list_lines: { items: [phone], nextCursor: null },
      get_update: view({ lineId: null }),
    };
    const { default: Update } = await page();
    show(<Update />);
    expect(
      screen.getByText('No email address yet. Add one in Lines, then pick it here.'),
    ).toBeTruthy();
  });

  it('shows nothing of the update before it has answered, never a guess, and names the topic by its key until topics have', async () => {
    const { default: Update } = await page();
    sdk.answers = {};
    sdk.loading = true;
    show(<Update />);
    expect(screen.queryByText(/^287 beta users/)).toBeNull();
    cleanup();
    sdk.loading = false;
    sdk.answers = { ...sdk.answers, get_update: view(), list_lines: undefined };
    show(<Update />);
    // The people are named with the topic's key when her topics have not answered.
    expect(screen.getByText('287 beta users · updates')).toBeTruthy();
    expect(
      screen.getByText('No email address yet. Add one in Lines, then pick it here.'),
    ).toBeTruthy();
  });

  it('saves only her words when she changes only the words, and ignores a tap while saving', async () => {
    vi.useFakeTimers();
    const { default: Update } = await page();
    show(<Update />);
    fireEvent.change(screen.getByPlaceholderText('Write your reply'), {
      target: { value: 'New.' },
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(asked('change_update')).toEqual([
      { params: { id: 'u1' }, body: { subject: 'The CSV export is live', body: 'New.' } },
    ]);
    // Words she typed back to what is saved are not saved again.
    fireEvent.change(screen.getByPlaceholderText('Write your reply'), {
      target: { value: 'Hi there,\n\nYou can now export every note.' },
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(asked('change_update')).toHaveLength(1);
    vi.useRealTimers();
    cleanup();
    sdk.pending = true;
    show(<Update />);
    when();
    tap('Right now');
    from();
    tap('support@lumennotes.example');
    expect(asked('change_update')).toHaveLength(1);
  });

  it('opens the card when she asks to review (C-014)', async () => {
    const { default: Update } = await page();
    show(<Update />);
    tap('Review before sending');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/card');
  });

  it('shows a failed load with a retry, and speaks Spanish and the pseudo-locale', async () => {
    const { default: Update } = await page();
    sdk.failed = ['get_update'];
    show(<Update />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    cleanup();
    sdk.failed = [];
    show(<Update />, 'es');
    expect(screen.getByText('287 personas de tu beta · novedades del producto')).toBeTruthy();
    show(<Update />, 'en-XA');
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});

describe('The people behind the count', () => {
  const page = () => import('./app/flows/send/[id]/people.tsx');
  beforeEach(() => {
    nav.search = { id: 'u1' };
  });

  it('names the first few with where each yes came from, and the rest behind "and N more"', async () => {
    const { default: People } = await page();
    show(<People />);
    expect(screen.getByText('Who gets it')).toBeTruthy();
    expect(
      screen.getByText('Your people tagged "beta user" who agreed to the topic below.'),
    ).toBeTruthy();
    expect(screen.getByText('Person 0')).toBeTruthy();
    expect(screen.queryByText('Person 5')).toBeNull();
    const heard = dayTime('en', '2026-11-15T10:00:00.000Z', Date.now());
    expect(screen.getAllByText(`Your import file: beta-users.csv, ${heard}`).length).toBe(5);
    tap('and 282 more');
    expect(screen.getByText('Person 99')).toBeTruthy();
    tap('Person 0');
    expect(nav.push).toHaveBeenLastCalledWith('/people/p0');
  });

  it('shows nothing before it has answered, and ignores a topic tapped while saving', async () => {
    const { default: People } = await page();
    sdk.pending = true;
    show(<People />);
    tap('Beta news');
    expect(asked('change_update')).toEqual([]);
    cleanup();
    sdk.pending = false;
    sdk.answers = {};
    sdk.loading = true;
    show(<People />);
    expect(screen.queryByText('Person 0')).toBeNull();
    expect(screen.queryByText('Ask them first')).toBeNull();
  });

  it('picks another topic, which changes who gets it, and offers her own topics by name', async () => {
    const { default: People } = await page();
    show(<People />);
    tap('Beta news');
    expect(asked('change_update')).toEqual([
      { params: { id: 'u1' }, body: { topic: 'beta-news' } },
    ]);
    expect(screen.getByText('Newsletter')).toBeTruthy();
  });

  it('says when nobody agreed and offers to ask them, and does not say "beta user" with no filter', async () => {
    sdk.answers = {
      ...sdk.answers,
      get_update_people: { topic: 'updates', agreed: 0, people: [] },
      get_update: view({}, { filter: {}, agreed: 0 }),
    };
    const { default: People } = await page();
    show(<People />);
    expect(screen.getByText('Nobody yet.')).toBeTruthy();
    expect(screen.getByText('Your people who agreed to the topic below.')).toBeTruthy();
    tap('Ask them first');
    expect(nav.push).toHaveBeenLastCalledWith('/people/consent');
  });

  it('goes back, shows a failed load with a retry, and speaks Spanish and the pseudo-locale', async () => {
    const { default: People } = await page();
    show(<People />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/flows/send/u1');
    cleanup();
    sdk.failed = ['get_update_people'];
    show(<People />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    cleanup();
    sdk.failed = [];
    show(<People />, 'es');
    expect(
      screen.getByText('Tus personas con la etiqueta «beta user» que aceptaron el tema de abajo.'),
    ).toBeTruthy();
    show(<People />, 'en-XA');
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});

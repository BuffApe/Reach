// What the AI did, and its one switch (C-032), wired to what `conversations` and `knowledge` say: the record
// (the week, each row by day with what it went on, its cost and what became of it, Put it back, Show more,
// switched off, as a teammate sees it) and More › The AI's switch (the Owner's). The shell and the API client
// are doubles; what shows and what each tap asks of the API is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { type Size, SizeProvider } from './screens/size.tsx';
import { busyWeek, dialsAnswer } from './test-dials.ts';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  results: {} as Record<string, unknown>,
  failed: [] as string[],
  erroring: [] as string[],
  asked: [] as [string, unknown][],
  role: undefined as string | undefined,
  user: undefined as string | undefined,
  mutate: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('expo-router', () => ({ router: nav, useLocalSearchParams: () => ({}) }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => ({
    user: { id: sdk.user ?? 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [{ id: 'a1', displayId: 'W-1', role: sdk.role ?? 'owner', isPrimary: true }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }, input: unknown, options?: object) => {
    const on = (options as { enabled?: boolean } | undefined)?.enabled !== false;
    if (on) sdk.asked.push([route.name, input]);
    const answer = sdk.answers[route.name];
    const bad = sdk.erroring.includes(route.name);
    return {
      data: on && !bad ? (typeof answer === 'function' ? answer(input) : answer) : undefined,
      isPending: false,
      isError: bad,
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

const maya = { userId: 'u1', name: 'Maya Ortiz', role: 'owner' };
const sam = { userId: 'u2', name: 'Sam Okafor', role: 'teammate' };
/** A moment today, in the device's zone, so the rows are Today's whatever day the test runs. */
const today = (hour: number, minute: number) =>
  new Date(new Date().setHours(hour, minute, 0, 0)).toISOString();
const yesterday = (hour: number) => {
  const day = new Date();
  day.setDate(day.getDate() - 1);
  return new Date(day.setHours(hour, 0, 0, 0)).toISOString();
};
const row = (id: string, over: object = {}) => ({
  id,
  purpose: 'decide',
  conversationId: `c-${id}`,
  name: 'Tomas Reyes',
  kind: 'sales-lead',
  followUp: false,
  used: 'Asks about the team plan.',
  result: 'sorted',
  sentBy: null,
  holder: null,
  costMicros: 500,
  at: today(8, 41),
  ...over,
});
const rows = [
  row('r2', {
    purpose: 'write',
    kind: null,
    used: 'From your sharing help page',
    result: 'waiting',
    holder: 'u2',
    costMicros: 4_000,
    at: today(8, 42),
  }),
  row('r1'),
  row('r3', {
    name: 'Cal Park',
    kind: 'notification',
    used: 'A payout notice.',
    result: 'filed',
    at: today(8, 30),
  }),
  row('r4', {
    purpose: 'write',
    kind: null,
    name: 'Dana Whitfield',
    used: 'From your export help page',
    result: 'sent',
    sentBy: 'u2',
    costMicros: 4_000,
    at: today(8, 20),
  }),
  row('r5', {
    purpose: 'write',
    kind: null,
    name: 'Dev Shah',
    used: '',
    result: 'failed',
    costMicros: 0,
    at: today(8, 10),
  }),
  row('r6', {
    purpose: 'write',
    kind: null,
    name: 'Ines Duarte',
    used: '',
    result: 'failed',
    costMicros: 1_000,
    at: yesterday(15),
  }),
  row('r7', {
    name: 'Rey Bell',
    kind: 'support',
    used: '',
    result: 'unsure',
    conversationId: null,
    holder: null,
    at: yesterday(14),
  }),
];
const week = { sorted: 18, drafts: 12, sent: 4, costMicros: 51_600, drawnCents: 5 };
const record = (over: object = {}) => ({ week, earlier: 0, items: rows, ...over });
const ask = (name: string) => sdk.mutate.mock.calls.filter(([n]) => n === name);

function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const recordScreen = async (size?: Size, locale?: 'en' | 'es' | 'en-XA') => {
  const { default: Screen } = await import('./app/more/ai/record.tsx');
  return show(<Screen />, size, locale);
};
const switchScreen = async (size?: Size) => {
  const { default: Screen } = await import('./app/more/ai/index.tsx');
  return show(<Screen />, size);
};
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));

beforeEach(() => {
  sdk.role = undefined;
  sdk.user = undefined;
  sdk.answers = {
    list_rights: { actions: [], roles: [], parts: [], people: [maya, sam] },
    list_ai_record: record(),
    ai_state: { on: true, by: null, at: null },
    ai_dials: dialsAnswer(),
    list_ai_kinds: busyWeek,
  };
  sdk.results = { unfile: { thread: {} } };
  sdk.failed = [];
  sdk.erroring = [];
  sdk.asked = [];
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('What the AI did', () => {
  it('asks for the first twenty and this week from Monday, and counts the week it lists', async () => {
    await recordScreen();
    const asked = sdk.asked.find(([name]) => name === 'list_ai_record')?.[1] as {
      query: { limit: number; weekFrom: string };
    };
    expect(asked.query.limit).toBe(20);
    const from = new Date(asked.query.weekFrom);
    expect(from.getDay()).toBe(1);
    expect([from.getHours(), from.getMinutes()]).toEqual([0, 0]);
    expect(screen.getByText('This week')).toBeTruthy();
    expect(screen.getByText('$0.0516')).toBeTruthy();
    expect(screen.getByText('18 sorted · 12 drafts · 4 sent by your team')).toBeTruthy();
    expect(
      screen.getByText(
        /Our cost plus 20%, already in these figures\. \$0\.05 has left your balance/,
      ),
    ).toBeTruthy();
  });

  it('says nothing has left the balance yet, before a cent has', async () => {
    sdk.answers.list_ai_record = record({ week: { ...week, costMicros: 3_000, drawnCents: 0 } });
    await recordScreen();
    expect(screen.getByText(/Nothing has left your balance yet/)).toBeTruthy();
    expect(screen.getByText('$0.0030')).toBeTruthy();
  });

  it('lists each row by day, newest first, with what it did, what it went on, its cost and what became of it', async () => {
    await recordScreen();
    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.getByText('Yesterday')).toBeTruthy();
    expect(screen.getByText('Sorted as a sales lead')).toBeTruthy();
    // What it went on follows what it did, on the same line.
    expect(screen.getByText(/Asks about the team plan\./)).toBeTruthy();
    // A draft waits on whose turn the mail is: a teammate's here.
    expect(screen.getAllByText('Drafted a reply').length).toBeGreaterThan(0);
    expect(screen.getByText(/From your sharing help page/)).toBeTruthy();
    expect(screen.getByText('Waiting for Sam')).toBeTruthy();
    expect(screen.getByText('Filed in Done')).toBeTruthy();
    expect(screen.getByText('Sent by Sam')).toBeTruthy();
    // To four decimals on every row; "No charge" for the draft that never came.
    // The cost and the time share the end of line one.
    expect(screen.getAllByText(/^\$0\.0005 · /).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^\$0\.0040 · /).length).toBeGreaterThan(0);
    expect(screen.getByText(/^No charge · /)).toBeTruthy();
    expect(screen.getByText(/Nothing was charged, and the mail is as it was\./)).toBeTruthy();
    // A draft thrown away cost what it cost, and says why it isn't a draft.
    expect(
      screen.getByText(/It wasn’t good enough to offer, so it was thrown away\./),
    ).toBeTruthy();
    expect(screen.getAllByText('Didn’t work')).toHaveLength(2);
    // Not sure: left to her, by the words of the sort.
    expect(screen.getByText('Wasn’t sure what it is')).toBeTruthy();
    expect(screen.getByText('Left to you')).toBeTruthy();
    // A sort with no reason of its own went on the mail itself.
    expect(screen.getAllByText(/The mail itself\./).length).toBeGreaterThan(0);
    // The order is the server's: Today's draft above its sort.
    const text = document.body.textContent ?? '';
    expect(text.indexOf('Drafted a reply')).toBeLessThan(text.indexOf('Sorted as a sales lead'));
    expect(text.indexOf('Sorted as a sales lead')).toBeLessThan(text.indexOf('Yesterday'));
  });

  it('opens a row’s mail, and nothing for one whose mail is gone', async () => {
    await recordScreen();
    tap('Sorted as a sales lead');
    expect(nav.push).toHaveBeenCalledWith('/inbox/c-r1');
    nav.push.mockClear();
    tap('Wasn’t sure what it is');
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('puts a mail it filed back from its row, and says so with Open it', async () => {
    await recordScreen();
    expect(screen.getAllByText('Put it back')).toHaveLength(1);
    tap('Put it back');
    await waitFor(() =>
      expect(screen.getByText('The mail from Cal Park is back in your inbox.')).toBeTruthy(),
    );
    expect(ask('unfile')).toEqual([['unfile', { params: { id: 'c-r3' }, body: {} }]]);
    tap('Open it');
    expect(nav.push).toHaveBeenCalledWith('/inbox/c-r3');
  });

  it('reads again when a mail could not be put back, and says nothing more', async () => {
    sdk.failed = ['unfile'];
    await recordScreen();
    tap('Put it back');
    await waitFor(() => expect(sdk.refetch).toHaveBeenCalled());
    expect(screen.queryByText(/is back in your inbox/)).toBeNull();
  });

  it('offers no Put it back for a mail filed on an earlier day', async () => {
    sdk.answers.list_ai_record = record({
      items: [row('old', { name: 'Cal Park', kind: 'spam', result: 'filed', at: yesterday(9) })],
    });
    await recordScreen();
    expect(screen.getByText('Filed in Spam')).toBeTruthy();
    expect(screen.queryByText('Put it back')).toBeNull();
  });

  it('says how many Show more adds, and asks for that many more', async () => {
    sdk.answers.list_ai_record = (input: { query: { limit: number } }) =>
      record({ earlier: Math.max(0, 53 - input.query.limit) });
    await recordScreen();
    tap('Show 20 more');
    const limits = sdk.asked
      .filter(([name]) => name === 'list_ai_record')
      .map(([, input]) => (input as { query: { limit: number } }).query.limit);
    expect(limits.at(-1)).toBe(40);
    // What is left of it, when less than a page is.
    cleanup();
    sdk.answers.list_ai_record = record({ earlier: 7 });
    await recordScreen();
    expect(screen.getByText('Show 7 more')).toBeTruthy();
  });

  it('says there is nothing yet, with no week', async () => {
    sdk.answers.list_ai_record = record({
      week: { sorted: 0, drafts: 0, sent: 0, costMicros: 0, drawnCents: 0 },
      items: [],
    });
    await recordScreen();
    expect(screen.getByText('Nothing yet')).toBeTruthy();
    expect(screen.queryByText('This week')).toBeNull();
  });

  it('says who switched it off and when, keeps every row, and gives the owner the way to its switch', async () => {
    sdk.answers.list_ai_record = record({ off: { by: 'u1', at: today(8, 20) } });
    await recordScreen();
    expect(screen.getByText('The AI is off')).toBeTruthy();
    expect(
      screen.getByText(/Maya switched it off at .*Nothing new is sorted or drafted/),
    ).toBeTruthy();
    expect(screen.getByText('Sorted as a sales lead')).toBeTruthy();
    // The owner turns it back on right here, said with Undo (HOME-11).
    tap('Turn the AI back on');
    await waitFor(() => expect(ask('set_ai_switch')).toHaveLength(1));
    expect(ask('set_ai_switch')[0]).toEqual(['set_ai_switch', { body: { on: true } }]);
    await waitFor(() => expect(screen.getByText('The AI is on again.')).toBeTruthy());
    tap('Undo');
    await waitFor(() => expect(ask('set_ai_switch')).toHaveLength(2));
    expect(ask('set_ai_switch')[1]).toEqual(['set_ai_switch', { body: { on: false } }]);
  });

  it('keeps the off line when turning it back on did not save', async () => {
    sdk.answers.list_ai_record = record({ off: { by: 'u1', at: today(8, 20) } });
    sdk.failed = ['set_ai_switch'];
    await recordScreen();
    tap('Turn the AI back on');
    await waitFor(() => expect(ask('set_ai_switch')).toHaveLength(1));
    expect(screen.queryByText('The AI is on again.')).toBeNull();
    expect(screen.getByText('The AI is off')).toBeTruthy();
  });

  it('gives a teammate the card without the way to the switch, and a waiting draft for Maya when Sam reads', async () => {
    sdk.role = 'teammate';
    sdk.user = 'u2';
    sdk.answers.list_ai_record = record({
      off: { by: 'u1', at: today(8, 20) },
      items: [
        { ...row('mine', { purpose: 'write', kind: null }), result: 'waiting', holder: 'u1' },
      ],
    });
    await recordScreen();
    expect(screen.getByText('The AI is off')).toBeTruthy();
    expect(screen.queryByText('Turn the AI back on')).toBeNull();
    expect(screen.getByText('Waiting for Maya')).toBeTruthy();
  });

  it('says it did not load, and asks again', async () => {
    sdk.erroring = ['list_ai_record'];
    await recordScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('reads at 1440, in Spanish and in en-XA', async () => {
    await recordScreen('desktop');
    expect(screen.getByText('Sorted as a sales lead')).toBeTruthy();
    cleanup();
    await recordScreen('phone', 'es');
    expect(screen.getAllByText(es['app.aiRecord.title']).length).toBeGreaterThan(0);
    expect(screen.getAllByText(es['app.aiRecord.did.draft']).length).toBeGreaterThan(0);
    cleanup();
    await recordScreen('phone', 'en-XA');
    expect(document.body.textContent).toMatch(/[ÀÁÂÃÄÅàáâãäåéíóúñ]/);
  });

  it('goes back to More › The AI', async () => {
    await recordScreen();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalled();
    nav.canGoBack.mockReturnValueOnce(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more/ai');
  });
});

describe('The AI, with its one switch', () => {
  it('says it is on, with what On means, and what it did this week with the way to see all', async () => {
    await switchScreen();
    // The switch card's head says where it stands; the page's title already says "The AI".
    expect(screen.getByText('On')).toBeTruthy();
    expect(screen.getByText(/^It sorts new mail and drafts replies/)).toBeTruthy();
    expect(
      screen.getByText(/This week: 18 sorted · 12 drafts · 4 sent by your team, for \$0\.0516/),
    ).toBeTruthy();
    tap('See all');
    expect(nav.push).toHaveBeenCalledWith('/more/ai/record');
  });

  it('is switched off by the owner, and asks the API for exactly that', async () => {
    sdk.results.set_ai_switch = { on: false, by: 'u1', at: today(8, 20) };
    await switchScreen();
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(ask('set_ai_switch')).toHaveLength(1));
    expect(ask('set_ai_switch')[0]).toEqual(['set_ai_switch', { body: { on: false } }]);
  });

  it('says who switched it off and when, and switches it back on', async () => {
    sdk.answers.ai_state = { on: false, by: 'u1', at: today(8, 20) };
    await switchScreen();
    expect(screen.getByText(/Maya switched it off at .*what it did stays/)).toBeTruthy();
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(ask('set_ai_switch')).toHaveLength(1));
    expect(ask('set_ai_switch')[0]).toEqual(['set_ai_switch', { body: { on: true } }]);
  });

  it('stays as it was and says so when the switch did not save, and Try again asks again', async () => {
    sdk.failed = ['set_ai_switch'];
    await switchScreen();
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() =>
      expect(screen.getByText('That didn’t save. The AI is still on.')).toBeTruthy(),
    );
    tap('Try again');
    await waitFor(() => expect(ask('set_ai_switch')).toHaveLength(2));
  });

  it('is the owner’s alone: a teammate reads it and is told who can', async () => {
    sdk.role = 'teammate';
    await switchScreen();
    expect(screen.getByText('Only Maya can switch it or change these.')).toBeTruthy();
    expect(screen.getByRole('switch').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('switch'));
    expect(ask('set_ai_switch')).toHaveLength(0);
  });

  it('says it did not load, and asks again', async () => {
    sdk.erroring = ['ai_state'];
    await switchScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('says a mail it flagged and a draft held back, as the record says them (C-075)', async () => {
    sdk.answers.list_ai_record = record({
      items: [
        row('f1', { kind: 'support', flag: 'legal' }),
        row('f2', { kind: 'sales-lead', flag: 'minor', name: 'Dana Whitfield' }),
        row('h1', { purpose: 'write', kind: null, result: 'not-offered', costMicros: 4_000 }),
      ],
    });
    await recordScreen();
    expect(screen.getByText('Marked as legal')).toBeTruthy();
    expect(screen.getByText('Marked as about a child')).toBeTruthy();
    expect(screen.getByText('Held back: its dial is Off')).toBeTruthy();
  });

  it('goes back to More', async () => {
    await switchScreen();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalled();
    nav.canGoBack.mockReturnValueOnce(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });
});

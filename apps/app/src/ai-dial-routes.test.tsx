// More › The AI's dial for each kind of mail (C-075), wired to what `knowledge` and `conversations` say: the
// kinds in four cards with their week and cost, a kind's dial in a sheet, who moved it, what a move asks of
// the API and what it never does (a setting a kind may not take), a move that did not save, and what a
// teammate or an offline phone sees. The shell and the API client are doubles.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { type Size, SizeProvider } from './screens/size.tsx';
import { busyWeek, dialsAnswer, quietWeek } from './test-dials.ts';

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
  params: {} as Record<string, string>,
  role: undefined as string | undefined,
  user: undefined as string | undefined,
  mutate: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('expo-router', () => ({ router: nav, useLocalSearchParams: () => sdk.params }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => ({
    user: { id: sdk.user ?? 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [{ id: 'a1', displayId: 'W-1', role: sdk.role ?? 'owner', isPrimary: true }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }, input: unknown) => {
    sdk.asked.push([route.name, input]);
    const bad = sdk.erroring.includes(route.name);
    return {
      data: bad ? undefined : sdk.answers[route.name],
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
const today = (hour: number, minute: number) =>
  new Date(new Date().setHours(hour, minute, 0, 0)).toISOString();
const week = { sorted: 18, drafts: 12, sent: 4, costMicros: 51_600, drawnCents: 5 };
const ask = (name: string) => sdk.mutate.mock.calls.filter(([n]) => n === name);

function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const screenOf = async (size?: Size, locale?: 'en' | 'es' | 'en-XA') => {
  const { default: Screen } = await import('./app/more/ai/index.tsx');
  return show(<Screen />, size, locale);
};
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
const row = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label},`) });
/** A setting in the open dial: its words, with "Later" or "Locked" where it can't be chosen. */
const setting = (name: string | RegExp) => screen.getByRole('radio', { name });
const pick = (name: string | RegExp) => fireEvent.click(setting(name));
/** ✕ on the sheet (the dialog on a computer has the scrim's close beside it). */
const close = () => fireEvent.click(screen.getAllByLabelText('Close')[0] as HTMLElement);

beforeEach(() => {
  sdk.role = undefined;
  sdk.user = undefined;
  sdk.params = {};
  sdk.answers = {
    list_rights: { actions: [], roles: [], parts: [], people: [maya, sam] },
    list_ai_record: { week, earlier: 0, items: [] },
    ai_state: { on: true, by: null, at: null },
    ai_dials: dialsAnswer(),
    list_ai_kinds: busyWeek,
  };
  sdk.results = {};
  sdk.failed = [];
  sdk.erroring = [];
  sdk.asked = [];
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('The AI’s dials', () => {
  it('lists the kinds in four cards, each with its week, its cost and its setting', async () => {
    await screenOf();
    for (const group of ['Filing mail', 'Replies', 'A draft at most', 'Remembering']) {
      expect(screen.getByText(group)).toBeTruthy();
    }
    expect(
      screen.getByText(/Anything about money, anger, the press, the law or a child/),
    ).toBeTruthy();
    // The cautious start: filing is Alone, everything else Suggest.
    expect(row('Spam').textContent).toMatch(/2 this week · \$0\.0010/);
    expect(row('Spam').textContent).toMatch(/Alone/);
    expect(row('Automated notifications').textContent).toMatch(/None this week.*Alone/);
    expect(row('Sales leads').textContent).toMatch(/3 this week · \$0\.0126.*Suggest/);
    expect(row('Support questions').textContent).toMatch(/Suggest/);
    expect(row('Answers you send').textContent).toMatch(/3 kept this week.*Suggest/);
    // A mail the sort flagged counts under its flag, and the locked kinds carry the lock.
    expect(row('Legal').textContent).toMatch(/1 this week · \$0\.0005/);
    expect(screen.getByRole('button', { name: 'Angry messages, Suggest, locked' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'About a child, Suggest, locked' })).toBeTruthy();
  });

  it('asks for this week from Monday, and for every dial', async () => {
    await screenOf();
    const asked = sdk.asked.find(([name]) => name === 'list_ai_kinds')?.[1] as {
      query: { weekFrom: string };
    };
    const from = new Date(asked.query.weekFrom);
    expect(from.getDay()).toBe(1);
    expect([from.getHours(), from.getMinutes()]).toEqual([0, 0]);
    expect(sdk.asked.map(([name]) => name)).toContain('ai_dials');
  });

  it('says there is nothing yet, before any mail', async () => {
    sdk.answers.list_ai_kinds = quietWeek;
    sdk.answers.list_ai_record = { week: { ...week, sorted: 0, drafts: 0 }, earlier: 0, items: [] };
    await screenOf();
    expect(row('Sales leads').textContent).toMatch(/None this week/);
    expect(row('Answers you send').textContent).toMatch(/None kept this week/);
    expect(screen.getByText(/Nothing yet\. What it sorts and drafts/)).toBeTruthy();
  });

  it('opens a kind’s dial in a sheet: what it is, who fell into it, four settings, and who moved it', async () => {
    sdk.answers.ai_dials = dialsAnswer({
      'sales-lead': { setting: 'ask', by: 'u1', at: today(8, 20) },
    });
    await screenOf();
    fireEvent.click(row('Sales leads'));
    expect(screen.getByText('Prices, plans and seats.')).toBeTruthy();
    expect(screen.getByText('This week: Omar Haddad, Marcus Bell, and Tomas Rivera.')).toBeTruthy();
    expect(screen.getByText(/Maya moved it to Ask first at .*\./)).toBeTruthy();
    for (const setting of ['Off', 'Suggest', 'Ask first', 'Alone']) {
      expect(screen.getAllByText(setting).length).toBeGreaterThan(0);
    }
    // Each setting says what it does and costs; Alone on a reply says Later.
    expect(
      screen.getByText(/A finished reply\. One tap sends it\. About \$0\.0010 a draft\./),
    ).toBeTruthy();
    expect(setting('Alone, Later').getAttribute('aria-disabled')).toBe('true');
  });

  it('says how every workspace starts for a dial nobody moved', async () => {
    await screenOf();
    fireEvent.click(row('Support questions'));
    expect(screen.getByText('Nobody has moved it.')).toBeTruthy();
  });

  it('opens the kind a thread asked for, and nothing when the address names none', async () => {
    sdk.params = { open: 'sales-lead' };
    await screenOf();
    expect(screen.getByText('Prices, plans and seats.')).toBeTruthy();
    cleanup();
    sdk.params = {};
    await screenOf();
    expect(screen.queryByText('Prices, plans and seats.')).toBeNull();
  });

  it('moves a dial for the owner, asking the API for exactly that', async () => {
    await screenOf();
    fireEvent.click(row('Sales leads'));
    pick('Ask first');
    await waitFor(() => expect(ask('set_ai_dial')).toHaveLength(1));
    expect(ask('set_ai_dial')[0]).toEqual([
      'set_ai_dial',
      { body: { kind: 'sales-lead', setting: 'ask' } },
    ]);
  });

  it('does not ask for a setting a kind may not take: Alone on a reply, Ask first on a locked kind', async () => {
    await screenOf();
    fireEvent.click(row('Sales leads'));
    pick('Alone, Later');
    close();
    fireEvent.click(screen.getByRole('button', { name: 'Angry messages, Suggest, locked' }));
    expect(
      screen.getByText('Locked: it writes a draft at most, and a person sends it.'),
    ).toBeTruthy();
    expect(setting('Ask first, Locked').getAttribute('aria-disabled')).toBe('true');
    pick('Ask first, Locked');
    pick('Alone, Locked');
    expect(ask('set_ai_dial')).toHaveLength(0);
  });

  it('lets filing go to Alone and Off', async () => {
    sdk.answers.ai_dials = dialsAnswer({ spam: { setting: 'suggest' } });
    await screenOf();
    fireEvent.click(row('Spam'));
    pick('Alone');
    await waitFor(() => expect(ask('set_ai_dial')).toHaveLength(1));
    expect(ask('set_ai_dial')[0]?.[1]).toEqual({ body: { kind: 'spam', setting: 'alone' } });
    pick('Off');
    await waitFor(() => expect(ask('set_ai_dial')).toHaveLength(2));
    expect(ask('set_ai_dial')[1]?.[1]).toEqual({ body: { kind: 'spam', setting: 'off' } });
  });

  it('stays where it was and says so when a move did not save, and Try again asks again', async () => {
    sdk.failed = ['set_ai_dial'];
    await screenOf();
    fireEvent.click(row('Sales leads'));
    pick('Ask first');
    await waitFor(() =>
      expect(screen.getByText('That didn’t save. Sales leads stays on Suggest.')).toBeTruthy(),
    );
    tap('Try again');
    await waitFor(() => expect(ask('set_ai_dial')).toHaveLength(2));
    expect(ask('set_ai_dial')[1]).toEqual(ask('set_ai_dial')[0]);
  });

  it('closes the sheet on its cross, because a move saves at once', async () => {
    await screenOf();
    fireEvent.click(row('Sales leads'));
    expect(screen.getByText('Prices, plans and seats.')).toBeTruthy();
    close();
    expect(screen.queryByText('Prices, plans and seats.')).toBeNull();
  });

  it('gives a teammate the same list, who moved a dial, and nothing to open', async () => {
    sdk.role = 'teammate';
    sdk.user = 'u2';
    sdk.answers.ai_dials = dialsAnswer({
      'sales-lead': { setting: 'ask', by: 'u1', at: today(8, 20) },
    });
    await screenOf();
    expect(screen.getByText('Only Maya can switch it or change these.')).toBeTruthy();
    expect(screen.getByText(/Maya moved it to Ask first at /)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Sales leads,/ })).toBeNull();
    // Even asked to open one, a teammate gets no dial and no way to move it.
    expect(ask('set_ai_dial')).toHaveLength(0);
  });

  it('gives a teammate no sheet even when a thread sent them to a kind', async () => {
    sdk.role = 'teammate';
    sdk.user = 'u2';
    sdk.params = { open: 'sales-lead' };
    await screenOf();
    expect(screen.queryByText('Prices, plans and seats.')).toBeNull();
  });

  it('reads offline, and opens nothing', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    await screenOf();
    expect(screen.queryByRole('button', { name: /^Sales leads,/ })).toBeNull();
    expect(screen.getByText(/Sales leads/)).toBeTruthy();
  });

  it('keeps the dials where they are while the AI is switched off, quiet, and keeps the owner’s way in', async () => {
    sdk.answers.ai_state = { on: false, by: 'u1', at: today(8, 20) };
    await screenOf();
    expect(screen.getByText(/the dials keep their places/)).toBeTruthy();
    expect(row('Sales leads').textContent).toMatch(/Suggest/);
  });

  it('says it did not load for any of the three it reads, and asks again for all', async () => {
    for (const failing of ['ai_dials', 'list_ai_kinds', 'ai_state']) {
      sdk.erroring = [failing];
      await screenOf();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(sdk.refetch).toHaveBeenCalledTimes(3);
      sdk.refetch.mockClear();
      cleanup();
    }
  });

  it('reads at 1440 as a dialog, in Spanish and in en-XA', async () => {
    await screenOf('desktop');
    fireEvent.click(row('Sales leads'));
    expect(screen.getByText('Prices, plans and seats.')).toBeTruthy();
    expect(setting('Alone, Later')).toBeTruthy();
    cleanup();
    await screenOf('phone', 'es');
    expect(screen.getAllByText(es['app.aiDial.group.sort']).length).toBeGreaterThan(0);
    expect(screen.getAllByText(es['design.dial.suggest']).length).toBeGreaterThan(0);
    cleanup();
    await screenOf('phone', 'en-XA');
    expect(document.body.textContent).toMatch(/[ÀÁÂÃÄÅàáâãäåéíóúñ]/);
  });

  it('goes on to what it did, and back to More', async () => {
    await screenOf();
    tap('See all');
    expect(nav.push).toHaveBeenCalledWith('/more/ai/record');
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalled();
  });
});

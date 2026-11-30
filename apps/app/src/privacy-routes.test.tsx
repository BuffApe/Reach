// Privacy (C-042): the approved views, wired to BuffCore's export requests and to `contacts`' forgets.
// The shell, the API client and the router are doubles; what the screens ask, what they send and where
// they go is tested. Made-up people only.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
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
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  /** What an action answers with when it fails, by route name. */
  rejects: {} as Record<string, unknown>,
  refetch: vi.fn(),
  calls: [] as [string, unknown][],
  reads: [] as [string, boolean][],
  role: 'owner',
  signOut: vi.fn(async () => undefined),
}));

vi.mock('expo-router', () => ({ router: nav, useLocalSearchParams: () => ({ id: 'lena' }) }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: { baseUrl: 'https://api.test' }, signOut: sdk.signOut }),
  useMe: () => ({
    user: { id: 'maya', name: 'Maya Torres', email: 'maya@lumennotes.example' },
    accounts: [{ id: 'acc', displayId: 'a', role: sdk.role, isPrimary: true }],
  }),
  useAccountId: () => 'acc',
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    _input: unknown,
    options?: { enabled?: boolean },
  ) => {
    sdk.reads.push([route.name, options?.enabled ?? true]);
    return {
      data: sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (
      input: unknown,
      options?: { onSuccess?: () => void; onError?: (error: unknown) => void },
    ) => {
      sdk.calls.push([route.name, input]);
      if (route.name in sdk.rejects) options?.onError?.(sdk.rejects[route.name]);
      else options?.onSuccess?.();
    },
    isPending: false,
  }),
}));

const wrap = (locale: 'en' | 'es' = 'en') => {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return ({ children }: { children: ReactNode }) => (
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{children}</SizeProvider>
    </I18nProvider>
  );
};
const show = (ui: ReactNode) => render(ui, { wrapper: wrap() });

const stale = { messageKey: 'identity.errors.signInAgain' };
const MAYA = { userId: 'maya', name: 'Maya Torres', role: 'owner' };
const SAM = { userId: 'sam', name: 'Sam Okafor', role: 'teammate' };
const ready = {
  id: 'e1',
  type: 'export',
  status: 'ready',
  askedBy: 'maya',
  askedAt: '2026-11-19T15:00:00.000Z',
  expiresAt: '2026-11-26T15:00:00.000Z',
  endedAt: null,
};
const kept = {
  id: 'f1',
  status: 'waiting',
  askedBy: 'sam',
  askedAt: '2026-11-24T15:00:00.000Z',
  holdUntil: '2026-12-01T15:00:00.000Z',
  endedAt: null,
  removed: null,
  copies: 0,
  person: { id: 'lena', name: 'Lena Haugen', email: 'lena@example.com', phone: null },
};
const done = {
  id: 'f2',
  status: 'done',
  askedBy: 'maya',
  askedAt: '2026-11-19T15:00:00.000Z',
  holdUntil: '2026-11-26T15:00:00.000Z',
  endedAt: '2026-11-26T09:00:00.000Z',
  removed: { addresses: 1, tags: 1, origin: 1, consent: 2, conversations: 1, messages: 3 },
  copies: 1,
  person: null,
};

beforeEach(() => {
  sdk.answers = {
    list_rights: { people: [MAYA, SAM] },
    list_account_requests: { items: [ready], nextCursor: null },
    privacy_list: { items: [kept, done], holdDays: 7 },
    get_summary: { total: 299, tags: [], kinds: [] },
    count: { total: 18 },
  };
  sdk.loading = false;
  sdk.failed = [];
  sdk.rejects = {};
  sdk.role = 'owner';
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  sdk.reads = [];
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

const privacy = async () => {
  const { usePrivacy } = await import('./screens/privacy.ts');
  return renderHook(() => usePrivacy(), { wrapper: wrap() });
};

describe('Privacy', () => {
  it('says what a copy holds today, where the copy stands, and every request with who asked', async () => {
    const { default: Privacy } = await import('./app/more/settings/privacy/index.tsx');
    show(<Privacy />);
    expect(screen.getByText(/Today: 299 people and 18 conversations/)).toBeTruthy();
    expect(screen.getByText(/Ready until/)).toBeTruthy();
    expect(screen.getByText(/Forgetting Lena Haugen/)).toBeTruthy();
    expect(screen.getByText(/Sam/)).toBeTruthy();
    fireEvent.click(screen.getByText('Find the person'));
    expect(nav.push).toHaveBeenCalledWith('/more/settings/privacy/find');
  });

  it('puts the forgets and the copies together, newest first, a forget that ran with a count and no name', async () => {
    const { result } = await privacy();
    expect(result.current.requests.map((r) => [r.id, r.what, r.status, r.name])).toEqual([
      ['f2', 'forget', 'done', undefined],
      ['f1', 'forget', 'waiting', 'Lena Haugen'],
      ['e1', 'workspace', 'ready', undefined],
    ]);
    // Their record, an address, a tag, where they came from, two answers, a conversation, three messages.
    expect(result.current.requests[0]).toMatchObject({
      removed: 10,
      opens: true,
      by: { first: 'Maya' },
    });
    expect(result.current.requests[1]).toMatchObject({ opens: true, by: { name: 'Sam Okafor' } });
    expect(result.current.requests[2]?.opens).toBeUndefined();
    expect(result.current.everything).toMatchObject({ people: 299, conversations: 18 });
    expect(result.current.everything.copy).toEqual({
      status: 'ready',
      madeAt: ready.askedAt,
      expiresAt: ready.expiresAt,
    });
  });

  it('opens a done forget’s proof, which names nobody, and closes it; a kept person’s row does not open one', async () => {
    const { result } = await privacy();
    expect(result.current.proof).toBeUndefined();
    act(() => result.current.onOpen('f1'));
    expect(result.current.proof).toBeUndefined();
    act(() => result.current.onOpen('f2'));
    expect(result.current.proof).toMatchObject({
      by: { first: 'Maya' },
      asked: done.askedAt,
      done: done.endedAt,
      copies: 1,
      holds: { addresses: 1, tags: 1, consent: 2, conversations: 1, messages: 3, notes: 0 },
    });
    expect(JSON.stringify(result.current.proof)).not.toContain('Lena');
    act(() => result.current.onCloseProof());
    expect(result.current.proof).toBeUndefined();
  });

  it('asks for a copy of the workspace, and asks to sign in again when the sign-in is too old', async () => {
    const { result } = await privacy();
    act(() => result.current.onCopy());
    expect(sdk.calls).toEqual([['request_account_export', { params: { accountId: 'acc' } }]]);
    expect(sdk.refetch).toHaveBeenCalled();
    sdk.rejects.request_account_export = stale;
    act(() => result.current.onCopy());
    expect(result.current.everything.copy).toEqual({ status: 'sign-in' });
    act(() => result.current.onSignIn());
    expect(sdk.signOut).toHaveBeenCalledOnce();
    // A failure that isn't a stale sign-in leaves the copy as it was.
    sdk.rejects.request_account_export = { messageKey: 'other' };
    act(() => result.current.onCopy());
    expect(result.current.everything.copy.status).toBe('ready');
  });

  it('downloads the ready copy from BuffCore’s own address, and does nothing when none is ready', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const { result } = await privacy();
    result.current.onDownload();
    expect(open).toHaveBeenCalledWith(
      'https://api.test/v1/privacy/requests/e1/download',
      '_blank',
      'noopener,noreferrer',
    );
    sdk.answers.list_account_requests = { items: [], nextCursor: null };
    const none = await privacy();
    none.result.current.onDownload();
    expect(open).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it('says how each state of the copy reads: being made, failed, ended, and ended by a forget', async () => {
    const state = async (over: object) => {
      sdk.answers.list_account_requests = { items: [{ ...ready, ...over }], nextCursor: null };
      return (await privacy()).result.current.everything.copy;
    };
    expect(await state({ status: 'waiting' })).toEqual({ status: 'waiting' });
    expect(await state({ status: 'failed' })).toEqual({ status: 'failed' });
    expect(await state({ status: 'cancelled' })).toEqual({ status: 'none' });
    expect(await state({ status: 'expired', endedAt: ready.expiresAt })).toEqual({
      status: 'expired',
      endedAt: ready.expiresAt,
      forgot: false,
    });
    expect(await state({ status: 'expired', endedAt: '2026-11-22T10:00:00.000Z' })).toEqual({
      status: 'expired',
      endedAt: '2026-11-22T10:00:00.000Z',
      forgot: true,
    });
  });

  it('shows a Teammate where things stand and whom to ask, with nothing to press', async () => {
    sdk.role = 'teammate';
    const { result } = await privacy();
    expect(result.current).toMatchObject({ onlyLooking: true, owner: 'Maya' });
    const { default: Privacy } = await import('./app/more/settings/privacy/index.tsx');
    show(<Privacy />);
    expect(screen.queryByText('Find the person')).toBeNull();
  });

  it('knows an unnamed asker as Someone, and loads and fails as its answers do', async () => {
    sdk.answers.list_rights = { people: [] };
    const { result } = await privacy();
    expect(result.current.requests[0]?.by.name).toBe('Someone');
    sdk.failed = ['privacy_list'];
    expect((await privacy()).result.current.load).toBe('error');
    sdk.failed = [];
    sdk.loading = true;
    const loading = await privacy();
    expect(loading.result.current.load).toBe('loading');
    loading.result.current.onRetry?.();
    expect(sdk.refetch).toHaveBeenCalledTimes(4);
  });
});

describe('Find the person', () => {
  it('asks nothing until something is typed, then lists who matches', async () => {
    const { usePrivacyFind } = await import('./screens/privacy.ts');
    sdk.answers.privacy_find = {
      items: [{ id: 'lena', name: 'Lena Haugen', email: 'lena@example.com', phone: null }],
    };
    const { result } = renderHook(() => usePrivacyFind(), { wrapper: wrap() });
    expect(result.current.people).toEqual([]);
    expect(sdk.reads.filter(([name]) => name === 'privacy_find').at(-1)).toEqual([
      'privacy_find',
      false,
    ]);
    act(() => result.current.onQuery('lena'));
    expect(sdk.reads.filter(([name]) => name === 'privacy_find').at(-1)).toEqual([
      'privacy_find',
      true,
    ]);
    expect(result.current.people).toEqual([
      { id: 'lena', name: 'Lena Haugen', email: 'lena@example.com', phone: undefined },
    ]);
    result.current.onRetry?.();
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('opens the person picked, and goes back to Privacy', async () => {
    const { default: Find } = await import('./app/more/settings/privacy/find.tsx');
    sdk.answers.privacy_find = {
      items: [{ id: 'lena', name: 'Lena Haugen', email: 'lena@example.com', phone: null }],
    };
    show(<Find />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'lena' } });
    fireEvent.click(screen.getByText('Lena Haugen'));
    expect(nav.push).toHaveBeenCalledWith('/more/settings/privacy/lena');
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalled();
  });
});

describe('One person', () => {
  const lena = {
    person: {
      id: 'lena',
      name: 'Lena Haugen',
      email: 'lena@example.com',
      phone: null,
      kind: null,
      tags: ['beta user'],
    },
    holds: { addresses: 1, tags: 1, origin: 1, consent: 1, suggestions: 1 },
    forget: null as unknown,
    copies: 1,
    holdDays: 7,
  };
  const person = async () => {
    const { usePrivacyPerson } = await import('./screens/privacy.ts');
    return renderHook(() => usePrivacyPerson('lena'), { wrapper: wrap() });
  };
  beforeEach(() => {
    sdk.answers.privacy_person = lena;
  });

  it('says who they are and what Reach holds, and offers no copy of one person BuffCore cannot make', async () => {
    const { result } = await person();
    expect(result.current.person).toMatchObject({
      name: 'Lena Haugen',
      first: 'Lena',
      email: 'lena@example.com',
      phone: undefined,
      kind: 'New',
      tags: ['beta user'],
    });
    expect(result.current.holds).toMatchObject({
      addresses: 1,
      tags: 1,
      origin: 1,
      consent: 1,
      suggestions: 1,
    });
    expect(result.current).toMatchObject({ holdDays: 7, backupDays: 30 });
    // No copy of one person: BuffCore can't make one yet, so the screen offers none (PEOPLE-21).
    expect('copy' in result.current).toBe(false);
    expect(result.current.forget).toMatchObject({ state: 'none', copies: 1 });
    const { default: Person } = await import('./app/more/settings/privacy/[id].tsx');
    show(<Person />);
    expect(screen.getByText('What Reach holds about Lena')).toBeTruthy();
    expect(screen.queryByText('Make a copy')).toBeNull();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalled();
  });

  it('asks first, then forgets, then reads where it stands', async () => {
    const { result } = await person();
    act(() => result.current.onForget());
    expect(result.current.forget.state).toBe('asking');
    act(() => result.current.onCancel());
    expect(result.current.forget.state).toBe('none');
    act(() => result.current.onForget());
    act(() => result.current.onConfirm());
    expect(sdk.calls).toEqual([['privacy_forget', { params: { id: 'lena' } }]]);
    expect(sdk.refetch).toHaveBeenCalled();
    expect(result.current.forget.state).toBe('none');
  });

  it('asks to sign in again when the sign-in is too old, and says nothing was forgotten when it fails', async () => {
    const { result } = await person();
    act(() => result.current.onForget());
    sdk.rejects.privacy_forget = stale;
    act(() => result.current.onConfirm());
    expect(result.current.forget).toMatchObject({ state: 'asking', signIn: true, failed: false });
    act(() => result.current.onSignIn());
    expect(sdk.signOut).toHaveBeenCalledOnce();
    sdk.rejects.privacy_forget = { messageKey: 'other' };
    act(() => result.current.onConfirm());
    expect(result.current.forget).toMatchObject({ state: 'asking', signIn: false, failed: true });
  });

  it('shows the hold with its day, and keeps them', async () => {
    sdk.answers.privacy_person = { ...lena, forget: kept };
    const { result } = await person();
    expect(result.current.forget).toMatchObject({ state: 'hold', until: kept.holdUntil });
    act(() => result.current.onKeep());
    expect(sdk.calls).toEqual([['privacy_keep', { params: { id: 'lena' } }]]);
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('reads as a Teammate does: where things stand, nothing to press', async () => {
    sdk.role = 'teammate';
    const { result } = await person();
    expect(result.current).toMatchObject({ onlyLooking: true, owner: 'Maya' });
  });

  it('loads, fails and retries as its answer does', async () => {
    sdk.answers.privacy_person = undefined;
    sdk.failed = ['privacy_person'];
    const { result } = await person();
    expect(result.current.load).toBe('error');
    expect(result.current.person.name).toBe('');
    expect(result.current.forget.until).toBeTruthy();
    result.current.onRetry?.();
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });
});

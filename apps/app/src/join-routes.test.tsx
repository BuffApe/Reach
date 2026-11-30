// /join (C-124): the page Sam's invitation email opens. The shell and the API client are doubles;
// what the page asks of the API, what it says for each answer and where it goes is what is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const TOKEN = 'b7'.repeat(32);

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
const sdk = vi.hoisted(() => ({
  /** What the accept call answers: nothing is a success; an error is what it fails with. */
  refusal: undefined as undefined | { status: number; code: string },
  mutate: vi.fn(),
  signOut: vi.fn(),
  /** What `GET /v1/me` lists: his own workspace, then Maya's once accepting has refreshed it. */
  accounts: [{ id: 'own', role: 'owner', isPrimary: true }] as {
    id: string;
    role: string;
    isPrimary: boolean;
  }[],
  /** What it lists once the invitation is accepted. */
  afterAccept: undefined as undefined | { id: string; role: string; isPrimary: boolean }[],
  /** Opening a workspace: the page's `setAccountId`. */
  open: vi.fn(() => true),
}));

vi.mock('expo-router', () => ({ router: nav }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {}, signOut: sdk.signOut }),
  useAccountSwitch: () => ({ accountId: undefined, setAccountId: sdk.open }),
  useMe: () => ({
    user: { id: 'u9', name: 'Ada Mensah', email: 'ada.mensah@example.com' },
    accounts: sdk.accounts,
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (
      input: unknown,
      options?: { onSuccess?: () => void; onError?: (e: unknown) => void },
    ) => {
      sdk.mutate(route.name, input);
      if (sdk.refusal) options?.onError?.(sdk.refusal);
      else {
        // The accepted invitation puts Maya's workspace in what `GET /v1/me` lists.
        if (sdk.afterAccept) sdk.accounts = sdk.afterAccept;
        options?.onSuccess?.();
      }
    },
  }),
}));

function show(locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return import('./app/join.tsx').then(({ default: Join }) =>
    render(
      <I18nProvider translator={translator}>
        <SizeProvider size="phone">
          <Join />
        </SizeProvider>
      </I18nProvider>,
    ),
  );
}
const tap = (words: string) => fireEvent.click(screen.getByText(words));

/** The tab keeps the token across a sign-in that comes back without the #. */
const KEY = 'reach.join';

const OWN = { id: 'own', role: 'owner', isPrimary: true };
const MAYAS = { id: 'maya', role: 'teammate', isPrimary: false };

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.location.hash = `#${TOKEN}`;
  sdk.refusal = undefined;
  sdk.accounts = [OWN];
  sdk.afterAccept = undefined;
});
afterEach(() => {
  vi.clearAllMocks();
});

describe('/join', () => {
  it('accepts the token in the address once, then says Sam is on the team', async () => {
    await show();
    await act(() => Promise.resolve());
    expect(sdk.mutate.mock.calls).toEqual([['accept_invite', { body: { token: TOKEN } }]]);
    expect(screen.getByText('You’re on the team')).toBeTruthy();
    expect(
      screen.getByText(/A workspace of your own, if you have one, is kept as it was/),
    ).toBeTruthy();
    // It is used: the tab keeps nothing, so a reload cannot try it again.
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
    tap('Open Reach');
    expect(nav.replace).toHaveBeenCalledWith('/');
  });

  it('opens Maya’s workspace, not his own, and this device keeps it open (C-126)', async () => {
    sdk.afterAccept = [OWN, MAYAS];
    await show();
    await act(() => Promise.resolve());
    expect(sdk.open).toHaveBeenCalledWith('maya');
    expect(sdk.open).toHaveBeenCalledTimes(1);
    expect(
      JSON.parse(window.localStorage.getItem('reach.workspace.open.u9') ?? 'null'),
    ).toMatchObject({
      id: 'maya',
    });
  });

  it('opens none while the new workspace is not in his list yet, and none when the invitation fails', async () => {
    await show();
    await act(() => Promise.resolve());
    expect(sdk.open).not.toHaveBeenCalled();
    sdk.refusal = { status: 409, code: 'invite_invalid' };
    await show();
    expect(sdk.open).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('reach.workspace.open.u9')).toBeNull();
  });

  it('says so, with a way forward, when the invitation can no longer be used', async () => {
    sdk.refusal = { status: 409, code: 'invite_invalid' };
    await show();
    expect(screen.getByText('This invitation can’t be used')).toBeTruthy();
    expect(screen.getByText(/It expired, was cancelled, or was already used/)).toBeTruthy();
    expect(screen.getByText(/Ask the person who invited you for a new one/)).toBeTruthy();
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
    tap('Open Reach');
    expect(nav.replace).toHaveBeenCalledWith('/');
  });

  it('says it is for another address when someone else is signed in, and signs out to use the right one', async () => {
    sdk.refusal = { status: 403, code: 'forbidden' };
    await show();
    expect(screen.getByText('This invitation is for another address')).toBeTruthy();
    expect(screen.getByText(/ada\.mensah@example\.com is signed in here/)).toBeTruthy();
    // The token is kept, so the right address tries it again once it is in.
    expect(window.sessionStorage.getItem(KEY)).toBe(TOKEN);
    tap('Use the invited address');
    expect(sdk.signOut).toHaveBeenCalled();
  });

  it('says he is already on the team when he already is', async () => {
    sdk.refusal = { status: 409, code: 'already_member' };
    await show();
    expect(screen.getByText('You’re already on this team')).toBeTruthy();
  });

  it('says it cannot be used when the address has no token, and asks BuffCore nothing', async () => {
    window.location.hash = '';
    await show();
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(screen.getByText('This invitation can’t be used')).toBeTruthy();
  });

  it('finds the token kept for the tab when sign-in came back without the #', async () => {
    window.sessionStorage.setItem(KEY, TOKEN);
    window.location.hash = '';
    await show();
    expect(sdk.mutate).toHaveBeenCalledWith('accept_invite', { body: { token: TOKEN } });
  });

  it('is in Spanish, and in the pseudo-locale', async () => {
    const spanish = await show('es');
    expect(screen.getByText('Ya estás en el equipo')).toBeTruthy();
    spanish.unmount();
    await show('en-XA');
    expect(screen.queryByText('You’re on the team')).toBeNull();
  });
});

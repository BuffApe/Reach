// Alerts (C-024): the approved view, wired to what `conversations` and BuffCore's notification
// settings answer. The shell, the API client and the router are doubles; what the screen asks, what
// it saves and where it goes is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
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
  refetch: vi.fn(),
  calls: [] as [string, unknown][],
  reset: vi.fn(),
  pending: false,
}));
const native = vi.hoisted(() => ({ os: 'web', openSettings: vi.fn() }));

vi.mock('expo-router', () => ({ router: nav }));
vi.mock('react-native', async (original) => {
  const real = await original<typeof import('react-native')>();
  return {
    ...real,
    Platform: {
      ...real.Platform,
      get OS() {
        return native.os;
      },
    },
    Linking: { ...real.Linking, openSettings: native.openSettings },
  };
});
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({ user: { id: 'maya', name: 'Maya Torres' } }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: sdk.answers[route.name],
    isPending: sdk.loading,
    isError: sdk.failed.includes(route.name),
    refetch: sdk.refetch,
  }),
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: () => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.();
    },
    isPending: sdk.pending,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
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
function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  return render(ui, { wrapper: wrap(locale) });
}

const KINDS = ['mine', 'mention', 'reminder', 'handed', 'paused', 'milestone'];
const hours = { from: '21:00', to: '07:00', timeZone: 'America/Chicago' };
/** What BuffCore's settings keep: a kind turned off there stays so whenever quiet hours change. */
const elsewhere = { key: 'other.kind', label: 'Other', channels: ['email'], off: ['email'] };

beforeEach(() => {
  sdk.answers = {
    get_alert_settings: { kinds: KINDS.map((id) => ({ id, on: true })), none: false },
    get_settings: { kinds: [elsewhere], quietHours: hours },
    list_lines: {
      items: [
        { id: 'l-hello', address: 'hello@lumennotes.example', personal: false, ownerId: null },
        { id: 'l-sam', address: 'sam@lumennotes.example', personal: true, ownerId: 'sam' },
        { id: 'l-maya', address: 'maya@lumennotes.example', personal: true, ownerId: 'maya' },
      ],
      nextCursor: null,
    },
  };
  sdk.loading = false;
  sdk.pending = false;
  sdk.failed = [];
  native.os = 'web';
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
  Reflect.deleteProperty(globalThis, 'Notification');
});

const open = () => import('./app/more/settings/alerts.tsx');
const alerts = async () => {
  const { useAlerts } = await import('./screens/alerts.ts');
  return renderHook(() => useAlerts(), { wrapper: wrap() });
};

describe('Alerts', () => {
  it('lists the six kinds, names her own address, and shows her quiet hours', async () => {
    const { default: Alerts } = await open();
    show(<Alerts />);
    expect(screen.getAllByText('Alerts').length).toBeGreaterThan(0);
    expect(screen.getByText('Mail to your own address')).toBeTruthy();
    expect(screen.getByText('Anything that comes to maya@lumennotes.example.')).toBeTruthy();
    expect(screen.getByText('Like “100 confirmed”.')).toBeTruthy();
    expect(screen.getByText('From')).toBeTruthy();
    expect(screen.getByText(/never show the words of a message/)).toBeTruthy();
  });

  it('says "your own address" until she has one', async () => {
    sdk.answers.list_lines = { items: [], nextCursor: null };
    const { default: Alerts } = await open();
    show(<Alerts />);
    expect(screen.getByText('Anything that comes to your own address.')).toBeTruthy();
  });

  it('turns one kind off, then all at once, and asks for the answer again', async () => {
    const { default: Alerts } = await open();
    show(<Alerts />);
    fireEvent.click(screen.getByLabelText('A milestone'));
    expect(sdk.calls).toEqual([
      ['set_alert_settings', { body: { kinds: [{ id: 'milestone', on: false }] } }],
    ]);
    fireEvent.click(screen.getByLabelText('Buzz your phone'));
    expect(sdk.calls[1]).toEqual(['set_alert_settings', { body: { none: true } }]);
    expect(sdk.refetch).toHaveBeenCalledTimes(2);
  });

  it('shows what she turned off, and all off with the kinds waiting', async () => {
    sdk.answers.get_alert_settings = {
      kinds: KINDS.map((id) => ({ id, on: id !== 'mention' })),
      none: true,
    };
    const { default: Alerts } = await open();
    show(<Alerts />);
    expect(screen.getByText(/Nothing buzzes, and everything still waits in Reach/)).toBeTruthy();
  });

  it('turns quiet hours off, keeping what BuffCore holds besides', async () => {
    const { default: Alerts } = await open();
    show(<Alerts />);
    fireEvent.click(screen.getByLabelText('Quiet hours'));
    expect(sdk.calls).toEqual([
      ['update_settings', { body: { off: { 'other.kind': ['email'] }, quietHours: null } }],
    ]);
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('turns quiet hours on in her own zone, and moves their ends', async () => {
    sdk.answers.get_settings = { kinds: [], quietHours: null };
    const { result } = await alerts();
    expect(result.current.quiet).toEqual({ on: false, from: '21:00', to: '07:00' });
    result.current.onQuiet(true);
    expect(sdk.calls[0]).toEqual([
      'update_settings',
      {
        body: {
          off: {},
          quietHours: {
            from: '21:00',
            to: '07:00',
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        },
      },
    ]);
    sdk.answers.get_settings = { kinds: [elsewhere], quietHours: hours };
    const set = await alerts();
    set.result.current.onQuietFrom('22:30');
    set.result.current.onQuietTo('06:00');
    expect(sdk.calls[1]?.[1]).toEqual({
      body: { off: { 'other.kind': ['email'] }, quietHours: { ...hours, from: '22:30' } },
    });
    expect(sdk.calls[2]?.[1]).toEqual({
      body: { off: { 'other.kind': ['email'] }, quietHours: { ...hours, to: '06:00' } },
    });
  });

  it('waits for a save in flight rather than sending another', async () => {
    sdk.pending = true;
    const { result } = await alerts();
    result.current.onKind('mine', false);
    result.current.onAll(false);
    result.current.onQuiet(false);
    expect(sdk.calls).toEqual([]);
  });

  it('says when the phone has not allowed notifications, and opens its settings', async () => {
    Object.assign(globalThis, { Notification: { permission: 'denied' } });
    const { default: Alerts } = await open();
    show(<Alerts />);
    expect(screen.getByText(/hasn’t allowed notifications/)).toBeTruthy();
    // A browser has no settings to open for her.
    fireEvent.click(screen.getByText('Allow on this phone'));
    expect(native.openSettings).not.toHaveBeenCalled();
    native.os = 'ios';
    native.openSettings.mockRejectedValueOnce(new Error('no settings'));
    fireEvent.click(screen.getByText('Allow on this phone'));
    expect(native.openSettings).toHaveBeenCalledOnce();
  });

  it('goes back, or to More when there is nothing to go back to', async () => {
    const { default: Alerts } = await open();
    show(<Alerts />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });

  it('says it did not load, and tries again', async () => {
    sdk.failed = ['get_alert_settings'];
    const { default: Alerts } = await open();
    show(<Alerts />);
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledTimes(2);
    expect(sdk.refetch).toHaveBeenCalledTimes(2);
  });

  it('is in Spanish', async () => {
    const { default: Alerts } = await open();
    show(<Alerts />, 'es');
    expect(screen.getAllByText('Notificaciones').length).toBeGreaterThan(0);
  });
});

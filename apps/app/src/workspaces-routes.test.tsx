// Sam in two workspaces (C-126): the list, switching, what this device keeps open and the notice that
// a team dropped him. The shell and the API client are doubles; which workspace every call acts for,
// what is kept and what is said is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  /** What `GET /v1/me` lists for Sam: his own workspace, and Maya's. */
  accounts: [] as { id: string; role: string; isPrimary: boolean }[],
  /** The workspace open now, as BuffCore's `useAccountId` says; undefined while none was chosen. */
  open: undefined as string | undefined,
  /** What each workspace answers to a call acting for it, by its id, then the route's name. */
  answers: {} as Record<string, Record<string, unknown>>,
  /** Every call made acting for a workspace: its id and the route's name. */
  asked: [] as [string, string][],
  setAccountId: vi.fn((_id: string | undefined) => true),
  /** A workspace's route that answers only when its gate is opened: its id, then the route's name. */
  held: {} as Record<string, Record<string, Promise<void>>>,
}));

vi.mock('expo-router', () => ({ router: nav }));
vi.mock('./screens/use-home-brief.ts', () => ({ useHomeBrief: () => ({}) }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({
    api: {
      withAccount: (id: string) => ({
        call: async (route: { name: string }) => {
          sdk.asked.push([id, route.name]);
          await sdk.held[id]?.[route.name];
          const answer = sdk.answers[id]?.[route.name];
          if (answer instanceof Error) throw answer;
          return answer;
        },
      }),
    },
  }),
  useMe: () => ({ user: { id: 'u2', name: 'Sam Okafor' }, accounts: sdk.accounts }),
  useAccountId: () => sdk.open,
  useAccountSwitch: () => ({ accountId: sdk.open, setAccountId: sdk.setAccountId }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: sdk.answers[sdk.open ?? 'own']?.[route.name],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useAction: () => ({ mutate: vi.fn(), isPending: false }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const OWN = { id: 'own', role: 'owner', isPrimary: true };
const HERS = { id: 'maya', role: 'teammate', isPrimary: false };
const profile = (businessName: string) => ({ profile: { businessName } });
const rights = (owner: string) => ({
  people: [
    { userId: 'u1', name: owner, role: 'owner', rights: [] },
    { userId: 'u2', name: 'Sam Okafor', role: 'teammate', rights: [] },
  ],
});
const KEPT = 'reach.workspace.open.u2';
/** What this device keeps open for Sam, as the storage holds it now. */
const kept = () => JSON.parse(window.localStorage.getItem(KEPT) ?? 'null');
/** A gate for a route's answer: `release` lets it through. */
function gate() {
  let release = () => {};
  const closed = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { closed, release };
}

beforeEach(() => {
  window.localStorage.clear();
  nav.canGoBack.mockReturnValue(true);
  sdk.accounts = [OWN, HERS];
  sdk.open = 'maya';
  sdk.asked = [];
  sdk.held = {};
  sdk.answers = {
    own: { get_site: profile('Okafor Studio'), list_rights: rights('Sam Okafor') },
    maya: { get_site: profile('Lumen Notes'), list_rights: rights('Maya Torres') },
  };
});

it('Home gives a watcher the owner’s line or a link to view the held domain’s addresses', async () => {
  const { default: Home } = await import('./app/index.tsx');
  sdk.accounts = [{ ...HERS, role: 'watcher' }];
  sdk.answers.maya = {
    get_site: profile('BuffApe'),
    list_rights: {
      people: [
        { userId: 'u1', name: 'Dalia Vale', role: 'owner' },
        { userId: 'u2', name: 'Helen Ruiz', role: 'watcher' },
      ],
    },
    setup_next: { next: 'people', siteRead: true, emailSent: true, domain: 'ready' },
  };
  const first = show(<Home />);
  expect(screen.getByText(/Dalia and the team set up BuffApe/)).toBeTruthy();
  expect(screen.queryByText(/^Done/)).toBeNull();
  first.unmount();
  sdk.answers.maya.list_domains = {
    items: [
      {
        id: 'product',
        name: 'buffapereach.example',
        status: 'wrong',
        lastReadyAt: '2026-11-27T12:00:00Z',
      },
    ],
  };
  show(<Home />, 'es');
  expect(screen.getByText('buffapereach.example necesita un arreglo')).toBeTruthy();
  fireEvent.click(screen.getByText('Ver líneas'));
  expect(nav.push).toHaveBeenCalledWith('/more/lines');
});
afterEach(async () => {
  cleanup();
  vi.clearAllMocks();
  // A notice left on screen by one test is not the next one's.
  const { resetDropped } = await import('./screens/workspace-choice.ts');
  resetDropped();
});

describe('the workspaces page', () => {
  const page = async () => {
    const { default: Workspaces } = await import('./app/more/workspaces.tsx');
    return show(<Workspaces />);
  };

  it('lists his two with his role in each, asking each one for itself', async () => {
    await page();
    await waitFor(() => expect(screen.getByText('Lumen Notes')).toBeTruthy());
    expect(screen.getByText('Teammate · Maya’s team')).toBeTruthy();
    expect(screen.getByText('Okafor Studio')).toBeTruthy();
    expect(screen.getByText('Owner · Your own')).toBeTruthy();
    // Each workspace's name and Owner are asked of it, by its id, never of the one open for another.
    expect(sdk.asked).toContainEqual(['maya', 'get_site']);
    expect(sdk.asked).toContainEqual(['own', 'get_site']);
  });

  it('opens his own on its Home, and this device keeps it open', async () => {
    await page();
    await waitFor(() => expect(screen.getByText('Okafor Studio')).toBeTruthy());
    fireEvent.click(screen.getByText('Okafor Studio'));
    expect(sdk.setAccountId).toHaveBeenCalledWith('own');
    expect(nav.replace).toHaveBeenCalledWith('/');
    // What the device keeps is written after the tap; it is waited for, not read at once.
    await waitFor(() => expect(kept()).toEqual({ id: 'own', name: 'Okafor Studio' }));
  });

  it('keeps the name that arrives after he opened it, even once the page is gone', async () => {
    const slow = gate();
    sdk.held.own = { get_site: slow.closed };
    const { unmount } = await page();
    await waitFor(() => expect(screen.getByText('Lumen Notes')).toBeTruthy());
    // His own has not told its name: it is asked for by whose it is.
    fireEvent.click(screen.getByText('Your workspace'));
    await waitFor(() => expect(kept()).toEqual({ id: 'own', name: 'Your workspace' }));
    // He is on Home by the time it does, and the device now has the name he would see.
    unmount();
    slow.release();
    await waitFor(() => expect(kept()).toEqual({ id: 'own', name: 'Okafor Studio' }));
  });

  it('keeps the name on screen when the press is the previous render’s', async () => {
    // A row takes its handler in an effect, so a tap can land on the render before the one drawn.
    const { renderHook } = await import('@testing-library/react');
    const { useWorkspaces } = await import('./screens/use-workspaces.ts');
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
    const { result } = renderHook(() => useWorkspaces(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider translator={translator}>{children}</I18nProvider>
      ),
    });
    const before = result.current;
    expect(before.items.find((one) => one.id === 'own')?.name).toBe('Your workspace');
    await waitFor(() =>
      expect(result.current.items.find((one) => one.id === 'own')?.name).toBe('Okafor Studio'),
    );
    act(() => before.open('own'));
    expect(sdk.setAccountId).toHaveBeenCalledWith('own');
    expect(kept()).toEqual({ id: 'own', name: 'Okafor Studio' });
  });

  it('opens the one already open by going to its Home, and changes nothing', async () => {
    await page();
    await waitFor(() => expect(screen.getByText('Lumen Notes')).toBeTruthy());
    fireEvent.click(screen.getByText('Lumen Notes'));
    expect(sdk.setAccountId).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEPT)).toBeNull();
  });

  it('does not switch offline', async () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    await page();
    await waitFor(() => expect(screen.getByText('Okafor Studio')).toBeTruthy());
    fireEvent.click(screen.getByText('Okafor Studio'));
    expect(sdk.setAccountId).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEPT)).toBeNull();
    online.mockRestore();
  });

  it('goes back, and follows the connection as it comes and goes', async () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true);
    const { unmount } = await page();
    await waitFor(() => expect(screen.getByText('Okafor Studio')).toBeTruthy());
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalled();
    // The connection goes: his own can't be opened now.
    online.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    fireEvent.click(screen.getByText('Okafor Studio'));
    expect(sdk.setAccountId).not.toHaveBeenCalled();
    // It comes back: it can.
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    fireEvent.click(screen.getByText('Okafor Studio'));
    expect(sdk.setAccountId).toHaveBeenCalledWith('own');
    unmount();
    online.mockRestore();
  });

  it('names a workspace Reach has not read by whose it is', async () => {
    sdk.answers.maya = { get_site: { profile: null }, list_rights: rights('Maya Torres') };
    await page();
    await waitFor(() => expect(screen.getByText('Maya’s workspace')).toBeTruthy());
  });

  it('lists a workspace that cannot be asked as a workspace, with his role alone', async () => {
    const offline = new Error('unreachable');
    sdk.answers.maya = { get_site: offline, list_rights: offline };
    await page();
    await waitFor(() => expect(screen.getByText('Okafor Studio')).toBeTruthy());
    expect(screen.getByText('A workspace')).toBeTruthy();
    expect(screen.getByText('Teammate')).toBeTruthy();
  });

  it('says it in Spanish', async () => {
    const { default: Workspaces } = await import('./app/more/workspaces.tsx');
    show(<Workspaces />, 'es');
    await waitFor(() => expect(screen.getByText('Lumen Notes')).toBeTruthy());
    expect(screen.getByText('Integrante · Equipo de Maya')).toBeTruthy();
  });
});

describe('More names the workspace open, when there is another', () => {
  const more = async () => {
    sdk.answers.maya = {
      ...sdk.answers.maya,
      get_balance: { balanceCents: 199, level: 'ok', freeLeft: null, entries: [] },
    };
    const { default: More } = await import('./app/more.tsx');
    return show(<More />);
  };

  it('leads with it, his role and Switch, for someone in two', async () => {
    await more();
    await waitFor(() => expect(screen.getByText('Teammate · Maya’s team')).toBeTruthy());
    // The address is the workspace's, not his (PEOPLE-09).
    expect(screen.getByText('Lumen Notes’s address')).toBeTruthy();
    fireEvent.click(screen.getByText('Switch'));
    expect(nav.push).toHaveBeenCalledWith('/more/workspaces');
  });

  it('is as it was for someone in one', async () => {
    sdk.accounts = [OWN];
    sdk.open = undefined;
    await more();
    expect(screen.queryByText('Switch')).toBeNull();
    expect(screen.getByText('Your address')).toBeTruthy();
  });
});

/** The signed-in sections' hooks, drawn: the name the rail shows, and the notice Home says once. */
async function sections() {
  const { useDroppedNotice, useOpenWorkspace } = await import('./screens/use-open-workspace.ts');
  function Probe() {
    const open = useOpenWorkspace();
    const dropped = useDroppedNotice();
    return (
      <>
        <span>{`rail:${open.name ?? ''}:${open.several ? 'switch' : 'one'}`}</span>
        {dropped ? (
          <button type="button" onClick={dropped.dismiss}>{`dropped:${dropped.name}`}</button>
        ) : null}
      </>
    );
  }
  return show(<Probe />);
}

describe('the workspace open on this device', () => {
  it('names the workspace open on the rail, with the way to switch when there is another', async () => {
    await sections();
    expect(screen.getByText('rail:Lumen Notes:switch')).toBeTruthy();
    cleanup();
    sdk.accounts = [OWN];
    sdk.open = undefined;
    await sections();
    expect(screen.getByText('rail:Okafor Studio:one')).toBeTruthy();
  });

  it('opens again the workspace he left open, when he is still on its team', async () => {
    sdk.open = undefined;
    window.localStorage.setItem(KEPT, JSON.stringify({ id: 'maya', name: 'Lumen Notes' }));
    await sections();
    await waitFor(() => expect(sdk.setAccountId).toHaveBeenCalledWith('maya'));
  });

  it('keeps no other person’s choice: another account on this device starts on its own', async () => {
    sdk.open = undefined;
    window.localStorage.setItem(
      'reach.workspace.open.u7',
      JSON.stringify({ id: 'maya', name: 'x' }),
    );
    await sections();
    await act(() => Promise.resolve());
    expect(sdk.setAccountId).not.toHaveBeenCalled();
    expect(screen.queryByText(/dropped:/)).toBeNull();
  });

  it('opens his own and says once that the team dropped him, when he is no longer on it', async () => {
    sdk.accounts = [OWN];
    sdk.open = undefined;
    window.localStorage.setItem(KEPT, JSON.stringify({ id: 'maya', name: 'Lumen Notes' }));
    await sections();
    await waitFor(() => expect(screen.getByText('dropped:Lumen Notes')).toBeTruthy());
    // Nothing reopens it: the device forgot it was open.
    expect(window.localStorage.getItem(KEPT)).toBeNull();
    expect(sdk.setAccountId).not.toHaveBeenCalledWith('maya');
    fireEvent.click(screen.getByText('dropped:Lumen Notes'));
    expect(screen.queryByText(/dropped:/)).toBeNull();
    expect(window.localStorage.getItem('reach.workspace.dropped.u2')).toBeNull();
  });

  it('shows Home’s notice with his own workspace named, and Dismiss', async () => {
    sdk.accounts = [OWN];
    sdk.open = undefined;
    sdk.answers.own = {
      ...sdk.answers.own,
      get_site: profile('Okafor Studio'),
      setup_next: { next: null },
    };
    window.localStorage.setItem(KEPT, JSON.stringify({ id: 'maya', name: 'Lumen Notes' }));
    const { default: Home } = await import('./app/index.tsx');
    const { useOpenWorkspace } = await import('./screens/use-open-workspace.ts');
    const Both = () => {
      useOpenWorkspace();
      return <Home />;
    };
    show(<Both />);
    await waitFor(() => expect(screen.getByText('No longer on Lumen Notes')).toBeTruthy());
    expect(
      screen.getByText(
        'You’re no longer on its team, so Reach opened Okafor Studio, your own workspace.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('Dismiss'));
    expect(screen.queryByText('No longer on Lumen Notes')).toBeNull();
  });
});

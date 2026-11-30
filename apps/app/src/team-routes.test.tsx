// More › Team (C-072): the approved views, wired to BuffCore's members, roles and invitations. The
// shell and the API client are doubles; what the routes ask of the API and where they go is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  navigate: vi.fn(),
  setParams: vi.fn(),
  redirect: vi.fn(),
  canGoBack: vi.fn(() => true),
  search: {} as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  /** What a write answers. */
  results: {} as Record<string, unknown>,
  /** Each read the routes made: its route's name, what it asked and whether it was switched on. */
  asked: [] as [string, unknown, boolean][],
  loading: false,
  /** The names of the routes whose call failed. */
  failed: [] as string[],
  mutate: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
  me: {
    user: { id: 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [] as { id: string; displayId: string; role: string; isPrimary: boolean }[],
  },
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
  // Where a screen that is not his sends him: said in `nav.redirect`, drawing nothing.
  Redirect: ({ href }: { href: string }) => {
    nav.redirect(href);
    return null;
  },
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => sdk.me,
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean },
  ) => {
    const on = options?.enabled !== false;
    sdk.asked.push([route.name, input, on]);
    return {
      data: on ? sdk.answers[route.name] : undefined,
      isPending: on && sdk.loading,
      isFetching: false,
      isError: on && sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.mutate(route.name, input);
      if (!sdk.failed.includes(route.name)) options?.onSuccess?.(sdk.results[route.name]);
    },
    mutateAsync: async (input: unknown) => {
      sdk.mutate(route.name, input);
      if (sdk.failed.includes(route.name)) throw new Error('failed');
      return sdk.results[route.name];
    },
    isPending: false,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const tap = (words: string) => fireEvent.click(screen.getByText(words));

const LINK = `https://reach.example/join#${'a1'.repeat(32)}`;
const maya = { userId: 'u1', name: 'Maya Ortiz', role: 'owner', rights: [] };
const sam = { userId: 'u2', name: 'Sam Okafor', role: 'teammate', rights: [{ gives: 'x.y' }] };
const nobody = { userId: 'u3', role: 'watcher', rights: [] };
const rights = (...people: unknown[]) => ({ actions: [], roles: [], parts: [], people });
const waiting = (id: string, email: string, role: string | null = 'watcher') => ({
  id,
  accountId: 'a1',
  invitedBy: 'u1',
  email,
  role,
  scope: null,
  expiresAt: '2026-12-10T00:00:00.000Z',
  createdAt: '2026-11-20T00:00:00.000Z',
  acceptedAt: null,
  revokedAt: null,
});
const give = (people: unknown[], invites: unknown[] = []) => {
  sdk.answers.list_rights = rights(...people);
  sdk.answers.list_account_invites = { items: invites, nextCursor: null };
};

beforeEach(() => {
  nav.search = {};
  nav.canGoBack.mockReturnValue(true);
  sdk.answers = {};
  sdk.results = {};
  sdk.asked = [];
  sdk.loading = false;
  sdk.failed = [];
  sdk.me.user = { id: 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' };
  sdk.me.accounts = [
    { id: 'other', displayId: 'W-2', role: 'owner', isPrimary: false },
    { id: 'a1', displayId: 'W-1', role: 'owner', isPrimary: true },
  ];
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('/more/team', () => {
  const open = async (locale: 'en' | 'es' | 'en-XA' = 'en') => {
    const { default: Team } = await import('./app/more/team/index.tsx');
    return show(<Team />, locale);
  };

  it('is one line and an invite button when she is alone', async () => {
    give([maya]);
    await open();
    expect(screen.getByText('Just you, for now')).toBeTruthy();
    expect(screen.queryByText('Teammate')).toBeNull();
    tap('Invite someone');
    expect(nav.push).toHaveBeenCalledWith('/more/team/invite');
    // Every call is for her own workspace, the primary account, never another one.
    expect(sdk.asked).toContainEqual(['list_rights', { params: { accountId: 'a1' } }, true]);
    expect(sdk.asked).toContainEqual([
      'list_account_invites',
      { params: { accountId: 'a1' }, query: { limit: 100 } },
      true,
    ]);
    expect(JSON.stringify(sdk.asked)).not.toContain('other');
  });

  it('lists her first, then the others with their roles and the invitations waiting', async () => {
    give(
      [sam, maya, nobody],
      [waiting('i1', 'priya@lumennotes.example'), waiting('i2', 'x', null)],
    );
    await open();
    const text = document.body.textContent ?? '';
    expect(text.indexOf('Maya Ortiz (you)')).toBeLessThan(text.indexOf('Sam Okafor'));
    // One card: each row the name, then the role and the address on one line (PEOPLE-07).
    expect(screen.getByText('Owner · maya@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('Someone')).toBeTruthy();
    // No address given for Sam: his role alone.
    expect(screen.getByText('Teammate')).toBeTruthy();
    expect(screen.queryByText('Waiting to join')).toBeNull();
    expect(screen.getByText('Invited as Watcher · not joined yet')).toBeTruthy();
    // An invitation for one part only is not a team invitation.
    expect(screen.queryByText('x')).toBeNull();
    tap('Sam Okafor');
    expect(nav.push).toHaveBeenCalledWith('/more/team/u2');
    tap('priya@lumennotes.example');
    expect(nav.push).toHaveBeenCalledWith('/more/team/i1');
    tap('Maya Ortiz (you)');
    expect(nav.push).toHaveBeenCalledTimes(2);
  });

  it("shows the others' addresses to the Owner, from the team's list, and none she was not given", async () => {
    give([sam, maya, nobody]);
    sdk.answers.list_member_emails = {
      people: [
        { userId: 'u1', email: 'someone.else@lumennotes.example' },
        { userId: 'u2', email: 'sam@lumennotes.example' },
      ],
    };
    await open();
    expect(screen.getByText('Teammate · sam@lumennotes.example')).toBeTruthy();
    // Hers is her own, from who she is signed in as; nobody has an address that was not given.
    expect(screen.getByText('Owner · maya@lumennotes.example')).toBeTruthy();
    expect(screen.queryByText(/someone\.else@lumennotes\.example/)).toBeNull();
    expect(sdk.asked).toContainEqual(['list_member_emails', {}, true]);
  });

  it('reads no invitations and no addresses for a teammate, who may not invite, and still shows the team', async () => {
    sdk.me.accounts = [{ id: 'a1', displayId: 'W-1', role: 'teammate', isPrimary: true }];
    give([maya, sam]);
    sdk.answers.list_account_invites = {
      items: [waiting('i1', 'secret@x.example')],
      nextCursor: null,
    };
    sdk.answers.list_member_emails = { people: [{ userId: 'u2', email: 'sam@secret.example' }] };
    await open();
    expect(sdk.asked.find((a) => a[0] === 'list_account_invites')?.[2]).toBe(false);
    expect(sdk.asked.find((a) => a[0] === 'list_member_emails')?.[2]).toBe(false);
    expect(screen.queryByText('sam@secret.example')).toBeNull();
    expect(screen.getByText('Sam Okafor')).toBeTruthy();
    expect(screen.queryByText('secret@x.example')).toBeNull();
  });

  describe("as Sam, a Teammate in Maya's workspace (C-126)", () => {
    beforeEach(() => {
      sdk.me.user = { id: 'u2', name: 'Sam Okafor', email: 'sam@okafor.example' };
      // His own workspace is his first; hers is the one open, as `useAccountId` says.
      sdk.me.accounts = [
        { id: 'own', displayId: 'W-2', role: 'owner', isPrimary: true },
        { id: 'a1', displayId: 'W-1', role: 'teammate', isPrimary: false },
      ];
      give([maya, sam]);
    });

    it('has no Invite and opens no one, and says who invites', async () => {
      await open();
      expect(screen.getByText('Sam Okafor (you)')).toBeTruthy();
      expect(screen.queryByText('Invite someone')).toBeNull();
      expect(
        screen.getByText('Maya, the Owner, invites people and changes their roles.'),
      ).toBeTruthy();
      // He sees hers, the open workspace, never his own, and nothing of the Owner's is read.
      expect(sdk.asked).toContainEqual(['list_rights', { params: { accountId: 'a1' } }, true]);
      expect(JSON.stringify(sdk.asked)).not.toContain('"own"');
      tap('Maya Ortiz');
      expect(nav.push).not.toHaveBeenCalled();
    });

    it('is sent back to the team from Invite and from a person', async () => {
      const { default: Invite } = await import('./app/more/team/invite.tsx');
      show(<Invite />);
      expect(nav.redirect).toHaveBeenLastCalledWith('/more/team');
      expect(screen.queryByText('Send invitation')).toBeNull();
      nav.search = { id: 'u1' };
      const { default: Person } = await import('./app/more/team/[id].tsx');
      show(<Person />);
      expect(nav.redirect).toHaveBeenCalledTimes(2);
      expect(sdk.mutate).not.toHaveBeenCalled();
    });

    it('is open to the Owner, in her own workspace as in his', async () => {
      sdk.me.accounts = [{ id: 'a1', displayId: 'W-1', role: 'owner', isPrimary: true }];
      const { default: Invite } = await import('./app/more/team/invite.tsx');
      show(<Invite />);
      expect(nav.redirect).not.toHaveBeenCalled();
    });
  });

  it('says it is loading, and retries when a read failed', async () => {
    sdk.loading = true;
    const first = await open();
    expect(screen.queryByText('Just you, for now')).toBeNull();
    first.unmount();

    sdk.loading = false;
    sdk.failed = ['list_rights'];
    await open();
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('goes to the main screen when there is nowhere to go back to', async () => {
    give([maya]);
    nav.canGoBack.mockReturnValue(false);
    await open();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });

  it('holds a removal for Undo, makes it when the toast goes, and not before', async () => {
    vi.useFakeTimers();
    give([maya, sam]);
    nav.search = { removing: 'u2', name: 'Sam Okafor' };
    await open();
    expect(screen.getByText('Sam Okafor is off your team.')).toBeTruthy();
    // She is alone again while it waits, and nothing was asked of the server.
    expect(screen.getByText('Just you, for now')).toBeTruthy();
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(nav.setParams).toHaveBeenCalledWith({ removing: undefined, name: undefined });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(sdk.mutate).toHaveBeenCalledWith('remove_member', {
      params: { accountId: 'a1', userId: 'u2' },
    });
    expect(sdk.mutate).toHaveBeenCalledOnce();
    expect(screen.queryByText('Sam Okafor is off your team.')).toBeNull();
    expect(screen.queryByText('Sam Okafor')).toBeNull();
  });

  it('takes a removal back with Undo: nothing is removed', async () => {
    vi.useFakeTimers();
    give([maya, sam]);
    nav.search = { removing: 'u2', name: 'Sam Okafor' };
    await open();
    tap('Undo');
    expect(screen.getByText('Sam Okafor')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('makes the removal when she leaves the screen before the toast goes', async () => {
    give([maya, sam]);
    nav.search = { removing: 'u2', name: 'Sam Okafor' };
    const screenNow = await open();
    screenNow.unmount();
    expect(sdk.mutate).toHaveBeenCalledWith('remove_member', {
      params: { accountId: 'a1', userId: 'u2' },
    });
  });

  it('shows the members again when a removal failed, after Try again', async () => {
    vi.useFakeTimers();
    give([maya, sam]);
    sdk.failed = ['remove_member'];
    nav.search = { removing: 'u2', name: 'Sam Okafor' };
    await open();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText('Try again')).toBeTruthy();
    sdk.failed = [];
    tap('Try again');
    expect(sdk.reset).toHaveBeenCalled();
    expect(screen.getByText('Sam Okafor')).toBeTruthy();
  });

  it('is in Spanish, and in the pseudo-locale', async () => {
    give([maya, sam], [waiting('i1', 'priya@lumennotes.example')]);
    const spanish = await open('es');
    expect(screen.getByText('Maya Ortiz (tú)')).toBeTruthy();
    expect(screen.getByText('Integrante')).toBeTruthy();
    expect(screen.getByText(/· aún no se une$/)).toBeTruthy();
    spanish.unmount();
    await open('en-XA');
    expect(screen.queryByText('Sam Okafor')).toBeTruthy();
    expect(screen.queryByText('Waiting to join')).toBeNull();
  });
});

describe('/more/team/invite', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Invite } = await import('./app/more/team/invite.tsx');
    return show(<Invite />, locale);
  };
  const type = (email: string) =>
    fireEvent.change(screen.getByPlaceholderText('sam@yourbusiness.com'), {
      target: { value: email },
    });

  it('invites by email as a teammate, asking for the link, then says it was sent and shows it to copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    sdk.results.invite_member = {
      ...waiting('i9', 'sam@lumennotes.example', 'teammate'),
      emailSent: true,
      link: LINK,
    };
    await open();
    // There is no link before it is sent: BuffCore makes it with the invitation.
    expect(screen.queryByText('Copy the link')).toBeNull();
    tap('Send invite');
    expect(sdk.mutate).not.toHaveBeenCalled();
    type(' sam@lumennotes.example ');
    const before = Date.now();
    tap('Send invite');
    const [name, input] = sdk.mutate.mock.calls[0] ?? [];
    expect(name).toBe('invite_member');
    expect(input.params).toEqual({ accountId: 'a1' });
    expect(input.body).toMatchObject({
      email: 'sam@lumennotes.example',
      role: 'teammate',
      link: true,
    });
    expect(screen.getByText(LINK)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Copy the link'));
    await act(() => Promise.resolve());
    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(screen.getByText('Copied')).toBeTruthy();
    vi.unstubAllGlobals();
    const days = (Date.parse(input.body.expiresAt) - before) / 86_400_000;
    expect(days).toBeGreaterThan(13.9);
    expect(days).toBeLessThan(14.1);
    expect(screen.getByText('We emailed sam@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('Joins as Teammate')).toBeTruthy();
    // One line says it went, to whom and as what (PEOPLE-20): no paragraph of the role under it.
    expect(screen.queryByText(/Sends updates and turns flows on/)).toBeNull();
    tap('Back to your team');
    expect(nav.replace).toHaveBeenCalledWith('/more/team');
  });

  it('invites a watcher when she picks Watcher', async () => {
    sdk.results.invite_member = { ...waiting('i9', 'ali@x.example'), emailSent: true };
    await open();
    type('ali@x.example');
    tap('Watcher');
    tap('Send invite');
    expect(sdk.mutate.mock.calls[0]?.[1].body).toMatchObject({ role: 'watcher' });
    expect(screen.getByText('We emailed ali@x.example')).toBeTruthy();
  });

  it('does not say it emailed when the email could not be sent: the invitation waits on its page', async () => {
    sdk.results.invite_member = {
      ...waiting('i9', 'sam@lumennotes.example', 'teammate'),
      emailSent: false,
    };
    await open();
    type('sam@lumennotes.example');
    tap('Send invite');
    expect(nav.replace).toHaveBeenCalledWith('/more/team/i9');
    expect(screen.queryByText(/We emailed/)).toBeNull();
  });

  it('says it failed, and tries again when she asks', async () => {
    sdk.failed = ['invite_member'];
    await open();
    tap('Try again');
    expect(sdk.reset).toHaveBeenCalled();
  });

  it('closes back, or to the team when there is nowhere back', async () => {
    // Inviting is a task (PEOPLE-20): Close at the start, not a back.
    const first = await open();
    fireEvent.click(screen.getByLabelText('Close'));
    expect(nav.back).toHaveBeenCalled();
    first.unmount();
    nav.canGoBack.mockReturnValue(false);
    await open('es');
    fireEvent.click(screen.getByLabelText('Cerrar'));
    expect(nav.replace).toHaveBeenCalledWith('/more/team');
  });
});

describe('/more/team/[id]', () => {
  const open = async (id: string, locale: 'en' | 'es' = 'en') => {
    nav.search = { id };
    const { default: Person } = await import('./app/more/team/[id].tsx');
    return show(<Person />, locale);
  };
  const flush = () => act(() => Promise.resolve());

  it('shows a teammate and changes their role, keeping the rights they hold', async () => {
    give([maya, sam]);
    await open('u2');
    expect(screen.getAllByText('Sam Okafor').length).toBeGreaterThan(0);
    tap('Watcher');
    expect(sdk.mutate).toHaveBeenCalledWith('set_rights', {
      params: { accountId: 'a1', userId: 'u2' },
      body: { role: 'watcher', rights: [{ gives: 'x.y' }] },
    });
    // The role they already have is not written again.
    sdk.mutate.mockClear();
    tap('Teammate');
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('removes on the list, which holds it for Undo: nothing is asked here', async () => {
    give([maya, sam]);
    await open('u2');
    tap('Remove from team');
    expect(nav.navigate).toHaveBeenCalledWith({
      pathname: '/more/team',
      params: { removing: 'u2', name: 'Sam Okafor' },
    });
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('sends an invitation again as itself, asks for its link, and shows it once to copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    give([maya], [waiting('i1', 'priya@lumennotes.example')]);
    sdk.results.resend_invite = {
      ...waiting('i1', 'priya@lumennotes.example'),
      emailSent: true,
      link: LINK,
    };
    await open('i1');
    expect(screen.getByText('Not joined yet')).toBeTruthy();
    expect(screen.queryByText(LINK)).toBeNull();
    tap('Send it again');
    await flush();
    // The same invitation, with a new token: nothing is cancelled and nobody is invited anew.
    expect(sdk.mutate.mock.calls).toEqual([
      ['resend_invite', { params: { accountId: 'a1', inviteId: 'i1' }, body: { link: true } }],
    ]);
    expect(screen.getByText('Sent again')).toBeTruthy();
    expect(screen.getByText(LINK)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Copy the link'));
    await flush();
    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(screen.getByText('Copied')).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it('shows no link when BuffCore gave none, and not "Copied" when the device cannot copy', async () => {
    vi.stubGlobal('navigator', {});
    give([maya], [waiting('i1', 'priya@lumennotes.example')]);
    sdk.results.resend_invite = { ...waiting('i1', 'priya@lumennotes.example'), emailSent: true };
    await open('i1');
    tap('Send it again');
    await flush();
    expect(screen.getByText('Sent again')).toBeTruthy();
    expect(screen.queryByText('Copy the link')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('says when sending it again failed, and tries again on request', async () => {
    give([maya], [waiting('i1', 'priya@lumennotes.example')]);
    sdk.failed = ['resend_invite'];
    await open('i1');
    tap('Try again');
    expect(sdk.reset).toHaveBeenCalled();
  });

  it('changes the role of an invitation in place, without cancelling it', async () => {
    give([maya], [waiting('i1', 'priya@lumennotes.example')]);
    await open('i1');
    tap('Teammate');
    await flush();
    expect(sdk.mutate.mock.calls).toEqual([
      [
        'change_invite',
        { params: { accountId: 'a1', inviteId: 'i1' }, body: { role: 'teammate' } },
      ],
    ]);
    // The role it already gives is not written again.
    sdk.mutate.mockClear();
    tap('Watcher');
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('shows a member their address when she is the Owner', async () => {
    give([maya, sam]);
    sdk.answers.list_member_emails = {
      people: [
        { userId: 'u1', email: 'maya@lumennotes.example' },
        { userId: 'u2', email: 'sam@lumennotes.example' },
      ],
    };
    await open('u2');
    expect(screen.getByText('sam@lumennotes.example')).toBeTruthy();
  });

  it('cancels an invitation and goes back to the team', async () => {
    give([maya], [waiting('i1', 'priya@lumennotes.example')]);
    await open('i1');
    tap('Cancel invite');
    await flush();
    expect(sdk.mutate).toHaveBeenCalledWith('revoke_invite', {
      params: { accountId: 'a1', inviteId: 'i1' },
    });
    expect(nav.replace).toHaveBeenCalledWith('/more/team');
  });

  it('says so when cancelling failed, and tries again on request', async () => {
    give([maya], [waiting('i1', 'priya@lumennotes.example')]);
    sdk.failed = ['revoke_invite'];
    await open('i1');
    tap('Cancel invite');
    await flush();
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('goes to the team when the person is no longer there', async () => {
    give([maya]);
    await open('u2');
    expect(nav.replace).toHaveBeenCalledWith('/more/team');
  });

  it('waits while it reads, and says when a read failed', async () => {
    sdk.loading = true;
    const first = await open('u2');
    expect(nav.replace).not.toHaveBeenCalled();
    first.unmount();
    sdk.loading = false;
    sdk.failed = ['list_rights'];
    await open('u2');
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.getByText('Try again')).toBeTruthy();
  });

  it('goes back, or to the team, and is in Spanish', async () => {
    give([maya, sam]);
    const first = await open('u2', 'es');
    expect(screen.getByText('Quitar del equipo')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Atrás'));
    expect(nav.back).toHaveBeenCalled();
    first.unmount();
    nav.canGoBack.mockReturnValue(false);
    await open('u2');
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more/team');
  });
});

describe('/more/team/[id], their own address (C-113)', () => {
  const open = async (id: string) => {
    nav.search = { id };
    const { default: Person } = await import('./app/more/team/[id].tsx');
    return show(<Person />);
  };
  const domain = (status: string) => ({ id: 'd1', name: 'lumennotes.example', status });
  const theirs = {
    id: 'sam',
    address: 'sam@lumennotes.example',
    personal: true,
    ownerId: 'u2',
  };

  it('offers a teammate the address on the team’s domain, and gives it when she turns it on', async () => {
    give([maya, sam]);
    sdk.answers.list_lines = { items: [], nextCursor: null };
    sdk.answers.list_domains = { items: [domain('ready')], nextCursor: null };
    await open('u2');
    expect(screen.getByText('sam@lumennotes.example')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Give Sam this address'));
    expect(sdk.mutate).toHaveBeenCalledWith('give_address', {
      params: { userId: 'u2' },
      body: {},
    });
  });

  it('offers none while the domain is not ready, and shows an address they already have as on', async () => {
    give([maya, sam]);
    sdk.answers.list_lines = { items: [], nextCursor: null };
    sdk.answers.list_domains = { items: [domain('pending')], nextCursor: null };
    const first = await open('u2');
    expect(screen.queryByText('Their own address')).toBeNull();
    first.unmount();
    sdk.answers.list_lines = { items: [theirs], nextCursor: null };
    await open('u2');
    sdk.mutate.mockClear();
    // On, it stays on: taking an address back is not built yet.
    fireEvent.click(screen.getByLabelText('Give Sam this address'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('offers no address to a Watcher, to herself, or while there is no domain', async () => {
    give([maya, { ...sam, role: 'watcher' }]);
    sdk.answers.list_lines = { items: [], nextCursor: null };
    sdk.answers.list_domains = { items: [domain('ready')], nextCursor: null };
    const first = await open('u2');
    expect(screen.queryByText('Their own address')).toBeNull();
    first.unmount();
    const second = await open('u1');
    expect(screen.queryByText('Their own address')).toBeNull();
    second.unmount();
    give([maya, sam]);
    sdk.answers.list_domains = { items: [], nextCursor: null };
    await open('u2');
    expect(screen.queryByText('Their own address')).toBeNull();
  });

  it('says so when giving the address failed, and tries again', async () => {
    give([maya, sam]);
    sdk.answers.list_lines = { items: [], nextCursor: null };
    sdk.answers.list_domains = { items: [domain('ready')], nextCursor: null };
    sdk.failed = ['give_address'];
    await open('u2');
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledOnce();
  });
});

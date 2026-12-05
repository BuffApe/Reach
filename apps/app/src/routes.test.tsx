// The signed-in app's routes (C-001): the five sections around them, Home for a new workspace, and
// what each top screen opens. The shell's sign-in is BuffCore's and is not tested here.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  navigate: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
  /** What Write to us opened: a mail to Reach's support (C-130). */
  opened: [] as string[],
}));

// What the API answers, by route name: nothing yet is a new workspace (C-002 changed Home to read it).
const api = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
}));

vi.mock('./screens/open-page.ts', () => ({ openPage: (url: string) => nav.opened.push(url) }));
vi.mock('./screens/use-home-brief.ts', () => ({ useHomeBrief: () => ({}) }));
vi.mock('expo-router', () => ({
  Stack: () => <span>the stack</span>,
  usePathname: () => nav.pathname,
  useGlobalSearchParams: () => ({}),
  router: nav,
}));
vi.mock('@buffcore/app-shell', () => ({
  // Her own workspace, which she owns: the done line is hers to read (PEOPLE-13).
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Ortiz' },
    accounts: [{ id: 'a1', role: 'owner' }],
  }),
  useShell: () => ({ api: {} }),
  // One workspace, so no choice has been made: the default one is open.
  useAccountId: () => 'a1',
  useAccountSwitch: () => ({ accountId: undefined, setAccountId: () => true }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: api.answers[route.name],
    isPending: false,
  }),
}));
vi.mock('./shell.ts', () => ({
  PrototypeFonts: ({ children }: { children: ReactNode }) => children,
  // `open` is the shell's way of showing a page with no sign-in.
  AppShell: ({ children, open }: { children: ReactNode; open?: boolean }) => (
    <div data-open={String(Boolean(open))}>{children}</div>
  ),
}));
// The test page has no font loading (document.fonts); fonts.test.ts covers the loader itself.
const fonts = vi.hoisted(() => ({ ready: true }));
vi.mock('./fonts.ts', () => ({ useThemeFonts: () => fonts.ready }));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
  api.answers = {};
  fonts.ready = true;
  nav.pathname = '/';
  nav.canGoBack.mockReturnValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('the layout', () => {
  it('shows nothing until the theme fonts are ready', async () => {
    fonts.ready = false;
    const { default: Layout } = await import('./app/_layout.tsx');
    show(<Layout />);
    expect(screen.queryByText('the stack')).toBeNull();
  });

  it('puts the five sections around the app, and opens the one tapped', async () => {
    const { default: Layout } = await import('./app/_layout.tsx');
    show(<Layout />);
    expect(screen.getByText('the stack')).toBeTruthy();
    fireEvent.click(screen.getByText('Inbox'));
    expect(nav.navigate).toHaveBeenCalledWith('/inbox');
    fireEvent.click(screen.getByText('More'));
    expect(nav.navigate).toHaveBeenCalledWith('/more');
  });

  it('leaves a prototype scene alone, with no sections', async () => {
    vi.stubGlobal('__DEV__', true);
    nav.pathname = '/_scene';
    const { default: Layout } = await import('./app/_layout.tsx');
    show(<Layout />);
    expect(screen.getByText('the stack')).toBeTruthy();
    expect(screen.queryByText('Inbox')).toBeNull();
  });

  it('leaves getting started full screen, with no sections', async () => {
    nav.pathname = '/setup/website';
    const { default: Layout } = await import('./app/_layout.tsx');
    show(<Layout />);
    expect(screen.getByText('the stack')).toBeTruthy();
    expect(screen.queryByText('Inbox')).toBeNull();
  });

  it.each(['/u/abc', '/confirmed/abc'])(
    'opens %s with no sign-in and none of the app around it (C-064)',
    async (path) => {
      nav.pathname = path;
      const { default: Layout } = await import('./app/_layout.tsx');
      const { container } = show(<Layout />);
      expect(screen.getByText('the stack')).toBeTruthy();
      expect(screen.queryByText('Inbox')).toBeNull();
      expect(container.querySelector('[data-open="true"]')).not.toBeNull();
    },
  );

  it('fills a phone with a new update’s task, with no tab bar; its results keep the tabs', async () => {
    nav.pathname = '/flows/send/u1';
    const { default: Layout } = await import('./app/_layout.tsx');
    show(<Layout />);
    expect(screen.getByText('the stack')).toBeTruthy();
    expect(screen.queryByText('Inbox')).toBeNull();
    cleanup();
    nav.pathname = '/flows/send/u1/results';
    show(<Layout />);
    expect(screen.getByText('Inbox')).toBeTruthy();
  });

  it('keeps every other screen behind the shell’s sign-in', async () => {
    nav.pathname = '/people';
    const { default: Layout } = await import('./app/_layout.tsx');
    const { container } = show(<Layout />);
    expect(container.querySelector('[data-open="true"]')).toBeNull();
  });
});

/** What `reach.setup_next` answers for a workspace at each point (C-005). */
const setup = {
  empty: { siteRead: false, emailSent: false, peopleCount: 0, domain: 'none', next: 'website' },
  read: { siteRead: true, emailSent: false, peopleCount: 0, domain: 'none', next: 'first-email' },
  sent: { siteRead: true, emailSent: true, peopleCount: 0, domain: 'none', next: 'people' },
  nothingYet: { siteRead: true, emailSent: true, peopleCount: 0, domain: 'none', next: null },
  peopleIn: { siteRead: true, emailSent: true, peopleCount: 300, domain: 'ready', next: null },
  addressNext: {
    siteRead: true,
    emailSent: true,
    peopleCount: 300,
    domain: 'none',
    next: 'domain',
  },
};

/** What `reach.get_balance` answers (C-012): a new workspace's starter credit, and what it becomes. */
const balance = (balanceCents: number, level = 'ok') => ({
  get_balance: { balanceCents, level, freeLeft: null, entries: [] },
});

describe('Home', () => {
  it('greets the member by first name and offers the first step, with the starter credit', async () => {
    api.answers = { setup_next: setup.empty, ...balance(200) };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    // Greeted by the part of her day, on her phone's clock (HOME-05).
    expect(screen.getByText(/^Good (morning|afternoon|evening), Maya$/)).toBeTruthy();
    expect(screen.getByText('$2.00')).toBeTruthy();
    expect(screen.getByText('Paste your website')).toBeTruthy();
  });

  it('shows no step before the answer arrives, so a first step never flashes by', async () => {
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    expect(screen.getByText(/^Good (morning|afternoon|evening), Maya$/)).toBeTruthy();
    expect(screen.queryByText('Paste your website')).toBeNull();
  });

  it('shows a running welcome series and its reply on Home', async () => {
    const { default: Home } = await import('./app/index.tsx');
    api.answers = {
      setup_next: setup.peopleIn,
      list_playbooks: {
        on: 1,
        items: [
          {
            key: 'welcome',
            name: 'Welcome series',
            state: 'on',
            sent: 15,
            welcomeSummary: {
              replied: 1,
              skipped: 2,
              stopped: 2,
              latest: { name: 'Bea Tanaka', thread: null },
            },
          },
        ],
      },
    };
    show(<Home />);
    expect(screen.getByText('15 sent · 1 replied · 2 skipped · 2 stopped')).toBeTruthy();
    expect(screen.getByText('Bea replied')).toBeTruthy();
  });

  it('has a card for a playbook she turned on, with its numbers, and none for the starters (C-033)', async () => {
    const item = (key: string, state: string, sent: number) => ({
      key,
      name: key === 'checkin' ? 'First-week check-in' : 'Inbox triage',
      line: '',
      icon: 'sprout',
      audience: 'founders',
      state,
      sent,
    });
    const { default: Home } = await import('./app/index.tsx');
    api.answers = {
      setup_next: setup.peopleIn,
      list_playbooks: { on: 1, items: [item('triage', 'starter', 0)] },
    };
    const { unmount } = show(<Home />);
    expect(screen.queryByText('See it')).toBeNull();
    unmount();
    // Just turned on: nothing has gone yet.
    api.answers = {
      setup_next: setup.peopleIn,
      list_playbooks: { on: 2, items: [item('checkin', 'on', 0)] },
    };
    const fresh = show(<Home />);
    expect(screen.getByText('First-week check-in')).toBeTruthy();
    expect(screen.getByText('Nothing sent yet')).toBeTruthy();
    expect(screen.getByText('Turned on today.')).toBeTruthy();
    fresh.unmount();
    // A week on: what it sent and what that cost; the card opens it.
    api.answers = {
      setup_next: setup.peopleIn,
      list_playbooks: { on: 2, items: [item('checkin', 'on', 4)] },
    };
    show(<Home />);
    expect(screen.getByText('4 sent')).toBeTruthy();
    expect(screen.getByText('So far: $0.0005.')).toBeTruthy();
    fireEvent.click(screen.getByText('See it'));
    expect(nav.push).toHaveBeenCalledWith('/flows/playbooks/checkin');
  });

  it('opens reading the website from the first step', async () => {
    api.answers = { setup_next: setup.empty };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    fireEvent.click(screen.getByText('Paste your website'));
    expect(nav.push).toHaveBeenCalledWith('/setup/website');
  });

  it('shows what is left of the credit after the read, and moves on to the first email', async () => {
    api.answers = { ...balance(198), setup_next: setup.read };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    expect(screen.getByText('$1.98')).toBeTruthy();
    expect(screen.queryByText('Paste your website')).toBeNull();
    expect(screen.getByText(/website read/)).toBeTruthy();
    expect(screen.getByText('Next: send yourself an email')).toBeTruthy();
    fireEvent.click(screen.getByText('Send yourself an email'));
    expect(nav.push).toHaveBeenCalledWith('/setup/first-email');
  });

  it('says what is done, the one next step and that Reach sends only to her own address', async () => {
    api.answers = { setup_next: setup.sent };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    expect(screen.getByText(/website read.*first email sent/)).toBeTruthy();
    expect(screen.getByText(/Reach sends only to you\./)).toBeTruthy();
    expect(screen.getByText('Next: bring in your people')).toBeTruthy();
    fireEvent.click(screen.getByText('Bring in your people'));
    expect(nav.push).toHaveBeenCalledWith('/people');
  });

  it('offers no step that does not work yet, and still says what is done', async () => {
    api.answers = { setup_next: setup.nothingYet };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    expect(screen.getByText(/first email sent/)).toBeTruthy();
    expect(screen.queryByText(/^Next:/)).toBeNull();
    expect(screen.getByText(/Reach sends only to you\./)).toBeTruthy();
  });

  it('counts the people in, opens them, and drops the note once her domain is ready', async () => {
    api.answers = { setup_next: setup.peopleIn };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    // Her people have their own card; the done line says the rest.
    expect(screen.getByText('300 people in')).toBeTruthy();
    expect(screen.getByText(/your own address connected/)).toBeTruthy();
    expect(screen.queryByText(/Reach sends only to you\./)).toBeNull();
    fireEvent.click(screen.getByText('Write the update'));
    expect(nav.push).toHaveBeenCalledWith('/flows/send');
    fireEvent.click(screen.getByText('See your people'));
    expect(nav.push).toHaveBeenCalledWith('/people');
  });

  it('says sending is paused in one line, from the tile flows offers, and opens the results that say why (C-016)', async () => {
    api.answers = {
      setup_next: { ...setup.peopleIn, tile: { kind: 'paused', updateId: 'u9' } },
      ...balance(200),
    };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    fireEvent.click(screen.getByText('See why'));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u9/results');
  });

  it("says Reach's team paused it in one line, and Write to us opens a mail to the address Reach gave (C-130)", async () => {
    nav.opened.length = 0;
    nav.push.mockClear();
    api.answers = {
      setup_next: {
        ...setup.peopleIn,
        tile: { kind: 'paused-by-reach', support: 'support@buffape.com' },
      },
      ...balance(200),
    };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    // One line that fits beside Write to us at 390 (CONSOLE-04).
    expect(screen.getByText('We paused your sending')).toBeTruthy();
    // No "See why": nothing here says why, and there is no results page to open for it.
    expect(screen.queryByText('See why')).toBeNull();
    fireEvent.click(screen.getByText('Write to us'));
    expect(nav.opened).toEqual(['mailto:support@buffape.com']);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("says an update didn't go out after a day of retrying, and opens its card (C-016)", async () => {
    api.answers = {
      setup_next: { ...setup.peopleIn, tile: { kind: 'gaveUp', updateId: 'u7' } },
      ...balance(200),
    };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />, 'es');
    expect(screen.getByText('Una novedad no salió')).toBeTruthy();
    fireEvent.click(screen.getByText('Ver qué pasó'));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u7/card');
  });

  it('offers her own address once her people are in, and opens it', async () => {
    api.answers = { setup_next: setup.addressNext };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    expect(screen.getByText('So your emails come from you.')).toBeTruthy();
    expect(screen.getByText('Next: connect your own address')).toBeTruthy();
    fireEvent.click(screen.getByText('Connect your address'));
    expect(nav.push).toHaveBeenCalledWith('/setup/domain');
  });

  it('on a server that sends from its own address, leads her to that page, then moves on to the update (C-144)', async () => {
    api.answers = {
      setup_next: { ...setup.addressNext, domain: 'server', next: 'domain-server' },
    };
    const { default: Home } = await import('./app/index.tsx');
    const first = show(<Home />);
    expect(screen.getByText('Next: see where your mail goes from')).toBeTruthy();
    expect(screen.queryByText(/sends only to you/)).toBeNull();
    fireEvent.click(screen.getByText('See where it goes from'));
    expect(nav.push).toHaveBeenLastCalledWith('/setup/domain');
    first.unmount();
    // She has seen it (named her domain there): nothing is left for her address, so the update is next.
    api.answers = { setup_next: { ...setup.addressNext, domain: 'server', next: null } };
    show(<Home />);
    expect(screen.queryByText('Next: see where your mail goes from')).toBeNull();
    expect(screen.queryByText(/your own address connected/)).toBeNull();
    fireEvent.click(screen.getByText('Write the update'));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send');
  });

  it('opens the balance from the chip', async () => {
    api.answers = balance(200);
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    fireEvent.click(screen.getByText('$2.00'));
    expect(nav.push).toHaveBeenCalledWith('/balance');
  });

  it('shows no amount until the balance has answered, never a guess', async () => {
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />);
    expect(screen.queryByText('$2.00')).toBeNull();
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('says when the balance is running low, and at zero leads with Add money (HOME-04)', async () => {
    api.answers = balance(40, 'low');
    const { default: Home } = await import('./app/index.tsx');
    const low = show(<Home />);
    expect(screen.getByText('$0.40')).toBeTruthy();
    expect(screen.getByText('Running low')).toBeTruthy();
    low.unmount();
    api.answers = balance(0, 'zero');
    show(<Home />);
    expect(screen.getByText('Your balance is $0.00, so sending is paused')).toBeTruthy();
    fireEvent.click(screen.getByText('Add money'));
    expect(nav.push).toHaveBeenCalledWith('/balance/add');
  });

  it('greets and names the next step in Spanish', async () => {
    api.answers = { setup_next: setup.sent };
    const { default: Home } = await import('./app/index.tsx');
    show(<Home />, 'es');
    expect(screen.getByText(/^(Buenos días|Buenas tardes|Buenas noches), Maya$/)).toBeTruthy();
    expect(screen.getByText('Siguiente: trae a tu gente')).toBeTruthy();
  });
});

describe('More and Balance', () => {
  it('opens Balance, Lines, What Reach knows, Your address and Settings, and shows only what exists', async () => {
    const { default: More } = await import('./app/more.tsx');
    show(<More />);
    expect(screen.queryByText('Your business')).toBeNull();
    fireEvent.click(screen.getByText('Balance'));
    expect(nav.push).toHaveBeenCalledWith('/balance');
    fireEvent.click(screen.getByText('Lines'));
    expect(nav.push).toHaveBeenCalledWith('/more/lines');
    fireEvent.click(screen.getByText('What Reach knows'));
    expect(nav.push).toHaveBeenCalledWith('/more/brain');
    fireEvent.click(screen.getByText('Team'));
    expect(nav.push).toHaveBeenCalledWith('/more/team');
    fireEvent.click(screen.getByText('Settings'));
    expect(nav.push).toHaveBeenCalledWith('/settings');
    // Neither her address nor her postal address is there yet.
    expect(screen.getAllByText('Not yet')).toHaveLength(2);
    fireEvent.click(screen.getByText('Your address'));
    expect(nav.push).toHaveBeenCalledWith('/setup/domain');
    fireEvent.click(screen.getByText('Postal address'));
    expect(nav.push).toHaveBeenCalledWith('/more/settings/postal-address');
  });

  it('says her postal address is saved once it is', async () => {
    api.answers = { get_postal_address: { address: '12 Test Street' } };
    const { default: More } = await import('./app/more.tsx');
    show(<More />);
    expect(screen.getByText('Saved')).toBeTruthy();
  });

  it('says her address is connected once her domain is ready', async () => {
    api.answers = { setup_next: setup.peopleIn };
    const { default: More } = await import('./app/more.tsx');
    show(<More />);
    expect(screen.getByText('Connected')).toBeTruthy();
  });

  it('says her mail goes from the server’s address, with her name on it, on a server that sends from its own (C-144)', async () => {
    api.answers = { setup_next: { ...setup.peopleIn, domain: 'server' } };
    const { default: More } = await import('./app/more.tsx');
    show(<More />);
    expect(screen.getByText('The server’s')).toBeTruthy();
    expect(screen.getByText('With your name on it')).toBeTruthy();
    // Only the postal address is left not yet.
    expect(screen.getAllByText('Not yet')).toHaveLength(1);
  });

  it('goes back from Balance, or to More when there is nothing to go back to', async () => {
    const { default: Balance } = await import('./app/balance.tsx');
    show(<Balance />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });
});

describe('Home’s starter playbooks (C-082)', () => {
  const starterAnswers = (sorted: number, off = false) => ({
    list_playbooks: {
      on: 2,
      items: [
        { key: 'triage', state: 'starter' },
        { key: 'check', state: 'starter' },
      ],
    },
    list_ai_record: {
      week: { sorted },
      off: off ? { by: 'u1', at: '2026-11-19T13:20:00.000Z' } : undefined,
    },
  });

  it('keeps the line out until the first email and if flows is absent', async () => {
    const { default: Home } = await import('./app/index.tsx');
    api.answers = { setup_next: setup.read, ...starterAnswers(0) };
    show(<Home />);
    expect(screen.queryByText('See how')).toBeNull();
    cleanup();
    api.answers = { setup_next: setup.sent };
    show(<Home />);
    expect(screen.queryByText('See how')).toBeNull();
  });

  it('shows the line once the first email is out, with the count when there is one', async () => {
    const { default: Home } = await import('./app/index.tsx');
    api.answers = { setup_next: setup.sent, ...starterAnswers(0) };
    show(<Home />);
    expect(screen.getByText('Your inbox is being sorted, and every send is checked.')).toBeTruthy();
    fireEvent.click(screen.getByText('See how'));
    expect(nav.push).toHaveBeenCalledWith('/flows/playbooks');
    cleanup();
    api.answers = { setup_next: setup.sent, ...starterAnswers(18) };
    show(<Home />);
    expect(screen.getByText(/18 messages this week. Every send is checked/)).toBeTruthy();
  });

  it('takes the owner to The AI when it was switched off', async () => {
    const { default: Home } = await import('./app/index.tsx');
    api.answers = { setup_next: setup.sent, ...starterAnswers(18, true) };
    show(<Home />);
    expect(screen.getByText(/The AI is off, so your inbox isn’t being sorted/)).toBeTruthy();
    fireEvent.click(screen.getByText('Turn it on'));
    expect(nav.push).toHaveBeenCalledWith('/more/ai');
  });
});

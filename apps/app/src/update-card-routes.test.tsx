// The update's card (C-014): the approved view, wired to what `flows` answers. The shell, the API client and the
// router are doubles; what the card asks, what each check says and where its fix leads is tested.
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
  /** What Write to us opened: a mail to Reach's support (C-130). */
  opened: [] as string[],
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  asked: {} as Record<string, unknown>,
  /** What she did: each action's name and what it was sent, in order. */
  mutated: [] as { route: string; input: unknown }[],
  /** Actions that are in flight, and actions that failed. */
  pending: [] as string[],
  errored: [] as string[],
  reset: vi.fn(),
  /** The role he holds in the workspace open. */
  role: 'owner',
}));

vi.mock('./screens/open-page.ts', () => ({ openPage: (url: string) => nav.opened.push(url) }));
vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => ({
    user: { name: 'Maya Torres' },
    accounts: [{ id: 'a1', role: sdk.role, isPrimary: true }],
  }),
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
    mutate: (input: unknown, options?: { onSuccess?: () => void }) => {
      sdk.mutated.push({ route: route.name, input });
      options?.onSuccess?.();
    },
    isPending: sdk.pending.includes(route.name),
    isError: sdk.errored.includes(route.name),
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
const button = (words: string) => screen.getByText(words).closest('button') as HTMLButtonElement;

const pass = (check: string) => ({ check, status: 'pass', text: null, found: [] });
const checks = (over: Record<string, object> = {}) =>
  ['consent', 'quiet-hours', 'fatigue', 'spam', 'content', 'postal'].map((check) => ({
    ...pass(check),
    ...over[check],
  }));
/** What `flows` says of the card: 287 of 300 agreed, every check passing, a cent of cost against a dollar. */
const card = (over: object = {}, cost: object = {}) => ({
  total: 300,
  agreed: 287,
  fatigued: 0,
  limit: 5,
  reach: 287,
  tooMany: false,
  share: 0.25,
  checks: checks(),
  cost: {
    metered: true,
    emails: 287,
    atMostCents: 4,
    balanceCents: 100,
    held: false,
    shortCents: 0,
    text: 'Within your balance.',
    ...cost,
  },
  address: '12 Rue de Rivoli, Paris',
  paused: null,
  ready: true,
  ...over,
});
const update = {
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
};
const view = {
  update,
  audience: {
    filter: { tag: 'beta user' },
    topic: 'updates',
    total: 300,
    agreed: 287,
    names: ['Priya Nair', 'Marcus Bell', 'Dana Whitfield'],
    zones: { file: 212, area: 61, business: 14 },
  },
  span: { first: '2026-11-19T10:00:00.000Z', last: '2026-11-19T18:00:00.000Z' },
};
const balance = (cents: number) => ({
  balanceCents: cents,
  level: 'ok',
  freeLeft: null,
  entries: [],
});
const answers = (over: Record<string, unknown> = {}) => ({
  get_update: view,
  get_update_card: card(),
  get_balance: balance(100),
  list_lines: {
    items: [{ id: 'l1', kind: 'email', address: 'hello@lumennotes.example', ownerId: 'm1' }],
    nextCursor: null,
  },
  get_topics: {
    total: 300,
    topics: [{ key: 'updates', name: null, about: null, starter: true, agreed: 287 }],
  },
  get_look: { layouts: [], signatures: [] },
  ...over,
});

beforeEach(() => {
  sdk.answers = answers();
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  sdk.mutated = [];
  sdk.pending = [];
  sdk.errored = [];
  sdk.role = 'owner';
  nav.search = { id: 'u1' };
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const page = async () => (await import('./app/flows/send/[id]/card.tsx')).default;

describe('The update card', () => {
  it('waits for her yes: the email, who it reaches, when, the checks and the cost', async () => {
    const Card = await page();
    show(<Card />);
    expect(sdk.asked.get_update_card).toEqual({ params: { id: 'u1' } });
    expect(sdk.asked.get_update).toEqual({ params: { id: 'u1' } });
    expect(screen.getByText('The CSV export is live')).toBeTruthy();
    // One line each (SEND-10): the count, the topic under it, who is held back.
    expect(screen.getByText('287 people')).toBeTruthy();
    expect(screen.getByText('Product updates')).toBeTruthy();
    expect(screen.getByText('13 held back: they haven’t agreed')).toBeTruthy();
    expect(screen.getByText('Tomorrow, 10:00 AM their time')).toBeTruthy();
    expect(screen.getByText('All 6 checks pass')).toBeTruthy();
    expect(screen.getByText('$0.04')).toBeTruthy();
    // Nothing blocks it, and nothing is taken until it goes (C-015): the button is there and says it can be undone.
    expect(button('Send tomorrow').disabled).toBe(false);
    expect(screen.getByText('You can undo until it goes.')).toBeTruthy();
  });

  it('says what each blocked check found and fixes it: the postal address, the spam signals, the link', async () => {
    sdk.answers = answers({
      get_update_card: card({
        checks: checks({
          postal: { status: 'blocked' },
          spam: { status: 'blocked', found: ['subject', 'links'] },
          content: { status: 'blocked' },
        }),
        address: null,
        ready: false,
      }),
    });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Fix this to send')).toBeTruthy();
    expect(
      screen.getByText('The law asks for it in every marketing email, and yours is missing.'),
    ).toBeTruthy();
    // What was found, then why it matters, said once (SEND-11).
    expect(
      screen.getByText(
        'The subject shouts (capitals or “!!”). The words include a link through a shortener, like bit.ly. Many inboxes treat that as spam.',
      ),
    ).toBeTruthy();
    expect(screen.getByText(/couldn't make the unsubscribe link/)).toBeTruthy();
    expect(button('Send tomorrow').disabled).toBe(true);
    expect(screen.getByText('Send waits until the checks pass.')).toBeTruthy();

    tap('Add your address');
    expect(nav.push).toHaveBeenLastCalledWith('/more/settings/postal-address');
    tap('Edit the update');
    expect(nav.back).toHaveBeenCalled();
    tap('Check again');
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it("says Reach's team paused it, with which flows wait, and Write to us opens a mail, not the results (C-130)", async () => {
    nav.opened.length = 0;
    nav.push.mockClear();
    sdk.answers = answers({
      get_update_card: card({
        paused: {
          by: 'reach',
          since: '2026-11-22T14:00:00.000Z',
          flows: ['Welcome new people'],
          support: 'support@buffape.com',
        },
        ready: false,
      }),
    });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Reach’s team paused your sending')).toBeTruthy();
    expect(
      screen.getByText('Texts, replies to one person, receipts and sign-in codes still go.'),
    ).toBeTruthy();
    // Nothing new goes, and there is no "See why": nobody here is told why.
    expect(button('Send tomorrow').disabled).toBe(true);
    expect(screen.queryByText('See why')).toBeNull();
    tap('Write to us');
    expect(nav.opened).toEqual(['mailto:support@buffape.com']);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('says sending is paused, which flows wait, and opens the results that say why (C-016)', async () => {
    sdk.answers = answers({
      get_update_card: card({
        paused: {
          since: '2026-11-22T14:00:00.000Z',
          updateId: 'u9',
          sent: 287,
          bounced: 43,
          complained: 5,
          rule: { bouncedN: 5, bouncedPer: 100, complaintsN: 1, complaintsPer: 1000 },
          stopped: 48,
          flows: ['Welcome new people', 'Trial follow-up'],
        },
        ready: false,
      }),
    });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    expect(
      screen.getByText(
        /Updates, and your flows “Welcome new people” and “Trial follow-up”, wait; receipts and sign-in codes still go\./,
      ),
    ).toBeTruthy();
    // Nothing new goes: the button is off until she resumes.
    expect(button('Send tomorrow').disabled).toBe(true);
    tap('See why');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u9/results');
  });

  it('warns about the people at their weekly limit, and still lets it go', async () => {
    sdk.answers = answers({
      get_update_card: card({
        fatigued: 3,
        reach: 284,
        checks: checks({ fatigue: { status: 'warning' } }),
      }),
    });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Check this first')).toBeTruthy();
    expect(
      screen.getByText(
        /3 people already got 5 or more emails from you this week, so they are skipped this time\./,
      ),
    ).toBeTruthy();
    // Said once: in its open check, not again in the To row (SEND-10).
    expect(screen.queryByText('3 held back: at your limit of 5 a week')).toBeNull();
    expect(screen.getByText('284 people')).toBeTruthy();
    expect(button('Send tomorrow').disabled).toBe(false);
  });

  it('is not sent at all when too many never agreed, says so, and sends her to ask them', async () => {
    sdk.answers = answers({
      get_update_card: card(
        {
          agreed: 200,
          reach: 0,
          tooMany: true,
          checks: checks({ consent: { status: 'blocked' } }),
          ready: false,
        },
        { emails: 0, atMostCents: 0 },
      ),
    });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Nobody, until more agree')).toBeTruthy();
    expect(screen.getByText('Too many haven’t agreed yet')).toBeTruthy();
    expect(screen.getByText('Reach sends only when 3 in 4 have agreed.')).toBeTruthy();
    // Nobody gets it, so there is no topic line under "Nobody".
    expect(screen.queryByText('Product updates')).toBeNull();
    expect(
      screen.getByText('Only 200 of 300 people agreed to hear about product updates.'),
    ).toBeTruthy();
    expect(screen.queryByText('Send tomorrow')).toBeNull();
    tap('Ask them first');
    expect(nav.push).toHaveBeenLastCalledWith('/people/consent');
    tap('See who did not agree');
    expect(nav.push).toHaveBeenLastCalledWith('/people/consent');
  });

  it('says when the balance is short, by how much, and offers to top up from the live balance', async () => {
    // The card was asked when the balance was $1.00; `reach` now says $0.00, and the card follows it.
    sdk.answers = answers({
      get_update_card: card({ ready: false }, { atMostCents: 1 }),
      get_balance: balance(0),
    });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Fix this to send')).toBeTruthy();
    expect(
      screen.getByText(
        /Your balance is \$0\.00 and this costs \$0\.01, so you need \$0\.01 more\./,
      ),
    ).toBeTruthy();
    expect(button('Send tomorrow').disabled).toBe(true);
    tap('Add money');
    expect(nav.push).toHaveBeenLastCalledWith('/balance/add');
  });

  it('says who adds money to a Teammate, and offers him no Add money (C-125, C-126)', async () => {
    sdk.role = 'teammate';
    sdk.answers = {
      ...answers({
        get_update_card: card({ ready: false }, { atMostCents: 1 }),
        get_balance: balance(0),
      }),
      list_rights: {
        people: [
          { userId: 'u1', name: 'Maya Torres', role: 'owner', rights: [] },
          { userId: 'u2', name: 'Sam Okafor', role: 'teammate', rights: [] },
        ],
      },
    };
    const Card = await page();
    show(<Card />);
    // Only the Owner can fill it, so it waits on her, never a red "Fix this to send" (SEND-12).
    expect(screen.getByText('Waits for Maya to add money')).toBeTruthy();
    expect(screen.queryByText('Fix this to send')).toBeNull();
    expect(screen.queryByText('Add money')).toBeNull();
    // Said in the balance check, beside how much is short.
    expect(screen.getByText(/Maya, the Owner, adds money to this workspace\./)).toBeTruthy();
  });

  it('shows the cost as not metered without a balance, and nothing is short', async () => {
    sdk.answers = answers({
      get_update_card: card({}, { metered: false, balanceCents: null, atMostCents: 4 }),
      get_balance: undefined,
    });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Not metered')).toBeTruthy();
    expect(
      screen.getByText('There is no balance here to count this against, so nothing is taken.'),
    ).toBeTruthy();
    expect(button('Send tomorrow').disabled).toBe(false);
    expect(screen.queryByText('Add money')).toBeNull();
  });

  it('opens the people behind the count, and goes back to the draft', async () => {
    const Card = await page();
    show(<Card />);
    tap('287 people');
    expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/people');
    tap('13 held back: they haven’t agreed');
    expect(nav.push).toHaveBeenLastCalledWith('/people/consent');
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalled();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenLastCalledWith('/flows/send/u1');
  });

  it('shows "right now" when she picked it, and nothing when she has not asked to send', async () => {
    sdk.answers = answers({ get_update: { ...view, update: { ...update, when: 'now' } } });
    const Card = await page();
    show(<Card />);
    expect(screen.getByText('Right now')).toBeTruthy();
    tap('Send now');
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('shows a failed load with a retry, and a load in progress', async () => {
    const Card = await page();
    sdk.failed = ['get_update_card'];
    show(<Card />);
    tap('Try again');
    expect(sdk.refetch).toHaveBeenCalled();
    cleanup();
    sdk.failed = [];
    sdk.answers = {};
    sdk.loading = true;
    show(<Card />);
    expect(screen.queryByText('Send tomorrow')).toBeNull();
  });

  /** What `flows` says of an update that is past a draft, with the card's own answers. */
  const standing = (status: string, over: object = {}) =>
    answers({ get_update: { ...view, update: { ...update, status, ...over } } });
  const did = (route: string) => sdk.mutated.filter((one) => one.route === route);

  describe('Send, Undo and Edit (C-015)', () => {
    it('sends it tomorrow with one tap: the whole update for this one id', async () => {
      const Card = await page();
      show(<Card />);
      tap('Send tomorrow');
      expect(sdk.mutated).toEqual([
        { route: 'send_update', input: { params: { id: 'u1' }, body: {} } },
      ]);
    });

    it('sends it now when she chose now', async () => {
      sdk.answers = answers({ get_update: { ...view, update: { ...update, when: 'now' } } });
      const Card = await page();
      show(<Card />);
      tap('Send now');
      expect(did('send_update')).toHaveLength(1);
    });

    it('says it is scheduled, when it starts and ends, and takes it back with Undo', async () => {
      sdk.answers = standing('scheduled');
      const Card = await page();
      show(<Card />);
      // When it goes, in her time, in one line (SEND-11).
      expect(screen.getByText(/^Goes out tomorrow, .+ to .+ your time\.$/)).toBeTruthy();
      tap('Undo');
      expect(sdk.mutated).toEqual([
        { route: 'undo_update', input: { params: { id: 'u1' }, body: {} } },
      ]);
    });

    it('does not measure the balance against a scheduled update again: its money is held', async () => {
      sdk.answers = {
        ...standing('scheduled'),
        get_update_card: card({}, { atMostCents: 4 }),
        get_balance: balance(0),
      };
      const Card = await page();
      show(<Card />);
      expect(screen.getByText(/^Goes out tomorrow/)).toBeTruthy();
      expect(screen.queryByText(/^Held: add/)).toBeNull();
      expect(screen.queryByText('Add money')).toBeNull();
    });

    it('takes it back and goes to the draft when she taps Edit, so nothing goes between', async () => {
      sdk.answers = standing('scheduled');
      const Card = await page();
      show(<Card />);
      tap('Edit');
      expect(did('undo_update')).toHaveLength(1);
      expect(nav.back).toHaveBeenCalled();
    });

    it('says the provider is down and that it keeps trying, and still lets her undo', async () => {
      sdk.answers = standing('retrying');
      const Card = await page();
      show(<Card />);
      expect(screen.getByText('Our email provider is down')).toBeTruthy();
      expect(screen.getByText('We’ll keep trying for a day and never send twice.')).toBeTruthy();
      tap('Undo');
      expect(did('undo_update')).toHaveLength(1);
    });

    it('says it is sending, keeps Undo for anyone not reached yet, and says what it cost once it is sent', async () => {
      sdk.answers = standing('sending');
      const Card = await page();
      show(<Card />);
      expect(screen.getByText('Sending')).toBeTruthy();
      expect(screen.getByText('Undo stops it for anyone it hasn’t reached.')).toBeTruthy();
      tap('Undo');
      expect(did('undo_update')).toHaveLength(1);
      sdk.mutated.length = 0;
      cleanup();
      sdk.answers = {
        ...standing('sent'),
        get_update_card: card({}, { atMostCents: 3 }),
      };
      show(<Card />);
      expect(screen.getByText('Sent')).toBeTruthy();
      expect(screen.getByText(/Charged \$0\.03 when it went out\./)).toBeTruthy();
      // The results (C-016): the button opens them.
      tap('See results');
      expect(nav.push).toHaveBeenLastCalledWith('/flows/send/u1/results');
      expect(sdk.mutated).toEqual([]);
    });

    it('says it is held whole when the balance is short, and sends her to top up', async () => {
      sdk.answers = {
        ...standing('held'),
        get_update_card: card({}, { atMostCents: 4 }),
        get_balance: balance(1),
      };
      const Card = await page();
      show(<Card />);
      expect(screen.getByText('Held: add $0.03 to send it.')).toBeTruthy();
      expect(screen.getByText('After you add money and send it')).toBeTruthy();
      tap('Add money');
      expect(nav.push).toHaveBeenLastCalledWith('/balance/add');
      expect(did('release_update')).toHaveLength(0);
    });

    it('goes after a top-up and one tap on Send, and not before', async () => {
      sdk.answers = {
        ...standing('held'),
        get_update_card: card({}, { atMostCents: 4 }),
        get_balance: balance(100),
      };
      const Card = await page();
      show(<Card />);
      expect(screen.getByText('Your balance covers it now.')).toBeTruthy();
      expect(screen.getByText('When you send it')).toBeTruthy();
      expect(screen.getByText('You can undo until it goes.')).toBeTruthy();
      expect(sdk.mutated).toEqual([]);
      tap('Send to 287 people');
      expect(sdk.mutated).toEqual([
        { route: 'release_update', input: { params: { id: 'u1' }, body: {} } },
      ]);
    });

    it('ignores a second tap while the first is still going, so it is never asked twice', async () => {
      sdk.pending = ['send_update'];
      const Card = await page();
      show(<Card />);
      tap('Send tomorrow');
      sdk.pending = ['undo_update'];
      cleanup();
      sdk.answers = standing('scheduled');
      show(<Card />);
      tap('Undo');
      tap('Edit');
      sdk.pending = ['release_update'];
      cleanup();
      sdk.answers = { ...standing('held'), get_balance: balance(100) };
      show(<Card />);
      tap('Send to 287 people');
      expect(sdk.mutated).toEqual([]);
    });

    it('shows a failed action with a try again that starts over', async () => {
      sdk.errored = ['send_update'];
      const Card = await page();
      show(<Card />);
      tap('Try again');
      expect(sdk.reset).toHaveBeenCalledTimes(3);
      expect(sdk.refetch).toHaveBeenCalled();
    });
  });

  it('speaks Spanish and the pseudo-locale', async () => {
    const Card = await page();
    show(<Card />, 'es');
    expect(screen.getByText('287 personas')).toBeTruthy();
    expect(screen.getByText('13 en espera: no han aceptado')).toBeTruthy();
    cleanup();
    show(<Card />, 'en-XA');
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});

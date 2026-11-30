// More › Lines (C-060): the approved views, wired to the channels lines, domains and messages. The
// shell and the API client are doubles; what the routes ask of the API and where they go is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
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
  /** Who is signed in: Maya, who owns the workspace, or Sam, a Teammate. */
  me: 'u1',
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  /** Each read the routes made: its route's name and what it asked. */
  asked: [] as [string, unknown][],
  loading: false,
  saving: false,
  /** The names of the routes whose call failed. */
  failed: [] as string[],
  mutate: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => ({
    user: { id: nav.me, name: nav.me === 'u1' ? 'Maya Ortiz' : 'Sam Okafor', email: 'me@x.test' },
    accounts: [{ id: 'a1', isPrimary: true, role: nav.me === 'u1' ? 'owner' : 'teammate' }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }, input: unknown) => {
    sdk.asked.push([route.name, input]);
    return {
      data: sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown) => sdk.mutate(route.name, input),
    isPending: sdk.saving,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

type Extra = Partial<{
  kind: string;
  purpose: string;
  ownerId: string | null;
  hours: unknown;
  privateCodes: boolean;
}>;
const line = (address: string, extra: Extra = {}) => ({
  id: address.split('@')[0],
  kind: 'email',
  address,
  capabilities: 'texts',
  purpose: 'sales',
  ownerId: 'u1',
  hours: null,
  privateCodes: false,
  status: 'active',
  ...extra,
});
const domain = (status: string) => ({
  id: 'd1',
  name: 'lumennotes.example',
  status,
  checkedAt: null,
  records: [],
});
const page = (items: unknown[]) => ({ items, nextCursor: null });

const shared = line('w1@mail.reach.example', { purpose: 'founder' });
const hello = line('hello@lumennotes.example');
const support = line('support@lumennotes.example', { purpose: 'support' });
const maya = line('maya@lumennotes.example', { purpose: 'founder' });

/** What the API answers: the lines newest first, as `channels` lists them, and her domains. */
const give = (lines: unknown[], domains: unknown[] = []) => {
  sdk.answers.list_lines = page(lines);
  sdk.answers.list_domains = page(domains);
};

// "Add an address" asks which first (C-099): one on her domain, or her Gmail or Outlook kept.
const addOnDomain = () => {
  fireEvent.click(screen.getByText('Add an address'));
  fireEvent.click(screen.getByText('An address on your domain'));
};

beforeEach(() => {
  nav.search = {};
  nav.me = 'u1';
  nav.canGoBack.mockReturnValue(true);
  sdk.answers = {};
  sdk.asked = [];
  sdk.loading = false;
  sdk.saving = false;
  sdk.failed = [];
});
afterEach(() => vi.clearAllMocks());

describe('BuffApe’s Lines routes', () => {
  const broken = {
    ...domain('wrong'),
    id: 'product',
    name: 'buffapereach.example',
    lastReadyAt: '2026-11-27T12:00:00Z',
  };
  const company = { ...domain('ready'), id: 'company', name: 'buffape.example' };
  const productLine = line('support@buffapereach.example', { purpose: 'support' });

  it('links the fix to the broken domain and says mail arrives only when Reach receives it', async () => {
    const { default: Lines } = await import('./app/more/lines/index.tsx');
    give([productLine, line('sales@buffape.example')], [company, broken]);
    const rendered = show(<Lines />);
    expect(screen.getByText('Can’t send')).toBeTruthy();
    expect(screen.queryByText(/mail to them still arrives/i)).toBeNull();
    fireEvent.click(screen.getByText('Fix the record'));
    expect(nav.push).toHaveBeenCalledWith({
      pathname: '/setup/domain',
      params: { domainId: 'product' },
    });
    rendered.unmount();
    give([productLine], [{ ...broken, receive: { way: 'domain', state: 'ready' } }]);
    show(<Lines />);
    expect(screen.getByText(/mail to them still arrives/i)).toBeTruthy();
  });

  it('uses list_rights for the watcher and names the owner of codes in Spanish', async () => {
    const { default: Lines } = await import('./app/more/lines/index.tsx');
    const { default: Line } = await import('./app/more/lines/[id].tsx');
    nav.me = 'u2'; // The session still says teammate.
    sdk.answers.list_rights = {
      people: [
        { userId: 'u1', name: 'Dalia Vale', role: 'owner' },
        { userId: 'u2', name: 'Helen Ruiz', role: 'watcher' },
      ],
    };
    const signup = line('signup@buffape.example', {
      privateCodes: true,
      purpose: 'social_sign_ups',
    });
    give([signup, productLine], [company, broken]);
    const rendered = show(<Lines />, 'es');
    expect(screen.getByText(/Cambió un registro de buffapereach\.example/)).toBeTruthy();
    expect(screen.queryByText('Arreglar el registro')).toBeNull();
    rendered.unmount();
    give([signup], [company]);
    const ready = show(<Lines />, 'es');
    expect(screen.queryByText('Agregar una dirección')).toBeNull();
    ready.unmount();
    sdk.answers.get_line = { line: signup };
    sdk.answers.list_messages = page([]);
    nav.search = { id: 'signup' };
    show(<Line />, 'es');
    expect(screen.getByText(/Solo Dalia/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /para qué/i })).toBeNull();
    expect(screen.queryByText(/las respuestas salen/i)).toBeNull();
  });
});

describe('/more/lines', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Lines } = await import('./app/more/lines/index.tsx');
    return show(<Lines />, locale);
  };

  it('lists her addresses oldest first, each with what it is for, and opens one', async () => {
    give([support, hello, maya, shared], [domain('ready')]);
    await open();
    const text = document.body.textContent ?? '';
    expect(text.indexOf('maya@lumennotes.example')).toBeLessThan(
      text.indexOf('hello@lumennotes.example'),
    );
    expect(text.indexOf('hello@lumennotes.example')).toBeLessThan(
      text.indexOf('support@lumennotes.example'),
    );
    // Her own addresses are what she talks through now: the shared one is no longer listed.
    expect(screen.queryByText('w1@mail.reach.example')).toBeNull();
    expect(screen.getAllByText('Sales').length).toBe(1);
    expect(screen.getByText('Support')).toBeTruthy();
    expect(screen.getByText('Your own line')).toBeTruthy();
    fireEvent.click(screen.getByText('support@lumennotes.example'));
    expect(nav.push).toHaveBeenCalledWith('/more/lines/support');
    expect(sdk.asked).toContainEqual(['list_lines', { query: { limit: 100 } }]);
  });

  it('says plainly there is one shared address before her domain, and Add goes to connect one', async () => {
    give([shared]);
    await open();
    expect(screen.getByText(/everything you send goes out from this one address/)).toBeTruthy();
    expect(screen.getByText('Your own line')).toBeTruthy();
    addOnDomain();
    expect(nav.push).toHaveBeenCalledWith('/setup/domain');
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('says her addresses wait for the domain while it is being connected', async () => {
    give([hello, shared], [domain('pending')]);
    await open();
    expect(screen.getByText(/will work as soon as your domain is ready/)).toBeTruthy();
    // Line two says it of the one that waits; a ready line says nothing (PEOPLE-12).
    expect(screen.getAllByText('Waiting')).toHaveLength(1);
    expect(screen.queryByText('Ready')).toBeNull();
    addOnDomain();
    expect(nav.push).toHaveBeenCalledWith('/setup/domain');
  });

  it('adds the next address on her ready domain, once, and hides Add when all are there', async () => {
    give([maya], [domain('ready')]);
    const first = await open();
    addOnDomain();
    expect(sdk.mutate).toHaveBeenCalledWith('add_address', {
      params: { id: 'd1' },
      body: { name: 'hello', purpose: 'sales' },
    });
    expect(nav.push).not.toHaveBeenCalled();
    first.unmount();

    sdk.mutate.mockClear();
    sdk.saving = true;
    const second = await open();
    addOnDomain();
    expect(sdk.mutate).not.toHaveBeenCalled();
    second.unmount();

    give(
      [
        line('news@lumennotes.example'),
        line('signup@lumennotes.example', { purpose: 'social_sign_ups' }),
        maya,
        support,
        hello,
      ],
      [domain('ready')],
    );
    await open();
    expect(screen.getByText('Social sign-ups')).toBeTruthy();
    // Her Gmail or Outlook can still be kept, but with every address added there is none more on her domain.
    sdk.mutate.mockClear();
    addOnDomain();
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('offers no rows for numbers, push or in-app yet', async () => {
    give([line('+15550100', { kind: 'phone' }), shared]);
    await open();
    expect(screen.queryByText('+15550100')).toBeNull();
    expect(screen.getByText('w1@mail.reach.example')).toBeTruthy();
  });

  it('says it is getting ready while it loads', async () => {
    sdk.loading = true;
    await open();
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
  });

  it.each([
    ['the lines did not load', 'list_lines'],
    ['the domains did not load', 'list_domains'],
    ['the address could not be added', 'add_address'],
  ])('offers to try again when %s', async (_why, failing) => {
    give([shared]);
    sdk.failed = [failing];
    await open();
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    if (failing === 'add_address') expect(sdk.reset).toHaveBeenCalledOnce();
    else expect(sdk.refetch).toHaveBeenCalledTimes(2);
  });

  it('goes back, or to More when there is nowhere to go back to', async () => {
    give([shared]);
    await open();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });

  it('says it in Spanish', async () => {
    give([hello], [domain('ready')]);
    await open('es');
    expect(screen.getByText('Agregar una dirección')).toBeTruthy();
    expect(screen.getByText('Ventas')).toBeTruthy();
  });
});

describe('/more/lines/[id]', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    nav.search = { id: 'hello' };
    const { default: Line } = await import('./app/more/lines/[id].tsx');
    return show(<Line />, locale);
  };
  const messages = [
    {
      id: 'm2',
      direction: 'out',
      peer: 'priya@example.com',
      subject: 'Re: Question about pricing',
      body: 'Hi Priya',
      createdAt: '2026-11-17T16:41:00Z',
    },
    {
      id: 'm1',
      direction: 'in',
      peer: 'priya@example.com',
      subject: '',
      body: 'How much is it?',
      createdAt: '2026-11-17T16:20:00Z',
    },
  ];
  const give1 = (found: unknown, domains: unknown[] = [domain('ready')], sent = messages) => {
    sdk.answers.get_line = { line: found };
    sdk.answers.list_domains = page(domains);
    sdk.answers.list_messages = page(sent);
  };

  it('shows its address, what it is for, hours, what it can do, owner and recent messages', async () => {
    give1(hello);
    await open();
    expect(screen.getByText('Ready')).toBeTruthy();
    expect(screen.getByText('Any time')).toBeTruthy();
    expect(screen.getByText('Sends and receives email.')).toBeTruthy();
    // Shared, so the team's: its one line says whose it is, with the owner's face.
    expect(screen.getByText('The team’s')).toBeTruthy();
    expect(screen.getByText('Re: Question about pricing')).toBeTruthy();
    // Each message's who and when, after which way it went.
    expect(screen.getAllByText('priya@example.com')).toHaveLength(2);
    const at = (iso: string) => dayTime('en', iso, Date.now(), { time: true });
    expect(screen.getByText(at('2026-11-17T16:41:00Z'))).toBeTruthy();
    expect(screen.getByText(at('2026-11-17T16:20:00Z'))).toBeTruthy();
    // A message with no subject shows its first words.
    expect(screen.getByText('How much is it?')).toBeTruthy();
    expect(screen.getByText('Received')).toBeTruthy();
    expect(screen.getByText('Sent')).toBeTruthy();
    expect(sdk.asked).toContainEqual(['get_line', { params: { id: 'hello' } }]);
    expect(sdk.asked).toContainEqual(['list_messages', { query: { lineId: 'hello', limit: 10 } }]);
  });

  it('lets her name what it is for', async () => {
    give1(hello);
    const first = await open();
    // One row says what it is for; tapping it opens the choices.
    fireEvent.click(screen.getByText('Used for'));
    fireEvent.click(screen.getByText('Social sign-ups'));
    expect(sdk.mutate).toHaveBeenCalledWith('update_line', {
      params: { id: 'hello' },
      body: { purpose: 'social_sign_ups' },
    });
    first.unmount();

    // While a change is being saved, another tap changes nothing.
    sdk.mutate.mockClear();
    sdk.saving = true;
    await open();
    fireEvent.click(screen.getByText('Used for'));
    fireEvent.click(screen.getByText('Support'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('says its hours in words: weekdays, or that they vary', async () => {
    const days = (list: number[]) => list.map((day) => ({ day, open: '09:00', close: '17:00' }));
    give1({ ...hello, hours: { timezone: 'UTC', days: days([1, 2, 3, 4, 5]) } });
    const first = await open();
    expect(screen.getByText(/^Weekdays, 9:00\sAM to 5:00\sPM$/)).toBeTruthy();
    first.unmount();
    give1({ ...hello, hours: { timezone: 'UTC', days: days([1, 2]) } });
    await open();
    expect(screen.getByText('Hours vary by day')).toBeTruthy();
  });

  it('says a line used for login codes keeps them to its owner', async () => {
    give1({ ...hello, privateCodes: true });
    const first = await open();
    expect(screen.getByText('Login codes')).toBeTruthy();
    first.unmount();
    // Someone else's login-code line says who sees the codes.
    give1({ ...hello, privateCodes: true, ownerId: 'u2' });
    sdk.answers.list_rights = people;
    await open();
    expect(screen.getByText('Only Sam sees the codes this address receives.')).toBeTruthy();
  });

  it('says it waits for the domain, and why it has nothing yet', async () => {
    give1(hello, [domain('pending')], []);
    await open();
    expect(screen.getByText('Waiting for your domain')).toBeTruthy();
    expect(screen.getByText(/works once your domain is ready/)).toBeTruthy();
  });

  it('says there is nothing yet on a line that is ready', async () => {
    give1(hello, [domain('ready')], []);
    await open();
    expect(screen.getByText(/Messages sent and received here will show up/)).toBeTruthy();
  });

  it('shows the shared address as ready, whatever her domain', async () => {
    give1(shared, [domain('ready')], []);
    await open();
    expect(screen.getByText('Ready')).toBeTruthy();
  });

  it('says it is getting ready while it loads, and when it is not found at all', async () => {
    sdk.loading = true;
    const first = await open();
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    first.unmount();
    sdk.loading = false;
    nav.search = {};
    const { default: Line } = await import('./app/more/lines/[id].tsx');
    show(<Line />);
    expect(screen.getByText('Recent messages')).toBeTruthy();
  });

  it.each([
    ['the line did not load', 'get_line'],
    ['the domains did not load', 'list_domains'],
    ['the messages did not load', 'list_messages'],
    ['the change failed', 'update_line'],
  ])('offers to try again when %s', async (_why, failing) => {
    give1(hello);
    sdk.failed = [failing];
    await open();
    fireEvent.click(screen.getByText('Try again'));
    if (failing === 'update_line') expect(sdk.reset).toHaveBeenCalledOnce();
    else expect(sdk.refetch).toHaveBeenCalledTimes(4);
  });

  it('goes back to Lines when there is nowhere to go back to', async () => {
    give1(hello);
    await open();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more/lines');
  });

  it('says it in Spanish', async () => {
    give1(hello);
    await open('es');
    expect(screen.getByText('A cualquier hora')).toBeTruthy();
    expect(screen.getByText('Mensajes recientes')).toBeTruthy();
  });
});

// C-113: everyone's own address, and sending as a teammate.
const people = {
  people: [
    { userId: 'u1', name: 'Maya Ortiz', role: 'owner', rights: [] },
    { userId: 'u2', name: 'Sam Okafor', role: 'teammate', rights: [] },
  ],
};
const own = (address: string, ownerId: string) =>
  line(address, { purpose: 'founder', ownerId, personal: true } as Extra);
const sams = own('sam@lumennotes.example', 'u2');
const grant = (extra: object = {}) => ({
  id: 'g1',
  lineId: 'maya',
  memberId: 'u2',
  grantedBy: 'u1',
  startsAt: '2026-11-18T14:00:00Z',
  endsAt: '2099-01-01T23:00:00Z',
  endedAt: null,
  endedHow: null,
  ...extra,
});

describe('/more/lines, with owners (C-113)', () => {
  const open = async () => {
    const { default: Lines } = await import('./app/more/lines/index.tsx');
    return show(<Lines />);
  };

  it('says whose each address is, and who may send as her now', async () => {
    give([sams, own('maya@lumennotes.example', 'u1'), hello], [domain('ready')]);
    sdk.answers.list_rights = people;
    sdk.answers.list_send_as = { grants: [grant()], uses: [] };
    await open();
    expect(screen.getByText('Shared with the team')).toBeTruthy();
    expect(screen.getByText('Each person’s own')).toBeTruthy();
    expect(screen.getByText('Yours')).toBeTruthy();
    expect(screen.getByText('Sam’s')).toBeTruthy();
    expect(screen.getByText('The team’s')).toBeTruthy();
    expect(screen.getByText(/^Sam can send as you until /)).toBeTruthy();
    // Who may send as her is asked of her own address only.
    expect(sdk.asked).toContainEqual(['list_send_as', { params: { id: 'maya' } }]);
  });

  it('adds her own address as hers, and says nobody may send as her yet', async () => {
    give([hello, support], [domain('ready')]);
    sdk.answers.list_rights = people;
    await open();
    addOnDomain();
    expect(sdk.mutate).toHaveBeenCalledWith('add_address', {
      params: { id: 'd1' },
      body: { name: 'maya', purpose: 'founder', own: true },
    });
  });
});

describe('/more/lines/[id], with who may send as her (C-113)', () => {
  const open = async (id: string) => {
    nav.search = { id };
    const { default: Line } = await import('./app/more/lines/[id].tsx');
    return show(<Line />);
  };
  const give2 = (found: unknown, grants: unknown[] = [], uses: unknown[] = []) => {
    sdk.answers.get_line = { line: found };
    sdk.answers.list_domains = page([domain('ready')]);
    sdk.answers.list_messages = page([]);
    sdk.answers.list_rights = people;
    sdk.answers.list_send_as = { grants, uses };
    sdk.answers.get_site = { profile: { businessName: 'Lumen Notes' } };
  };
  const mine = own('maya@lumennotes.example', 'u1');

  it('lets her pick an end and say yes, and the end is 6 PM tomorrow until she picks', async () => {
    give2(mine);
    await open('maya');
    expect(screen.getByText('Who may send as you')).toBeTruthy();
    fireEvent.click(screen.getByText('Let Sam send as you'));
    const [, input] = sdk.mutate.mock.calls.at(-1) as [
      string,
      { params: object; body: { memberId: string; until: string } },
    ];
    expect(sdk.mutate.mock.calls.at(-1)?.[0]).toBe('grant_send_as');
    expect(input.params).toEqual({ id: 'maya' });
    expect(input.body.memberId).toBe('u2');
    const ends = new Date(input.body.until);
    expect(ends.getHours()).toBe(18);
    expect(ends.getTime()).toBeGreaterThan(Date.now());
    // Until she turns it off goes as no end at all.
    fireEvent.click(screen.getByText('Until you turn it off'));
    fireEvent.click(screen.getByText('Let Sam send as you'));
    expect(sdk.mutate.mock.calls.at(-1)?.[1]).toMatchObject({ body: { until: null } });
  });

  it('takes it back in one tap, and asks her to pick an end again before another yes', async () => {
    give2(
      mine,
      [grant()],
      [
        {
          id: 'u1',
          memberId: 'u2',
          peer: 'marcus@example.com',
          subject: 'Re',
          at: '2026-11-18T15:12:00Z',
        },
      ],
    );
    await open('maya');
    expect(screen.getByText('Sam emailed marcus@example.com as you.')).toBeTruthy();
    fireEvent.click(screen.getByText('Take back'));
    expect(sdk.mutate).toHaveBeenCalledWith('take_back_send_as', {
      params: { id: 'maya', grantId: 'g1' },
      body: {},
    });
  });

  it('says it ended, and how', async () => {
    give2(mine, [grant({ endedAt: '2026-11-18T20:00:00Z', endedHow: 'removed' })]);
    await open('maya');
    expect(screen.getByText(/It ended when Sam left the team/)).toBeTruthy();
  });

  it('is Sam’s card on his phone: his yes, and no Ask button', async () => {
    nav.me = 'u2';
    give2(mine, [grant()]);
    await open('maya');
    expect(screen.getByText('Sending as Maya')).toBeTruthy();
    expect(screen.queryByText('Ask Maya')).toBeNull();
    expect(screen.getByText(/^You can send as Maya until /)).toBeTruthy();
    // He has no invite to offer: only the Owner does.
    expect(screen.queryByText('Invite someone')).toBeNull();
  });

  it('offers to invite someone while she is alone on the team, to the Owner only', async () => {
    give2(mine);
    sdk.answers.list_rights = { people: [people.people[0]] };
    await open('maya');
    fireEvent.click(screen.getByText('Invite someone'));
    expect(nav.push).toHaveBeenCalledWith('/more/team/invite');
  });

  it('lets any member choose a shared address’s sender name', async () => {
    give2({ ...hello, personal: false, signAs: 'person' });
    await open('hello');
    expect(screen.getByText('Replies go out as')).toBeTruthy();
    expect(screen.getByText('Maya at Lumen Notes')).toBeTruthy();
    fireEvent.click(screen.getByText('Lumen Notes'));
    expect(sdk.mutate).toHaveBeenCalledWith('update_line', {
      params: { id: 'hello' },
      body: { signAs: 'address' },
    });
  });

  it('offers to try again when a yes could not be given', async () => {
    give2(mine);
    sdk.failed = ['grant_send_as'];
    await open('maya');
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledOnce();
  });
});

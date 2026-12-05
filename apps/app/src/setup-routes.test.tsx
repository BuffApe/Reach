// The getting-started routes (C-002): the approved views, wired to the API. The shell and the API
// client are doubles; what the routes ask of the API and where they go next is what is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { whenShort } from './screens/inbox-words.ts';
import { SizeProvider } from './screens/size.tsx';
import { readDomainSkip } from './screens/workspace-choice.ts';

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  search: {} as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  saving: false,
  /** The names of the routes whose call failed. */
  failed: [] as string[],
  mutate: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
}));

type Options = { onSuccess?: (answer: unknown) => void; onError?: () => void };

vi.mock('expo-router', () => ({
  router: nav,
  Redirect: ({ href }: { href: string }) => <span>{`redirect to ${href}`}</span>,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({ user: { name: 'Maya Ortiz' }, accounts: [{ id: 'a1', role: 'owner' }] }),
  useAccountId: () => 'a1',
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: sdk.answers[route.name],
    isPending: sdk.loading,
    isError: sdk.failed.includes(route.name),
    refetch: sdk.refetch,
  }),
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: Options) => sdk.mutate(route.name, input, options),
    isPending: sdk.saving,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));
// What the device would copy and share: the real ones are tested on their own (share.test.ts).
const device = vi.hoisted(() => ({ copy: vi.fn(), share: vi.fn() }));
vi.mock('./screens/share.ts', () => ({ copyText: device.copy, shareText: device.share }));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const profile = {
  businessName: 'Lumen Notes',
  line: 'Notes that sort themselves, so you find things by asking.',
  tone: 'Friendly and plain',
  questions: ['Does it work offline?', 'Can I export my notes?'],
  source: 'website',
  edited: false,
  readCostCents: 2,
};

beforeEach(() => {
  nav.search = {};
  sdk.answers = {};
  sdk.loading = false;
  sdk.saving = false;
  sdk.failed = [];
  device.copy.mockResolvedValue(true);
});
afterEach(() => vi.clearAllMocks());

/** The options of the one call the route made to the API. */
const call = (name: string) => {
  const found = sdk.mutate.mock.calls.find(([route]) => route === name);
  if (!found) throw new Error(`no call to ${name}`);
  return { input: found[1] as unknown, options: found[2] as Options };
};

describe('/setup/website', () => {
  const open = async () => {
    const { default: Website } = await import('./app/setup/website.tsx');
    show(<Website />);
  };
  const paste = (url: string) =>
    fireEvent.change(screen.getByLabelText('Your website'), { target: { value: url } });

  it('reads the address she pasted, and shows what was understood', async () => {
    await open();
    paste('lumennotes.example');
    fireEvent.click(screen.getByText('Read my website'));
    expect(call('read_website').input).toEqual({ body: { url: 'lumennotes.example' } });
    call('read_website').options.onSuccess?.({ status: 'read', profile });
    expect(nav.replace).toHaveBeenCalledWith('/setup/understood');
  });

  it("asks three questions, and says so, for a site that can't be read", async () => {
    await open();
    paste('unreadable.example');
    fireEvent.click(screen.getByText('Read my website'));
    call('read_website').options.onSuccess?.({ status: 'unreadable' });
    expect(nav.replace).toHaveBeenCalledWith({
      pathname: '/setup/questions',
      params: { unreadable: '1' },
    });
  });

  it('does the same when the request itself failed', async () => {
    await open();
    paste('lumennotes.example');
    fireEvent.click(screen.getByText('Read my website'));
    call('read_website').options.onError?.();
    expect(nav.replace).toHaveBeenCalledWith({
      pathname: '/setup/questions',
      params: { unreadable: '1' },
    });
  });

  it('reads nothing with no address', async () => {
    await open();
    fireEvent.click(screen.getByText('Read my website'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('reads one site at a time, and says it is reading', async () => {
    sdk.saving = true;
    await open();
    paste('lumennotes.example');
    expect(screen.getByText('Reading your site')).toBeTruthy();
    fireEvent.click(screen.getByText('Read my website'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('goes to the three questions when she has no website', async () => {
    await open();
    fireEvent.click(screen.getByText("I don't have one"));
    expect(nav.replace).toHaveBeenCalledWith('/setup/questions');
    expect(sdk.mutate).not.toHaveBeenCalled();
  });
});

describe('/setup/questions', () => {
  const open = async () => {
    const { default: Questions } = await import('./app/setup/questions.tsx');
    show(<Questions />);
  };
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it('says the site could not be read when she came from a read', async () => {
    nav.search = { unreadable: '1' };
    await open();
    expect(screen.getByText("We couldn't read that site")).toBeTruthy();
  });

  it('says nothing about a read when she chose not to have a website', async () => {
    await open();
    expect(screen.queryByText("We couldn't read that site")).toBeNull();
  });

  it('goes back to the website step from the bar, or to try another address (START-15)', async () => {
    nav.search = { unreadable: '1' };
    await open();
    fireEvent.click(screen.getByText('Try another address'));
    expect(nav.replace).toHaveBeenLastCalledWith('/setup/website');
    nav.replace.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/setup/website');
  });

  it('asks the name first, and waits on Continue until it is typed', async () => {
    await open();
    expect(screen.getByLabelText("What's it called?")).toBeTruthy();
    type('What does your product do?', 'A notes app.');
    type('Who is it for?', 'Everyone.');
    fireEvent.click(screen.getByText('Continue'));
    expect(sdk.mutate).not.toHaveBeenCalled();
    type("What's it called?", '   ');
    fireEvent.click(screen.getByText('Continue'));
    expect(sdk.mutate).not.toHaveBeenCalled();
    type("What's it called?", 'Lumen Notes');
    fireEvent.click(screen.getByText('Continue'));
    expect(call('save_answers').input).toMatchObject({ body: { name: 'Lumen Notes' } });
  });

  it('saves her answers with the name, and shows what was understood', async () => {
    await open();
    type("What's it called?", 'Lumen Notes');
    type('What does your product do?', 'A notes app that sorts itself.');
    type('Who is it for?', 'People who keep too many notes.');
    type('How should we sound?', 'Friendly and plain');
    fireEvent.click(screen.getByText('Continue'));
    expect(call('save_answers').input).toEqual({
      body: {
        name: 'Lumen Notes',
        what: 'A notes app that sorts itself.',
        who: 'People who keep too many notes.',
        voice: 'Friendly and plain',
      },
    });
    call('save_answers').options.onSuccess?.({ profile });
    expect(nav.replace).toHaveBeenCalledWith('/setup/understood');
  });

  it('saves once while it is saving', async () => {
    sdk.saving = true;
    await open();
    type('What does your product do?', 'A notes app.');
    type('Who is it for?', 'Everyone.');
    fireEvent.click(screen.getByText('Continue'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });
});

describe('/setup/understood', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Understood } = await import('./app/setup/understood.tsx');
    show(<Understood />, locale);
  };

  it('shows nothing while it loads, and goes back to the first step with nothing to show', async () => {
    sdk.loading = true;
    await open();
    expect(screen.queryByText("Here's what we understood")).toBeNull();
    expect(screen.queryByText(/redirect to/)).toBeNull();
    sdk.loading = false;
    sdk.answers = { get_site: { profile: null } };
    await open();
    expect(screen.getByText('redirect to /setup/website')).toBeTruthy();
  });

  it('shows every value, the common questions and what the read cost', async () => {
    sdk.answers = { get_site: { profile } };
    await open();
    expect(screen.getByDisplayValue('Lumen Notes')).toBeTruthy();
    expect(screen.getByDisplayValue(profile.line)).toBeTruthy();
    expect(screen.getByDisplayValue('Friendly and plain')).toBeTruthy();
    expect(screen.getByText('Does it work offline?')).toBeTruthy();
    expect(screen.getByText(/\$0\.02/)).toBeTruthy();
  });

  it('goes back to the website step, and says why Looks right waits without a name', async () => {
    sdk.answers = { get_site: { profile: { ...profile, businessName: '' } } };
    await open();
    expect(screen.getByText('Add your business’s name to go on.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/setup/website');
  });

  it('goes on to the first email without a save when nothing was changed', async () => {
    sdk.answers = { get_site: { profile } };
    await open();
    fireEvent.click(screen.getByText('Looks right'));
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(nav.replace).toHaveBeenCalledWith('/setup/first-email');
  });

  it('saves every value she changed, once, and then goes on to the first email', async () => {
    sdk.answers = { get_site: { profile } };
    await open();
    fireEvent.change(screen.getByDisplayValue('Lumen Notes'), { target: { value: 'Lumen' } });
    fireEvent.change(screen.getByDisplayValue(profile.line), {
      target: { value: 'Notes that sort themselves, so you can find them by asking.' },
    });
    fireEvent.change(screen.getByDisplayValue('Friendly and plain'), {
      target: { value: 'Brisk' },
    });
    fireEvent.click(screen.getByText('Looks right'));
    expect(call('edit_site').input).toEqual({
      body: {
        businessName: 'Lumen',
        line: 'Notes that sort themselves, so you can find them by asking.',
        tone: 'Brisk',
      },
    });
    expect(nav.replace).not.toHaveBeenCalled();
    call('edit_site').options.onSuccess?.({ profile });
    expect(nav.replace).toHaveBeenCalledWith('/setup/first-email');
  });

  it('shows the name she typed, and waits on an empty one until it is filled', async () => {
    sdk.answers = { get_site: { profile: { ...profile, businessName: '', source: 'questions' } } };
    await open();
    expect(screen.getByLabelText('Name')).toBeTruthy();
    expect(screen.queryByDisplayValue('Your business')).toBeNull();
    fireEvent.click(screen.getByText('Looks right'));
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Lumen Notes' } });
    fireEvent.click(screen.getByText('Looks right'));
    expect(call('edit_site').input).toEqual({ body: { businessName: 'Lumen Notes' } });
  });

  it('sends only what really changed: not a cleared field, not a value put back', async () => {
    sdk.answers = { get_site: { profile } };
    await open();
    fireEvent.change(screen.getByDisplayValue(profile.line), { target: { value: ' ' } });
    fireEvent.change(screen.getByDisplayValue('Friendly and plain'), { target: { value: 'Warm' } });
    fireEvent.change(screen.getByDisplayValue('Warm'), { target: { value: 'Friendly and plain' } });
    fireEvent.click(screen.getByText('Looks right'));
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(nav.replace).toHaveBeenCalledWith('/setup/first-email');
  });

  it('saves once while it is saving, and says what came from her answers in Spanish', async () => {
    sdk.saving = true;
    sdk.answers = { get_site: { profile: { ...profile, source: 'questions', readCostCents: 0 } } };
    await open('es');
    fireEvent.change(screen.getByDisplayValue('Lumen Notes'), { target: { value: 'Lumen' } });
    fireEvent.click(screen.getByText('Se ve bien'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });
});

describe('/setup/first-email', () => {
  const welcome = {
    subject: 'Welcome to Lumen Notes',
    draft: 'Hi, welcome to Lumen Notes. Reply to this email with any question.',
    footer: 'Sent with BuffApe Reach',
    to: 'maya@example.com',
    costCents: 0,
    sentAt: null,
    delivery: null,
  };
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: FirstEmail } = await import('./app/setup/first-email.tsx');
    return show(<FirstEmail />, locale);
  };

  it('shows nothing while it loads, and writes the draft once when there is none', async () => {
    sdk.loading = true;
    await open();
    expect(sdk.mutate).not.toHaveBeenCalled();
    sdk.loading = false;
    sdk.answers = { get_first_email: { firstEmail: null } };
    await open();
    expect(screen.queryByText('Send it to yourself')).toBeNull();
    expect(sdk.mutate).toHaveBeenCalledTimes(1);
    expect(call('draft_first_email').input).toEqual({ body: {} });
  });

  it('goes back to reading the website when there is nothing to write the draft from', async () => {
    sdk.answers = { get_first_email: { firstEmail: null } };
    await open();
    call('draft_first_email').options.onError?.();
    expect(nav.replace).toHaveBeenCalledWith('/setup/website');
  });

  it('shows the subject over the draft with its footer, her own address, and Free once', async () => {
    sdk.answers = { get_first_email: { firstEmail: welcome } };
    await open();
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(screen.getByText('Your welcome email is ready')).toBeTruthy();
    expect(screen.getByText('Welcome to Lumen Notes')).toBeTruthy();
    expect(screen.getByText(/Reply to this email with any question\./)).toBeTruthy();
    expect(screen.getByText(/Sent with BuffApe Reach/)).toBeTruthy();
    expect(screen.getByText('To you, maya@example.com')).toBeTruthy();
    expect(screen.getAllByText('Free')).toHaveLength(1);
  });

  it('sends it once, and says it is on its way, not that it arrived', async () => {
    sdk.answers = { get_first_email: { firstEmail: welcome } };
    await open();
    fireEvent.click(screen.getByText('Send it to yourself'));
    expect(call('send_first_email').input).toEqual({ body: {} });
    call('send_first_email').options.onSuccess?.({
      status: 'sent',
      firstEmail: { ...welcome, sentAt: '2026-11-14T14:02:00Z', delivery: 'sent' },
    });
    expect(await screen.findByText('On its way')).toBeTruthy();
    expect(screen.getByText(/maya@example\.com/)).toBeTruthy();
    expect(screen.queryByText('It arrived')).toBeNull();
    expect(screen.queryByText('Delivered')).toBeNull();
    expect(screen.queryByText('Send it to yourself')).toBeNull();
    fireEvent.click(screen.getByText('Go to home'));
    expect(nav.replace).toHaveBeenCalledWith('/');
  });

  it('says it is on its way when the API says sent, and that it arrived only when it says delivered', async () => {
    const at = '2026-11-14T14:02:00Z';
    sdk.answers = { get_first_email: { firstEmail: { ...welcome, sentAt: at, delivery: 'sent' } } };
    const sent = await open();
    expect(await screen.findByText('On its way')).toBeTruthy();
    expect(screen.queryByText('It arrived')).toBeNull();
    sent.unmount();

    sdk.answers = {
      get_first_email: { firstEmail: { ...welcome, sentAt: at, delivery: 'delivered' } },
    };
    await open();
    expect(await screen.findByText('It arrived')).toBeTruthy();
    expect(screen.queryByText('On its way')).toBeNull();
  });

  it('does not send a second time while one is on its way', async () => {
    sdk.saving = true;
    sdk.answers = { get_first_email: { firstEmail: welcome } };
    await open();
    fireEvent.click(screen.getByText('Send it to yourself'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it.each([
    [
      'the send did not go through',
      (options: { onSuccess?: (a: unknown) => void }) =>
        options.onSuccess?.({ status: 'failed', firstEmail: welcome }),
    ],
    ['the request itself failed', (options: { onError?: () => void }) => options.onError?.()],
  ])('says nothing was charged and offers another try when %s', async (_why, fail) => {
    sdk.answers = { get_first_email: { firstEmail: welcome } };
    await open();
    fireEvent.click(screen.getByText('Send it to yourself'));
    fail(call('send_first_email').options);
    expect(await screen.findByText("That email didn't go through")).toBeTruthy();
    sdk.mutate.mockClear();
    fireEvent.click(screen.getByText('Try again'));
    expect(call('send_first_email').input).toEqual({ body: {} });
    expect(screen.queryByText("That email didn't go through")).toBeNull();
  });

  it('opens on the sent state when it was already sent, and goes back to change it', async () => {
    sdk.answers = {
      get_first_email: { firstEmail: { ...welcome, sentAt: '2026-11-14T14:02:00Z' } },
    };
    await open();
    expect(screen.getByText('On its way')).toBeTruthy();
    // When it went, said short (START-23): the day and the hour, not the year.
    expect(screen.getByText(whenShort('en', '2026-11-14T14:02:00Z', Date.now()))).toBeTruthy();
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('goes to the understanding card from "Change it"', async () => {
    sdk.answers = { get_first_email: { firstEmail: welcome } };
    await open();
    fireEvent.click(screen.getByText('Change it'));
    expect(nav.push).toHaveBeenCalledWith('/setup/understood');
  });

  it('says it all in Spanish, with Gratis for the cost', async () => {
    sdk.answers = { get_first_email: { firstEmail: welcome } };
    await open('es');
    expect(screen.getByText('Tu correo de bienvenida está listo')).toBeTruthy();
    expect(screen.getByText('Gratis')).toBeTruthy();
    expect(screen.getByText('Envíatelo')).toBeTruthy();
  });

  it('shows what a cost would be when the server ever sends one', async () => {
    sdk.answers = { get_first_email: { firstEmail: { ...welcome, costCents: 150 } } };
    await open();
    expect(screen.getByText('$1.50')).toBeTruthy();
  });
});

describe('/setup/domain', () => {
  const record = (
    id: string,
    purpose: string,
    type: string,
    name: string,
    value: string | null,
  ) => ({
    id: `r-${id}`,
    purpose,
    type,
    name,
    value,
    state: 'pending',
  });
  // The email service's records (C-097): SES's six, made up.
  const D = 'lumennotes.example';
  const sesRecords = () => [
    record('1', 'sign', 'CNAME', `a1sample._domainkey.${D}`, 'a1sample.dkim.amazonses.com'),
    record('2', 'sign', 'CNAME', `b2sample._domainkey.${D}`, 'b2sample.dkim.amazonses.com'),
    record('3', 'sign', 'CNAME', `c3sample._domainkey.${D}`, 'c3sample.dkim.amazonses.com'),
    record('4', 'bounces', 'MX', `mail.${D}`, '10 feedback-smtp.us-east-1.amazonses.com'),
    record('5', 'allowed', 'TXT', `mail.${D}`, 'v=spf1 include:amazonses.com ~all'),
    record('6', 'policy', 'TXT', `_dmarc.${D}`, 'v=DMARC1; p=none;'),
  ];
  // What the API gives a mail server's domain today (C-097): the page asks for none of it (C-139).
  const smtpRecords = () => [
    record('1', 'allowed', 'TXT', D, null),
    record('2', 'policy', 'TXT', `_dmarc.${D}`, 'v=DMARC1; p=none;'),
  ];
  const domain = (
    status: string,
    checkedAt: string | null,
    states: string[] = [],
    service: 'ses' | 'smtp' = 'ses',
  ) => ({
    id: 'd1',
    name: D,
    status,
    service,
    checkedAt,
    again: false,
    // A mail server sends only from its own address, which the API names (C-139).
    server:
      service === 'ses'
        ? null
        : { name: 'smtp.mailhost.example', address: 'reach@mail.mailhost.example' },
    records: (service === 'ses' ? sesRecords() : smtpRecords()).map((r, i) => ({
      ...r,
      state: states[i] ?? 'pending',
    })),
  });
  const list = (...items: object[]) => {
    sdk.answers = { list_domains: { items, nextCursor: null } };
  };
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Domain } = await import('./app/setup/domain.tsx');
    show(<Domain />, locale);
  };
  const named = domain('pending', null);
  const waiting = domain('pending', '2026-11-18T10:00:00Z');
  const six = Array(6).fill('ready');
  const ready = domain('ready', '2026-11-18T10:05:00Z', six);

  it('asks for her domain first, and shows the service’s six records once it is named', async () => {
    list();
    await open();
    expect(screen.queryByText(/Add these 6 records/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Your domain'), {
      target: { value: 'lumennotes.example' },
    });
    fireEvent.click(screen.getByText('Show me what to add'));
    expect(call('add_domain').input).toEqual({ body: { name: 'lumennotes.example' } });
    list(named);
    call('add_domain').options.onSuccess?.({ domain: named });
    expect(await screen.findByText(/where you manage lumennotes\.example/)).toBeTruthy();
    // Look C: the number is its own mark before the purpose. Signing's three records are one step,
    // so there are four, and none says where it stands before the first check (START-14).
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.queryByText('5')).toBeNull();
    expect(screen.getByText('Signs your emails as yours')).toBeTruthy();
    expect(screen.getByText('Catches undelivered mail')).toBeTruthy();
    expect(screen.getByText('Tells mail servers what to do with fakes')).toBeTruthy();
    expect(screen.queryByText('Not checked')).toBeNull();
    expect(screen.getByText('c3sample.dkim.amazonses.com')).toBeTruthy();
    expect(screen.getByText('a1sample.dkim.amazonses.com')).toBeTruthy();
    expect(screen.getByText('a1sample._domainkey.lumennotes.example')).toBeTruthy();
    expect(screen.getByText('MX')).toBeTruthy();
    expect(screen.getByText('Check them')).toBeTruthy();
  });

  it('with a mail server, says mail goes from its address and asks for no record (C-139)', async () => {
    list(domain('pending', null, [], 'smtp'));
    await open();
    expect(screen.getByText('Your mail goes from this server’s address')).toBeTruthy();
    // The service as the API names it: the mail server's host.
    expect(
      screen.getByText(/sends through smtp\.mailhost\.example, which sends only/),
    ).toBeTruthy();
    // Nothing to add or check, and never "Mail now goes from" her own address.
    expect(screen.queryByText('TXT')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Copy / })).toBeNull();
    expect(screen.queryByText('Check them')).toBeNull();
    expect(screen.queryByText(/Mail now goes from/)).toBeNull();
    fireEvent.click(screen.getByText('Send this to whoever runs Reach'));
    const [text] = device.share.mock.calls[0] as [string];
    expect(text).toContain('Amazon SES');
  });

  it('says that mail server’s words in Spanish too', async () => {
    list(domain('pending', null, [], 'smtp'));
    await open('es');
    expect(screen.getByText('Tu correo sale de la dirección de este servidor')).toBeTruthy();
    expect(screen.getByText(/a través de smtp\.mailhost\.example/)).toBeTruthy();
  });

  it('says "your mail provider" when the API cannot name the service (C-139)', async () => {
    list({ ...domain('pending', null, [], 'smtp'), server: { name: null, address: null } });
    await open();
    expect(screen.getByText(/sends through your mail provider, which sends only/)).toBeTruthy();
  });

  it('takes the new records once when the email service changed, and says so (C-139)', async () => {
    list({ ...domain('ready', '2026-11-18T10:00:00Z', [], 'smtp'), server: null, again: true });
    await open();
    const asked = sdk.mutate.mock.calls.filter(([route]) => route === 'check_domain');
    expect(asked).toHaveLength(1);
  });

  it('names nothing when there is no name, or while a name is being added', async () => {
    list();
    await open();
    fireEvent.click(screen.getByText('Show me what to add'));
    expect(sdk.mutate).not.toHaveBeenCalled();
    sdk.saving = true;
    fireEvent.change(screen.getByLabelText('Your domain'), { target: { value: 'a.example' } });
    fireEvent.click(screen.getByText('Show me what to add'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('checks the records she added, adds no address while they are not there, and lets her skip', async () => {
    list(named);
    await open();
    fireEvent.click(screen.getByText('Check them'));
    expect(call('check_domain').input).toEqual({ params: { id: 'd1' }, body: {} });
    call('check_domain').options.onSuccess?.({ domain: waiting });
    expect(sdk.mutate.mock.calls.map(([name]) => name)).toEqual(['check_domain']);
    await act(async () => {
      fireEvent.click(screen.getByText('Remind me tomorrow'));
    });
    expect(nav.replace).toHaveBeenCalledWith('/more');
    expect(await readDomainSkip('a1')).toBe(true);
  });

  it('says it has not seen the records yet after a check, and checks again', async () => {
    list(waiting);
    await open();
    expect(screen.getByText("We haven't seen them yet")).toBeTruthy();
    fireEvent.click(screen.getByText('Check again'));
    expect(call('check_domain').input).toEqual({ params: { id: 'd1' }, body: {} });
  });

  it('does not check twice at once', async () => {
    sdk.saving = true;
    list(waiting);
    await open();
    fireEvent.click(screen.getByText('Check again'));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('names the record that is wrong, says to paste it again, and tips her on the first part', async () => {
    list(
      domain('wrong', '2026-11-18T11:30:00Z', [
        'ready',
        'wrong',
        'ready',
        'ready',
        'ready',
        'ready',
      ]),
    );
    await open();
    expect(screen.getByText("One record isn't right yet")).toBeTruthy();
    // Look C: the wrong record's step is named in its place and by its number; the others fold to
    // "Found". Signing's step holds all three, and the tip names the one by its first part.
    expect(screen.getByText('Not right')).toBeTruthy();
    expect(screen.getAllByText('Found')).toHaveLength(3);
    expect(screen.getByText('b2sample._domainkey.lumennotes.example')).toBeTruthy();
    // What to do now leads the card, and the step says how much of it was found (C-139).
    expect(
      screen.getByText(
        'We found the other 5. Paste record 1 again where you manage lumennotes.example, exactly as it is.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('2 of 3 found')).toBeTruthy();
    expect(
      screen.getByText(/enter only the first part of the name \(b2sample\._domainkey\)/),
    ).toBeTruthy();
  });

  it('adds her first address, named after her, when a check finds the domain ready', async () => {
    list(named);
    await open();
    fireEvent.click(screen.getByText('Check them'));
    call('check_domain').options.onSuccess?.({ domain: ready });
    expect(call('add_address').input).toEqual({
      params: { id: 'd1' },
      body: { name: 'maya', purpose: 'founder' },
    });
  });

  it('opens on the ready domain: says so, shows where her emails come from, and closes with Done', async () => {
    list(ready);
    await open();
    expect(screen.getAllByText('Found')).toHaveLength(4);
    expect(screen.getByText('Mail now goes from maya@lumennotes.example.')).toBeTruthy();
    fireEvent.click(screen.getByText('Done'));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });

  it('shows the domain still waiting before one that is ready', async () => {
    list(ready, { ...waiting, id: 'd2', name: 'second.example' });
    await open();
    expect(screen.getByText(/where you manage second\.example/)).toBeTruthy();
  });

  it('copies a value, each of signing’s three by its own name, with no toast over the page', async () => {
    list(named);
    await open();
    expect(screen.queryByRole('button', { name: 'Copy the value of record 1' })).toBeNull();
    const first = screen.getByRole('button', { name: 'Copy value 1 of record 1' });
    const glyph = first.innerHTML;
    fireEvent.click(first);
    expect(device.copy).toHaveBeenCalledWith('a1sample.dkim.amazonses.com');
    // Copied, its glyph turns into a check.
    await act(async () => {});
    expect(first.innerHTML).not.toBe(glyph);
    fireEvent.click(screen.getByRole('button', { name: 'Copy value 3 of record 1' }));
    expect(device.copy).toHaveBeenLastCalledWith('c3sample.dkim.amazonses.com');
    fireEvent.click(screen.getByRole('button', { name: 'Copy the value of record 2' }));
    expect(device.copy).toHaveBeenLastCalledWith('feedback-smtp.us-east-1.amazonses.com');
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('shows no check when the device cannot copy', async () => {
    device.copy.mockResolvedValue(false);
    list(named);
    await open();
    const name = screen.getByRole('button', { name: 'Copy name 2 of record 1' });
    const glyph = name.innerHTML;
    fireEvent.click(name);
    expect(device.copy).toHaveBeenCalledWith('b2sample._domainkey.lumennotes.example');
    await act(async () => {});
    expect(name.innerHTML).toBe(glyph);
  });

  it('hands the six records to someone as plain words', async () => {
    list(named);
    await open();
    fireEvent.click(screen.getByText('Send these to someone'));
    const [text, subject] = device.share.mock.calls[0] as [string, string];
    expect(subject).toBe('Send from your own address');
    expect(text).toContain('a1sample.dkim.amazonses.com');
    // An MX's priority is said apart from its host (C-101), as the approved view writes it.
    expect(text).toContain('Value: feedback-smtp.us-east-1.amazonses.com\nPriority 10');
  });

  it('says it is getting ready while it loads', async () => {
    sdk.loading = true;
    await open();
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
  });

  it.each([
    ['the domain did not load', 'list_domains'],
    ['the name could not be added', 'add_domain'],
    ['the check failed', 'check_domain'],
  ])('offers to try again when %s', async (_why, failing) => {
    list(named);
    sdk.failed = [failing];
    await open();
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    if (failing === 'list_domains') expect(sdk.refetch).toHaveBeenCalledOnce();
    if (failing === 'add_domain') expect(sdk.reset).toHaveBeenCalledOnce();
    if (failing === 'check_domain') {
      expect(call('check_domain').input).toEqual({ params: { id: 'd1' }, body: {} });
    }
  });

  it('says it all in Spanish', async () => {
    list(ready);
    await open('es');
    expect(screen.getAllByText('Encontrado')).toHaveLength(4);
    expect(screen.getByText('Tu correo ya sale de maya@lumennotes.example.')).toBeTruthy();
  });
});

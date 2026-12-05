// Templates (C-069): the approved views, wired to what `flows` answers. The shell, the API client and the
// router are doubles; what the screens ask, what they send, where they go and what they say is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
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
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  /** What each write answers, by route name. */
  results: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  asked: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
  reset: vi.fn(),
}));

const copied = vi.hoisted(() => vi.fn(async (_text: string) => true));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('./screens/share.ts', () => ({ copyText: copied }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({ user: { name: 'Maya Torres' } }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean },
  ) => {
    sdk.asked[route.name] = input;
    return {
      data: options?.enabled === false ? undefined : sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.(sdk.results[route.name]);
    },
    isPending: false,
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

const version = (n: number, subject: string, body: string, fallbacks = {}) => ({
  n,
  at: `2026-11-1${3 + n}T13:55:00.000Z`,
  subject,
  body,
  fallbacks,
  variables: [],
});
const template = (over: object = {}) => ({
  id: 't1',
  purpose: 'updates',
  channel: 'email',
  name: 'Welcome',
  lineId: null as string | null,
  current: 2,
  last: { at: '2026-11-17T16:20:00.000Z', count: 14 } as { at: string; count: number } | null,
  usedBy: [{ id: 'f1', name: 'Welcome new people' }],
  opening: 'Hi {first name}, welcome to {product}.',
  ...over,
});
const v1 = version(1, 'Welcome', 'Hi {first name}, welcome.');
const v2 = version(2, 'Welcome to {product}', 'Hi {first name}, welcome to {product}.');
const open = (over: object = {}, versions = [v1, v2]) => ({
  template: template(over),
  versions,
});
const hello = { id: 'l1', kind: 'email', address: 'hello@lumennotes.example' };
const support = { id: 'l2', kind: 'email', address: 'support@lumennotes.example' };
const common = {
  get_site: { profile: { businessName: 'Lumen Notes' } },
  get_postal_address: { address: '12 Test Street\nExampleville' },
  list_lines: { items: [hello, support], nextCursor: null },
  get_events: { source: null, events: [] },
};

beforeEach(() => {
  sdk.answers = { ...common, get_template: open() };
  sdk.results = {};
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  nav.search = { id: 't1' };
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
});

/** Her words, read as words: the subject or the body, each variable a chip (SEND-15). */
const words = (label: string) => screen.getByRole('button', { name: label }).textContent;
/** A tap on her words opens them as a quiet field, found by what it hints; an empty one is open. */
const field = (label: string, hint = label) => {
  const read = screen.queryByRole('button', { name: label });
  if (read) fireEvent.click(read);
  return screen.getByPlaceholderText(hint) as HTMLInputElement;
};
const body = () => field('What it says', 'Write what it says');
/** A sentence as it reads, though its values are chips of their own. */
const said = (text: string) => screen.getAllByText((_, el) => el?.textContent === text).length > 0;
const save = () => screen.getByText('Save as a new version').closest('button') as HTMLButtonElement;

describe('Templates', () => {
  const list = () => import('./app/flows/templates/index.tsx');

  it('lists the templates by what they are for, with what each last sent and who uses it', async () => {
    sdk.answers = {
      list_templates: {
        templates: [
          template(),
          template({
            id: 't2',
            name: 'Monthly notes',
            purpose: 'newsletter',
            last: null,
            usedBy: [],
          }),
          template({ id: 't3', name: 'Receipt', purpose: 'transactional' }),
        ],
      },
    };
    const { default: Templates } = await list();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-18T12:00:00.000Z'));
    show(<Templates />);
    vi.useRealTimers();
    expect(screen.getByText('Updates')).toBeTruthy();
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.getByText('Receipts, codes and resets')).toBeTruthy();
    // One meta line each (SEND-14): what it sent, when (this year's day has no year), who uses it.
    expect(screen.getByText('14 sent · last Nov 17 · used by Welcome new people')).toBeTruthy();
    // One her product starts says so first, in place of a chip.
    expect(
      screen.getByText(
        'Your product starts it · 14 sent · last Nov 17 · used by Welcome new people',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Not sent yet · no flow uses it yet')).toBeTruthy();
    expect(screen.queryByText('Sales')).toBeNull();
    expect(sdk.asked.list_templates).toEqual({});
  });

  it('opens a template, starts one of her own, and goes back to Reaches', async () => {
    sdk.answers = { list_templates: { templates: [template()] } };
    const { default: Templates } = await list();
    show(<Templates />);
    fireEvent.click(screen.getByText('Welcome'));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/templates/t1');
    fireEvent.click(screen.getByText('Add a template'));
    expect(nav.push).toHaveBeenLastCalledWith('/flows/templates/new');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/reaches');
  });

  it('says when it cannot load, and asks again', async () => {
    sdk.failed = ['list_templates'];
    const { default: Templates } = await list();
    show(<Templates />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalled();
  });
});

describe('One template', () => {
  const page = () => import('./app/flows/templates/[id].tsx');

  it('shows the words in use, the variables with where each comes from, and the email with a sample person', async () => {
    const { default: Template } = await page();
    show(<Template />);
    expect(sdk.asked.get_template).toEqual({ params: { id: 't1' } });
    // Her words read as words: no label over them, no raw braces (SEND-15).
    expect(words('Subject')).toBe('Welcome to product');
    expect(words('What it says')).toBe('Hi first name, welcome to product.');
    expect(screen.queryByText(/[{}]/)).toBeNull();
    // Each variable says where it comes from, with its value for the sample person (C-135).
    expect(said('From the person · Dana')).toBe(true);
    expect(said('From your site profile · Lumen Notes')).toBe(true);
    // Who uses it is said under "How this email works", which opens on a tap.
    expect(screen.queryByText('Welcome new people')).toBeNull();
    fireEvent.click(screen.getByText('How this email works'));
    expect(screen.getByText('Welcome new people')).toBeTruthy();
    // Nothing changed yet: nothing to save.
    expect(save().disabled).toBe(true);
    // The email as it arrives leads, always shown, filled with a sample person (SEND-15).
    expect(screen.getByText('Welcome to Lumen Notes')).toBeTruthy();
    expect(said('Hi Dana, welcome to Lumen Notes.')).toBe(true);
    expect(screen.getByText('12 Test Street, Exampleville')).toBeTruthy();
    expect(screen.getByText('Unsubscribe or choose what you hear about')).toBeTruthy();
    // A tap on her words opens them to edit, braces and all.
    expect(field('Subject').value).toBe('Welcome to {product}');
    expect(body().value).toBe('Hi {first name}, welcome to {product}.');
    // The versions, newest first, with the one in use marked.
    expect(screen.getByText('Version 2')).toBeTruthy();
    expect(screen.getByText('In use')).toBeTruthy();
  });

  it('fills its preview from her product’s last send of it, and says whose and when (C-144)', async () => {
    const reset = version(1, 'Reset your password', 'Hi {first name}, use {reset link}.');
    sdk.answers = {
      ...sdk.answers,
      get_template: open(
        { name: 'Password reset', purpose: 'transactional', usedBy: [], current: 1 },
        [reset],
      ),
      list_product_sends: {
        items: [
          {
            id: 's1',
            personId: 'p1',
            template: { id: 't1', name: 'Password reset' },
            to: 'Tomas Rivera',
            from: 'hello@lumennotes.example',
            subject: 'Reset your password',
            body: 'Hi Tomas, use https://app.example.test/reset/1.',
            status: 'sent',
            why: '',
            balance: false,
            messageId: null,
            data: { reset_link: 'https://app.example.test/reset/1' },
            at: '2026-11-16T09:19:00.000Z',
          },
        ],
      },
    };
    const { default: Template } = await page();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-18T12:00:00.000Z'));
    show(<Template />);
    vi.useRealTimers();
    expect(sdk.asked.list_product_sends).toEqual({ query: { template: 't1', limit: 1 } });
    // Tomas's send, never the sample person, and its time as Sent says it.
    expect(said('Hi Tomas, use https://app.example.test/reset/1.')).toBe(true);
    expect(
      screen.getByText(/^Filled in from your product’s send to Tomas Rivera, Nov 1\d, .+\.$/),
    ).toBeTruthy();
    // Its value comes from her product's call, not an event.
    expect(said('From your product’s call · https://app.example.test/reset/1')).toBe(true);
  });

  it('saves her new words as the next version, and offers the way back to the one before', async () => {
    sdk.results.save_template_version = open({ current: 3 }, [v1, v2, version(3, 'Hello', 'Hi.')]);
    const { default: Template } = await page();
    show(<Template />);
    fireEvent.change(field('Subject'), { target: { value: 'Hello' } });
    fireEvent.change(body(), { target: { value: 'Hi.' } });
    // What saving does, in one caption by Save (SEND-15).
    expect(screen.getByText(/^Live for Welcome new people as soon as you save/)).toBeTruthy();
    fireEvent.click(save());
    expect(sdk.calls).toEqual([
      [
        'save_template_version',
        { params: { id: 't1' }, body: { subject: 'Hello', body: 'Hi.', fallbacks: {} } },
      ],
    ]);
    expect(screen.getByText('Saved as version 3, and live now')).toBeTruthy();
    fireEvent.click(screen.getByText('Go back to version 2'));
    expect(sdk.calls.at(-1)).toEqual([
      'use_template_version',
      { params: { id: 't1' }, body: { version: 2 } },
    ]);
  });

  it('goes back to an earlier version when she picks it', async () => {
    const { default: Template } = await page();
    show(<Template />);
    fireEvent.click(screen.getByText('Use this one'));
    expect(sdk.calls).toEqual([
      ['use_template_version', { params: { id: 't1' }, body: { version: 1 } }],
    ]);
  });

  it('holds back a save with a variable that cannot be one, and her word fills an empty one', async () => {
    sdk.results.save_template_version = open({ current: 3 }, [v1, v2, version(3, 'x', 'y')]);
    const { default: Template } = await page();
    show(<Template />);
    // Any name of letters, digits and spaces is a variable (C-135); a dash is not.
    fireEvent.change(body(), {
      target: { value: 'Hi {nick-name}, your {plan name}.' },
    });
    expect(screen.getByText('A send would be held')).toBeTruthy();
    expect(
      screen.getByText('“nick-name” is not a variable we know. Change it before you save.'),
    ).toBeTruthy();
    expect(save().disabled).toBe(true);
    fireEvent.change(body(), {
      target: { value: 'Hi {first name}, your {plan name}.' },
    });
    // Each variable has its own word for when it is empty: the one with none waits.
    // Its subject's {product}, then the body's two, in the order they are written.
    const words = screen.getAllByPlaceholderText('Nothing, so the email waits');
    expect(words).toHaveLength(3);
    fireEvent.change(words[2] as HTMLInputElement, { target: { value: 'plan' } });
    expect(save().disabled).toBe(false);
    expect(said('Hi Dana, your plan.')).toBe(true);
    fireEvent.click(save());
    expect(sdk.calls.at(-1)).toMatchObject([
      'save_template_version',
      { body: { fallbacks: { 'plan name': 'plan' } } },
    ]);
  });

  it('sends a test to herself with the words she is editing, and says where it went or why it did not', async () => {
    const { default: Template } = await page();
    show(<Template />);
    sdk.results.test_send_template = { status: 'sent', to: 'maya@lumennotes.example', text: '' };
    fireEvent.change(field('Subject'), { target: { value: 'Edited' } });
    fireEvent.click(screen.getByText('Send a test to me'));
    expect(sdk.calls).toEqual([
      [
        'test_send_template',
        {
          params: { id: 't1' },
          body: {
            subject: 'Edited',
            body: 'Hi {first name}, welcome to {product}.',
            fallbacks: {},
          },
        },
      ],
    ]);
    expect(screen.getByText('Test sent')).toBeTruthy();
    expect(screen.getByText(/maya@lumennotes\.example/)).toBeTruthy();
    // Changing her words clears it; a test that was held says why, under the words.
    sdk.results.test_send_template = {
      status: 'held',
      to: 'maya@lumennotes.example',
      text: 'It has spam signals.',
    };
    fireEvent.click(screen.getByText('Send a test to me'));
    expect(screen.queryByText('Test sent')).toBeNull();
    expect(screen.getByText(/The test was not sent: It has spam signals\./)).toBeTruthy();
    fireEvent.change(field('Subject'), { target: { value: 'Edited again' } });
    expect(screen.queryByText(/The test was not sent/)).toBeNull();
  });

  it('lets her pick the address it goes from while no flow decides it, and says which it uses', async () => {
    sdk.answers = {
      ...common,
      get_template: open({ usedBy: [], lineId: 'l2' }),
    };
    const { default: Template } = await page();
    show(<Template />);
    expect(
      screen.getByText('No flow uses it yet, so saving changes nothing scheduled.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('hello@lumennotes.example'));
    expect(sdk.calls).toEqual([
      ['update_template', { params: { id: 't1' }, body: { lineId: 'l1' } }],
    ]);
    // A flow that uses it decides the address, so there is no picker.
    sdk.answers = { ...common, get_template: open() };
    sdk.calls = [];
  });

  it('says who gets a transactional email, whether her product is connected, and what it costs', async () => {
    sdk.answers = {
      ...common,
      get_template: open({ purpose: 'transactional', name: 'Receipt' }),
      get_events: {
        source: {
          id: 's1',
          name: 'Lumen Notes',
          hint: 'k7Qm',
          createdAt: '2026-11-10T10:00:00.000Z',
        },
        events: [
          {
            id: 'e1',
            name: 'order_paid',
            who: null,
            said: null,
            test: false,
            origin: 'product',
            at: new Date(Date.now() - 6 * 60_000).toISOString(),
            email: null,
            properties: {},
          },
        ],
      },
    };
    const { default: Template } = await page();
    show(<Template />);
    fireEvent.click(screen.getByText('How this email works'));
    // Said under the row that opens, and again in its own row.
    expect(
      screen.getAllByText('The person your product tells us about, when it starts this email'),
    ).toHaveLength(2);
    expect(screen.getByText('Connected. It last told us something 6 minutes ago.')).toBeTruthy();
    expect(screen.getByText(/^A fraction of a cent for each email/)).toBeTruthy();
    // A saved receipt carries a link to preferences, not an unsubscribe.
    expect(screen.getByText('Choose what you hear about')).toBeTruthy();
    expect(screen.queryByText('Unsubscribe or choose what you hear about')).toBeNull();
  });

  it('says when her product is not connected, or has not told us anything yet', async () => {
    sdk.answers = { ...common, get_template: open({ purpose: 'transactional' }) };
    const { default: Template } = await page();
    const first = show(<Template />);
    expect(
      screen.getByText('Not connected. Nothing goes out until your product starts telling us.'),
    ).toBeTruthy();
    first.unmount();
    sdk.answers = {
      ...common,
      get_template: open({ purpose: 'transactional' }),
      get_events: {
        source: { id: 's1', name: 'x', hint: 'k', createdAt: '2026-11-10T10:00:00.000Z' },
        events: [],
      },
    };
    show(<Template />);
    fireEvent.click(screen.getByText('How this email works'));
    expect(screen.getByText('Connected. It has not told us anything yet.')).toBeTruthy();
  });

  it('gives a reset her product sends its own call, copies it, and makes a new key that it then carries (C-137)', async () => {
    sdk.answers = {
      ...common,
      get_template: {
        ...open({ purpose: 'transactional', name: 'Password reset', usedBy: [] }),
        sent: {
          product: { at: '2026-11-17T16:20:00.000Z', count: 3, to: 'Tomas Rivera' },
          flows: [],
        },
      },
    };
    sdk.results = {
      revoke_event_source: { revoked: true },
      create_event_source: { key: 'rn_0123456789abcdefk7Qm' },
    };
    const { default: Template } = await page();
    show(<Template />);
    expect(screen.getByText('Send from your product')).toBeTruthy();
    expect(screen.getByText('From your product')).toBeTruthy();
    const copy = () => {
      for (const button of screen.queryAllByText('Show the code')) fireEvent.click(button);
      fireEvent.click(screen.getByRole('button', { name: 'Copy the call' }));
    };
    copy();
    expect(copied).toHaveBeenCalledWith(expect.stringContaining('Password reset'));
    fireEvent.click(screen.getByRole('button', { name: 'Make a new key' }));
    const sure = screen.getAllByRole('button', { name: 'Make a new key' });
    fireEvent.click(sure[sure.length - 1] as HTMLElement);
    expect(sdk.calls.map(([name]) => name)).toEqual(['revoke_event_source', 'create_event_source']);
    expect(sdk.calls[1]?.[1]).toEqual({ body: { name: 'Lumen Notes app' } });
    copy();
    expect(copied).toHaveBeenLastCalledWith(expect.stringContaining('rn_0123456789abcdefk7Qm'));
  });

  it('says when it cannot load or save, and asks again', async () => {
    sdk.failed = ['get_template'];
    const { default: Template } = await page();
    show(<Template />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalled();
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('goes back to the list', async () => {
    const { default: Template } = await page();
    show(<Template />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/flows/templates');
  });

  it('is in Spanish too', async () => {
    const { default: Template } = await page();
    show(<Template />, 'es');
    expect(screen.getByText('Cómo funciona este correo')).toBeTruthy();
    expect(screen.getByText('Guardar como versión nueva')).toBeTruthy();
  });
});

describe('A new template', () => {
  const page = () => import('./app/flows/templates/new.tsx');

  it('is made by its first save, with what it is for and the address she picked, and then it opens', async () => {
    sdk.results.create_template = open({ id: 't9', current: 1 }, [v1]);
    const { default: NewTemplate } = await page();
    show(<NewTemplate />);
    expect(sdk.asked.get_template).toEqual({ params: { id: '' } });
    // Nothing to save until it has a name and words, and a test needs it saved first.
    expect((screen.getByText('Save').closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.getByText('Save it first, and then you can send a test to yourself.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('Send a test to me'));
    expect(sdk.calls).toEqual([]);
    fireEvent.change(field('Name'), { target: { value: ' Refund reply ' } });
    fireEvent.change(field('Subject'), { target: { value: 'About your refund' } });
    fireEvent.change(body(), {
      target: { value: 'Hi {first name}, it is on its way.' },
    });
    fireEvent.click(screen.getByText('Support replies'));
    fireEvent.click(screen.getByText('support@lumennotes.example'));
    fireEvent.click(screen.getByText('Save').closest('button') as HTMLButtonElement);
    expect(sdk.calls).toEqual([
      [
        'create_template',
        {
          body: {
            purpose: 'support',
            name: 'Refund reply',
            subject: 'About your refund',
            body: 'Hi {first name}, it is on its way.',
            fallbacks: {},
            lineId: 'l2',
          },
        },
      ],
    ]);
    expect(nav.replace).toHaveBeenCalledWith('/flows/templates/t9');
  });

  it('is made on the first address when she picked none, and goes back to the list', async () => {
    sdk.results.create_template = open({ id: 't8', current: 1 }, [v1]);
    const { default: NewTemplate } = await page();
    show(<NewTemplate />);
    fireEvent.change(field('Name'), { target: { value: 'Hello' } });
    fireEvent.change(body(), { target: { value: 'Hello there.' } });
    fireEvent.click(screen.getByText('Save').closest('button') as HTMLButtonElement);
    expect(sdk.calls[0]).toMatchObject([
      'create_template',
      { body: { purpose: 'updates', lineId: 'l1' } },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/flows/templates');
  });

  it('starts on an address that reaches anyone and is nobody’s own, not the newest one', async () => {
    // Newest first, as channels lists them: a shared address writes only to its owner until a domain is
    // ready (Q7), and Maya's own address needs her yes; hello is on a ready domain.
    const line = (id: string, address: string, over: object) => ({
      id,
      kind: 'email',
      address,
      status: 'active',
      personal: false,
      ready: true,
      ...over,
    });
    sdk.answers = {
      ...common,
      list_lines: {
        items: [
          line('l3', 'lumen-notes@mail.reach.example', { ready: false }),
          line('l4', 'maya@lumennotes.example', { personal: true }),
          line('l1', 'hello@lumennotes.example', {}),
        ],
        nextCursor: null,
      },
    };
    sdk.results.create_template = open({ id: 't7', current: 1 }, [v1]);
    const { default: NewTemplate } = await page();
    show(<NewTemplate />);
    fireEvent.change(field('Name'), { target: { value: 'Thanks' } });
    fireEvent.change(body(), { target: { value: 'Thank you.' } });
    fireEvent.click(screen.getByText('Save').closest('button') as HTMLButtonElement);
    expect(sdk.calls[0]).toMatchObject(['create_template', { body: { lineId: 'l1' } }]);
  });
});

// Write to anyone, forward and keep drafts (C-111): the approved views, wired to `conversations`. The
// shell and the API client are doubles; what she can write, what is kept as she types, what Send
// asks of the API after its few seconds of Undo, and where Drafts and Sent lead is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { type Size, SizeProvider } from './screens/size.tsx';
import { filled } from './test-thread.ts';

const nav = vi.hoisted(() => ({
  pathname: '/inbox/new',
  search: { view: 'for-me' } as Record<string, string>,
  push: vi.fn(),
  navigate: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  results: {} as Record<string, unknown>,
  failed: [] as string[],
  asked: [] as [string, unknown][],
  mutate: vi.fn(),
  refetch: vi.fn(),
  picked: null as { name: string; bytes: number } | null,
}));

vi.mock('expo-router', () => ({
  router: nav,
  usePathname: () => nav.pathname,
  useGlobalSearchParams: () => nav.search,
  Stack: () => <span>the stack</span>,
  Slot: () => null,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [{ id: 'a1', displayId: 'W-1', role: 'owner', isPrimary: true }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean },
  ) => {
    const on = options?.enabled !== false;
    if (on) sdk.asked.push([route.name, input]);
    const answer = sdk.answers[route.name];
    return {
      data: on
        ? filled(route.name, typeof answer === 'function' ? answer(input) : answer)
        : undefined,
      isPending: false,
      isError: false,
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutateAsync: async (input: unknown) => {
      sdk.mutate(route.name, input);
      if (sdk.failed.includes(route.name)) throw new Error('The server said no.');
      return sdk.results[route.name];
    },
  }),
}));
vi.mock('./shell.ts', () => ({
  PrototypeFonts: ({ children }: { children: ReactNode }) => children,
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('./fonts.ts', () => ({ useThemeFonts: () => true }));
vi.mock('./screens/write-pick.ts', () => ({ pickAnyFile: async () => sdk.picked }));
// Send waits a few seconds for Undo, and a draft is kept a moment after she stops typing: here, a blink.
vi.mock('./screens/write-delays.ts', () => ({ UNDO_MS: 60, SAVE_MS: 5 }));

/** More than Send's wait, so what it was waiting for has happened. */
const UNDO_MS = 200;

const maya = { userId: 'u1', name: 'Maya Ortiz', role: 'owner' };
const sam = { userId: 'u2', name: 'Sam Okafor', role: 'teammate' };
const at = (hour: number) => `2026-11-20T${String(hour).padStart(2, '0')}:00:00.000Z`;
const dana = {
  id: 'p1',
  name: 'Dana Whitfield',
  email: 'dana@harbor.example',
  tags: [],
  consent: 'agreed',
};
const line = (over: object = {}) => ({
  id: 'line-hello',
  kind: 'email',
  address: 'hello@lumennotes.example',
  capabilities: 'texts',
  status: 'active',
  personal: false,
  ownerId: null,
  ...over,
});
const kept = (over: object = {}) => ({
  id: 'draft-1',
  authorId: 'u1',
  threadId: null,
  forwardOf: null,
  lineId: 'line-hello',
  to: [{ address: 'dana@harbor.example', personId: 'p1', name: 'Dana Whitfield' }],
  cc: [],
  bcc: [],
  subject: 'Our update',
  body: 'Here is where we are.',
  files: [],
  startedOn: 'phone',
  sendAt: null,
  remindAt: null,
  updatedAt: at(12),
  ...over,
});
const thread = {
  id: 'wen',
  lineId: 'line-hello',
  lineAddress: 'hello@lumennotes.example',
  peer: 'wen@vendor.example',
  personId: 'p2',
  name: 'Wen Zhao',
  status: 'open',
  snoozedUntil: null,
  holder: null,
  last: { body: 'The contract', direction: 'in', at: at(13) },
  spam: false,
  showImages: false,
  forwardedFrom: null,
  createdAt: at(12),
};
const item = (id: string, over: object = {}) => ({
  id,
  threadId: 'wen',
  kind: 'message',
  direction: 'in',
  body: 'The contract',
  hidden: false,
  reference: null,
  authorId: null,
  mail: null,
  at: at(13),
  ...over,
});

function show(ui: ReactNode, size: Size, locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale, pseudo: true });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const tap = (words: string) => fireEvent.click(screen.getByText(words));
/** A quiet glyph on the newest mail block's head (Reply all, Forward), named by its label. */
const press = (label: string) => fireEvent.click(screen.getByLabelText(label));
/** The "+" on a composer: an icon button, named by its label. */
const addFile = () => fireEvent.click(screen.getByLabelText('Add a file'));
const inbox = async (size: Size = 'desktop', locale: 'en' | 'es' | 'en-XA' = 'en') => {
  const { default: Layout } = await import('./app/inbox/_layout.tsx');
  return show(<Layout />, size, locale);
};
const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
const later = (ms: number) =>
  act(async () => {
    await new Promise((done) => setTimeout(done, ms));
  });

/** A suggestion tapped: the button, not the face inside it. */
const pick = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

/** She picks Dana from what "To" suggests, and writes. */
async function writeToDana() {
  type('A name or an email address', 'dan');
  pick('Dana Whitfield');
  type('Subject', 'Our update');
  type('Write your email', 'Here is where we are.');
}

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
  nav.pathname = '/inbox/new';
  nav.search = { view: 'for-me' };
  sdk.answers = {
    list_rights: { actions: [], roles: [], parts: [], people: [maya, sam] },
    list: { items: [], nextCursor: null },
    list_lines: { items: [line()], nextCursor: null },
    list_drafts: { items: [], nextCursor: null },
    list_sent: { items: [], nextCursor: null },
    audience: { items: [dana], nextCursor: null, total: 1 },
    get_person: { person: { consent: [] } },
    search: { items: [], nextCursor: null },
  };
  sdk.results = {
    write: { sent: true, why: null, asking: [], left: [], threadIds: ['t1'] },
    save_draft: {},
    delete_draft: { deleted: true },
  };
  sdk.failed = [];
  sdk.asked = [];
  sdk.picked = null;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('a new email', () => {
  it('opens from the address, from her first address, with nobody on it and Send waiting', async () => {
    await inbox();
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('Add who it goes to.')).toBeTruthy();
    // Send later waits for what works; "Remind me if no reply" is offered (C-116).
    expect(screen.queryByText('Send later')).toBeNull();
    expect(screen.getByLabelText('Remind me if no reply')).toBeTruthy();
  });

  it('keeps the draft as she types, a moment after she stops', async () => {
    await inbox();
    await writeToDana();
    expect(sdk.mutate).not.toHaveBeenCalledWith('save_draft', expect.anything());
    await later(700);
    const [, saved] = sdk.mutate.mock.calls.find(([name]) => name === 'save_draft') ?? [];
    expect(saved).toMatchObject({
      params: { id: expect.any(String) },
      body: {
        to: [{ address: 'dana@harbor.example', personId: 'p1', name: 'Dana Whitfield' }],
        subject: 'Our update',
        body: 'Here is where we are.',
        startedOn: 'computer',
      },
    });
  });

  it('sends after a few seconds, through the gate as one-to-one mail, and the draft goes with it', async () => {
    await inbox();
    await writeToDana();
    tap('Send');
    expect(nav.back).toHaveBeenCalled();
    expect(sdk.mutate).not.toHaveBeenCalledWith('write', expect.anything());
    await later(UNDO_MS);
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({
      body: {
        lineId: 'line-hello',
        to: [{ address: 'dana@harbor.example', personId: 'p1' }],
        cc: [],
        bcc: [],
        subject: 'Our update',
        body: 'Here is where we are.',
        files: [],
        stopOk: false,
        draftId: expect.any(String),
      },
    });
  });

  it('says an address nobody has makes a person, kind New, and takes Cc and Bcc', async () => {
    await inbox();
    type('A name or an email address', 'new.face@example.com');
    fireEvent.click(screen.getByLabelText('new.face@example.com, New to People'));
    tap('Cc and Bcc');
    fireEvent.click(screen.getByLabelText('Cc'));
    type('A name or an email address', 'dan');
    pick('Dana Whitfield');
    type('Write your email', 'Hello');
    tap('Send');
    expect(screen.getByText('Sent. new.face@example.com is in People now, as New.')).toBeTruthy();
    await later(UNDO_MS);
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({
      body: {
        to: [{ address: 'new.face@example.com', personId: null }],
        cc: [{ address: 'dana@harbor.example', personId: 'p1' }],
      },
    });
  });

  it('takes Send back with Undo: nothing goes, and the email is there again', async () => {
    await inbox();
    await writeToDana();
    tap('Send');
    expect(screen.getByText('Sent to Dana Whitfield.')).toBeTruthy();
    tap('Undo');
    await later(UNDO_MS);
    expect(sdk.mutate).not.toHaveBeenCalledWith('write', expect.anything());
    expect(nav.push).toHaveBeenCalledWith('/inbox/new');
    expect(screen.getByDisplayValue('Here is where we are.')).toBeTruthy();
  });

  it('gives her the email back, with the reason, when the gate holds it', async () => {
    sdk.results.write = {
      sent: false,
      why: 'Waiting for money.',
      asking: [],
      left: [],
      threadIds: [],
    };
    await inbox();
    await writeToDana();
    tap('Send');
    await later(UNDO_MS);
    await waitFor(() => expect(screen.getByText('Not sent. Waiting for money.')).toBeTruthy());
    expect(screen.getByDisplayValue('Here is where we are.')).toBeTruthy();
  });

  it("says the server's refusal, and keeps what she wrote, when sending fails", async () => {
    sdk.failed = ['write'];
    await inbox();
    await writeToDana();
    tap('Send');
    await later(UNDO_MS);
    await waitFor(() => expect(screen.getByText('Not sent. The server said no.')).toBeTruthy());
    expect(screen.getByDisplayValue('Here is where we are.')).toBeTruthy();
  });

  it('asks before it goes to someone who asked us to stop, and sends only when she says to', async () => {
    sdk.answers.audience = {
      items: [{ ...dana, consent: 'stopped' }],
      nextCursor: null,
      total: 1,
    };
    await inbox();
    await writeToDana();
    expect(screen.getAllByText(/Dana Whitfield asked us not to email them/).length).toBeGreaterThan(
      0,
    );
    tap('Send');
    expect(screen.getByText('Send to Dana Whitfield anyway?')).toBeTruthy();
    // Not sending keeps her words, and says so, as the second-reply ask does (INBOX-24).
    tap('Keep as a draft');
    expect(screen.queryByText('Send to Dana Whitfield anyway?')).toBeNull();
    tap('Send');
    tap('Send anyway');
    await later(UNDO_MS);
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({ body: { stopOk: true } });
  });

  it('asks again when the server says someone asked to stop, and never sends until she says to', async () => {
    sdk.results.write = {
      sent: false,
      why: null,
      asking: ['dana@harbor.example'],
      left: [],
      threadIds: [],
    };
    await inbox();
    await writeToDana();
    tap('Send');
    await later(UNDO_MS);
    await waitFor(() => expect(screen.getByText('Send to Dana Whitfield anyway?')).toBeTruthy());
  });

  it('adds a file from her device, says when it is too big, and takes it off', async () => {
    sdk.picked = { name: 'Deck.pdf', bytes: 3 * 1024 * 1024 };
    await inbox();
    await writeToDana();
    addFile();
    await waitFor(() => expect(screen.getByText('Deck.pdf')).toBeTruthy());
    sdk.picked = { name: 'Film.mov', bytes: 30 * 1024 * 1024 };
    addFile();
    await waitFor(() =>
      expect(
        screen.getByText('A file is too big to send. Remove it to send the rest.'),
      ).toBeTruthy(),
    );
    fireEvent.click(screen.getByLabelText('Remove Film.mov'));
    expect(screen.queryByText('Film.mov')).toBeNull();
    // She cancels the chooser: nothing is added.
    sdk.picked = null;
    addFile();
    await later(20);
    expect(screen.queryByText('Film.mov')).toBeNull();
  });

  it('sends from her own address first, and from another when she picks it', async () => {
    sdk.answers.list_lines = {
      items: [
        line(),
        line({
          id: 'line-maya',
          address: 'maya@lumennotes.example',
          personal: true,
          ownerId: 'u1',
        }),
        // Not hers to send from: another's own address, a line that only receives.
        line({ id: 'line-sam', address: 'sam@lumennotes.example', personal: true, ownerId: 'u2' }),
        line({ id: 'line-in', address: 'in@lumennotes.example', capabilities: 'receive_only' }),
      ],
      nextCursor: null,
    };
    await inbox();
    expect(screen.getByText('maya@lumennotes.example')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('From maya@lumennotes.example'));
    expect(screen.queryByText('sam@lumennotes.example')).toBeNull();
    expect(screen.queryByText('in@lumennotes.example')).toBeNull();
    tap('hello@lumennotes.example');
    expect(screen.getByLabelText('From hello@lumennotes.example')).toBeTruthy();
    await writeToDana();
    tap('Send');
    await later(UNDO_MS);
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({ body: { lineId: 'line-hello' } });
  });

  it('takes someone off the line again, and sends nothing while no one is on it', async () => {
    await inbox();
    await writeToDana();
    fireEvent.click(screen.getByLabelText('Remove Dana Whitfield'));
    expect(screen.getByText('Add who it goes to.')).toBeTruthy();
    tap('Send');
    await later(UNDO_MS);
    expect(sdk.mutate).not.toHaveBeenCalledWith('write', expect.anything());
  });

  it('keeps what she wrote when she leaves for another place, with nothing more to say', async () => {
    const view = await inbox();
    await writeToDana();
    nav.pathname = '/inbox/drafts';
    const { default: Layout } = await import('./app/inbox/_layout.tsx');
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en', pseudo: true });
    view.rerender(
      <I18nProvider translator={translator}>
        <SizeProvider size="desktop">
          <Layout />
        </SizeProvider>
      </I18nProvider>,
    );
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('save_draft', expect.anything()));
    expect(screen.queryByPlaceholderText('Write your email')).toBeNull();
  });

  it('keeps the draft on Close, and lets go of an empty one', async () => {
    await inbox();
    fireEvent.click(screen.getByLabelText('Close. Your draft is kept.'));
    expect(nav.back).toHaveBeenCalled();
    expect(screen.queryByText('Kept in Drafts.')).toBeNull();
    cleanup();
    await inbox();
    await writeToDana();
    fireEvent.click(screen.getByLabelText('Close. Your draft is kept.'));
    await waitFor(() => expect(screen.getByText('Kept in Drafts.')).toBeTruthy());
    expect(sdk.mutate).toHaveBeenCalledWith('save_draft', expect.anything());
  });

  it('is over the section on a phone, in Spanish and in the pseudo-language', async () => {
    const first = await inbox('phone', 'es');
    expect(screen.getByText('Nuevo correo')).toBeTruthy();
    first.unmount();
    await inbox('phone', 'en-XA');
    expect(screen.queryByText('New email')).toBeNull();
  });

  it('says it is offline when the draft cannot be kept, and goes on', async () => {
    sdk.failed = ['save_draft'];
    await inbox();
    await writeToDana();
    await later(700);
    await waitFor(() =>
      expect(
        screen.getByText(
          "You're offline. It's kept in Drafts, and you can send it when you're back.",
        ),
      ).toBeTruthy(),
    );
  });
});

describe('Drafts and Sent', () => {
  it('lists what she started with where, opens one in the composer, and counts them', async () => {
    nav.pathname = '/inbox/drafts';
    sdk.answers.list_drafts = {
      items: [kept(), kept({ id: 'draft-2', to: [], subject: '', body: 'Later', sendAt: at(20) })],
      nextCursor: null,
    };
    await inbox('desktop');
    expect(screen.getByText('Our update')).toBeTruthy();
    expect(screen.getByText('No one yet')).toBeTruthy();
    expect(screen.getAllByText(/Started on your phone\./).length).toBeGreaterThan(0);
    tap('Dana Whitfield');
    expect(nav.push).toHaveBeenCalledWith('/inbox/new');
    expect(screen.getByDisplayValue('Here is where we are.')).toBeTruthy();
  });

  it('lists what the team sent, with who sent it and as whom, and opens its conversation', async () => {
    nav.pathname = '/inbox/sent';
    sdk.answers.list_lines = {
      items: [
        line({
          id: 'line-maya',
          address: 'maya@lumennotes.example',
          personal: true,
          ownerId: 'u1',
        }),
      ],
      nextCursor: null,
    };
    sdk.answers.list_sent = {
      items: [
        {
          id: 'i1',
          threadId: 'wen',
          lineId: 'line-maya',
          lineAddress: 'maya@lumennotes.example',
          peer: 'wen@vendor.example',
          name: 'Wen Zhao',
          subject: 'The contract',
          body: 'Attached.',
          authorId: 'u2',
          cc: [],
          at: at(12),
        },
        {
          id: 'i2',
          threadId: 'dana',
          lineId: 'line-maya',
          lineAddress: 'maya@lumennotes.example',
          peer: 'dana@harbor.example',
          name: null,
          subject: null,
          body: 'Hello',
          authorId: 'u1',
          cc: [],
          at: at(11),
        },
      ],
      nextCursor: null,
    };
    await inbox('desktop');
    expect(screen.getByText('The contract')).toBeTruthy();
    expect(screen.getByText(/Sam/)).toBeTruthy();
    tap('Wen Zhao');
    expect(nav.push).toHaveBeenCalledWith('/inbox/wen?view=sent');
    expect(sdk.asked.some(([name]) => name === 'list_sent')).toBe(true);
  });

  it('lists what her product sent among the team’s, and opens it with no Reply box (C-137)', async () => {
    nav.pathname = '/inbox/sent';
    const reset = {
      id: '0b6a1f0e-0000-4000-8000-000000000001',
      personId: '0b6a1f0e-0000-4000-8000-0000000000aa',
      template: { id: '0b6a1f0e-0000-4000-8000-0000000000bb', name: 'Password reset' },
      to: 'Tomas Rivera',
      from: 'hello@lumennotes.example',
      subject: 'Reset your password',
      body: 'Hi Tomas, here is your link.',
      status: 'sent',
      why: '',
      balance: false,
      messageId: null,
      at: at(10),
    };
    sdk.answers.list_product_sends = { items: [reset] };
    const first = await inbox('desktop');
    expect(screen.getByText('Reset your password')).toBeTruthy();
    expect(screen.getByText('From your product · Password reset')).toBeTruthy();
    tap('Tomas Rivera');
    expect(nav.push).toHaveBeenCalledWith(`/inbox/product-${reset.id}?view=sent`);
    first.unmount();
    nav.pathname = `/inbox/product-${reset.id}`;
    nav.search = { view: 'sent' };
    await inbox('desktop');
    expect(screen.getAllByText('Hi Tomas, here is your link.').length).toBeGreaterThan(0);
    // The thread's head names the line, so its entry names only the template (C-144).
    expect(screen.getAllByText('From your product · Password reset').length).toBeGreaterThan(0);
    expect(screen.queryByPlaceholderText(/Reply to/)).toBeNull();
    // It is no conversation: nothing asks `conversations` for it.
    expect(sdk.asked.some(([name]) => name === 'get_thread')).toBe(false);
  });

  describe('Sent by whom, and how Sent opens (C-144)', () => {
    const teams = {
      id: 'i1',
      threadId: 'wen',
      lineId: 'line-hello',
      lineAddress: 'hello@lumennotes.example',
      peer: 'wen@vendor.example',
      name: 'Wen Zhao',
      subject: 'The contract',
      body: 'Attached.',
      authorId: 'u1',
      cc: [],
      at: at(12),
    };
    const products = {
      id: '0b6a1f0e-0000-4000-8000-000000000002',
      personId: null,
      template: { id: '0b6a1f0e-0000-4000-8000-0000000000bb', name: 'Password reset' },
      to: 'Tomas Rivera',
      from: 'hello@lumennotes.example',
      subject: 'Reset your password',
      body: 'Hi Tomas, here is your link.',
      status: 'sent',
      why: '',
      balance: false,
      messageId: null,
      at: at(10),
    };
    /** The chip, "Sent by" then what it shows ("Sent by: Your team"); and one of its menu's choices. */
    const chip = (shows: string) =>
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Sent by.*${shows}`) }));
    const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
    beforeEach(() => {
      nav.pathname = '/inbox/sent';
      nav.search = {};
      sdk.answers.list_sent = { items: [teams], nextCursor: null };
      sdk.answers.list_product_sends = { items: [products] };
    });

    it('holds everything sent, and shows only her team’s or her product’s', async () => {
      sdk.answers.get_sent_view = { opensOn: null };
      await inbox('desktop');
      expect(screen.getByText('The contract')).toBeTruthy();
      expect(screen.getByText('Reset your password')).toBeTruthy();
      chip('');
      choose('Your product');
      expect(screen.queryByText('The contract')).toBeNull();
      expect(screen.getByText('Reset your password')).toBeTruthy();
      chip('Your product');
      choose('Your team');
      expect(screen.getByText('The contract')).toBeTruthy();
      expect(screen.queryByText('Reset your password')).toBeNull();
    });

    it('opens on the default she kept, and keeps or forgets it from the menu’s last row', async () => {
      sdk.answers.get_sent_view = { opensOn: 'team' };
      await inbox('desktop');
      expect(screen.getByText('The contract')).toBeTruthy();
      expect(screen.queryByText('Reset your password')).toBeNull();
      chip('Your team');
      // Checked: Sent opens this way. Unchecking makes Sent open on everything again.
      const row = () => screen.getByRole('checkbox', { name: 'Open Sent like this each time' });
      expect(row().getAttribute('aria-checked')).toBe('true');
      fireEvent.click(row());
      expect(sdk.mutate).toHaveBeenCalledWith('set_sent_view', { body: { opensOn: null } });
      expect(row().getAttribute('aria-checked')).toBe('false');
      choose('Your product');
      chip('Your product');
      fireEvent.click(row());
      expect(sdk.mutate).toHaveBeenCalledWith('set_sent_view', { body: { opensOn: 'product' } });
    });

    it('offers no filter while Sent holds only one kind', async () => {
      sdk.answers.get_sent_view = { opensOn: null };
      sdk.answers.list_product_sends = { items: [] };
      await inbox('desktop');
      expect(screen.getByText('The contract')).toBeTruthy();
      expect(screen.queryByText('Sent by')).toBeNull();
    });
  });
});

describe('a conversation: reply all, forward and who is replying', () => {
  const open = (...items: object[]) => {
    sdk.answers.get_thread = { thread, items, answers: null, replying: [] };
  };
  beforeEach(() => {
    nav.pathname = '/inbox/wen';
  });

  it('says another member is replying, and where a forward came from', async () => {
    sdk.answers.get_thread = (input: { params: { id: string } }) =>
      input.params.id === 'first'
        ? {
            thread: { ...thread, id: 'first' },
            items: [item('f1', { subject: 'The contract', direction: 'out' })],
            answers: null,
            replying: [],
          }
        : {
            thread: { ...thread, forwardedFrom: 'first' },
            items: [item('m1', { body: 'Here it is' })],
            answers: null,
            replying: ['u2'],
          };
    await inbox();
    expect(screen.getByText(/Sam/)).toBeTruthy();
    tap('The contract');
    expect(nav.push).toHaveBeenCalledWith('/inbox/first?view=for-me');
  });

  it('replies to everyone on the newest email, by Reply all, through write', async () => {
    open(
      item('m1', {
        direction: 'out',
        subject: 'Contract',
        cc: ['legal@vendor.example'],
        body: 'Please review.',
      }),
    );
    sdk.results.write = { sent: true, why: null, asking: [], left: [], threadIds: ['wen'] };
    await inbox();
    press('Reply all');
    type('Reply to Wen…', 'Looks good.');
    tap('Send');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('write', expect.anything()));
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({
      body: {
        lineId: 'line-hello',
        to: [{ address: 'wen@vendor.example', personId: 'p2', name: 'Wen Zhao' }],
        cc: [{ address: 'legal@vendor.example' }],
        subject: 'Re: Contract',
        body: 'Looks good.',
        threadId: 'wen',
      },
    });
    expect(sdk.mutate).not.toHaveBeenCalledWith('reply', expect.anything());
  });

  it('sends a plain reply through reply, and lets Reply all be taken off again', async () => {
    open(item('m1', { direction: 'out', subject: 'Contract', cc: ['legal@vendor.example'] }));
    sdk.results.reply = { sent: true, why: null, item: null };
    await inbox();
    press('Reply all');
    press('Reply to the sender only');
    type('Reply to Wen…', 'Thanks.');
    tap('Send');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('reply', expect.anything()));
  });

  it('forwards the newest email, with its files, as a new email from the address it came to', async () => {
    open(
      item('m1', {
        subject: 'Contract',
        mail: {
          blocks: [],
          files: [{ id: 'f1', name: 'Contract.pdf', kind: 'pdf', bytes: 250_000 }],
        },
      }),
    );
    await inbox();
    press('Forward');
    expect(nav.push).toHaveBeenCalledWith('/inbox/new');
    expect(screen.getByText('Forward')).toBeTruthy();
    expect(screen.getByDisplayValue('Fwd: Contract')).toBeTruthy();
    expect(screen.getByText('Contract.pdf')).toBeTruthy();
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
  });

  it('shows who a team email was copied to, and as whom a teammate sent it', async () => {
    sdk.answers.list_lines = {
      items: [line({ personal: true, ownerId: 'u1' })],
      nextCursor: null,
    };
    open(
      item('m1', {
        direction: 'out',
        authorId: 'u2',
        cc: ['legal@vendor.example'],
        body: 'See you.',
      }),
    );
    await inbox();
    expect(screen.getByText(/legal@vendor.example/)).toBeTruthy();
  });

  it('copies someone on a reply from the sheet, and sends it through write', async () => {
    open(item('m1'));
    await inbox();
    fireEvent.click(screen.getByLabelText('Cc and Bcc'));
    type('A name or an email address', 'dan');
    pick('Dana Whitfield');
    type('Reply to Wen…', 'With Dana.');
    tap('Send');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('write', expect.anything()));
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({ body: { cc: [{ address: 'dana@harbor.example' }], subject: '' } });
  });

  it('puts Bcc on a reply, and takes a name off again', async () => {
    open(item('m1'));
    await inbox();
    fireEvent.click(screen.getByLabelText('Cc and Bcc'));
    fireEvent.click(screen.getByLabelText('Bcc'));
    type('A name or an email address', 'dan');
    pick('Dana Whitfield');
    expect(screen.getByLabelText('Remove Dana Whitfield')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Remove Dana Whitfield'));
    expect(screen.queryByLabelText('Remove Dana Whitfield')).toBeNull();
    type('A name or an email address', 'dan');
    pick('Dana Whitfield');
    type('Reply to Wen…', 'Quietly.');
    tap('Send');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('write', expect.anything()));
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({ body: { bcc: [{ address: 'dana@harbor.example' }], cc: [] } });
  });

  it('takes a file off a reply', async () => {
    open(item('m1'));
    sdk.picked = { name: 'Notes.txt', bytes: 2000 };
    await inbox();
    addFile();
    await waitFor(() => expect(screen.getByText('Notes.txt')).toBeTruthy());
    fireEvent.click(screen.getByLabelText('Remove Notes.txt'));
    expect(screen.queryByText('Notes.txt')).toBeNull();
  });

  it('attaches a file to a reply and sends it through write', async () => {
    open(item('m1'));
    sdk.picked = { name: 'Notes.txt', bytes: 2000 };
    await inbox();
    addFile();
    await waitFor(() => expect(screen.getByText('Notes.txt')).toBeTruthy());
    type('Reply to Wen…', 'Attached.');
    tap('Send');
    await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('write', expect.anything()));
    const [, sent] = sdk.mutate.mock.calls.find(([name]) => name === 'write') ?? [];
    expect(sent).toMatchObject({ body: { files: [{ name: 'Notes.txt', bytes: 2000 }] } });
  });
});

// "Remind me if no reply" (C-116): only `Date` is frozen (a Friday morning), and every time is built
// from the calendar in the machine's own zone, so no test here changes with the day it runs.
describe('remind me if no reply', () => {
  const FRIDAY = new Date(2026, 10, 20, 10, 0, 0);
  const at8 = (month: number, day: number) => new Date(2026, month, day, 8, 0, 0).toISOString();
  const sentOf = (route: string) =>
    (sdk.mutate.mock.calls.find(([name]) => name === route) ?? [])[1] as { body: object };
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FRIDAY);
  });
  afterEach(() => vi.useRealTimers());
  /** The bell on a composer (its sheet has the same words), and the quiet line once a day is picked. */
  const bell = () =>
    fireEvent.click(screen.getAllByRole('button', { name: 'Remind me if no reply' })[0] as Element);
  const NOTE = /^If there's no reply by \p{Lu}/u;

  it('sets it on a new email: a quick choice, the day said, and it goes with Send', async () => {
    await inbox();
    await writeToDana();
    bell();
    // It only reminds her, and says so.
    expect(screen.getAllByText(/we never write to Dana for you/).length).toBe(1);
    tap('In 3 days');
    expect(screen.getByText(/If there's no reply by Monday/)).toBeTruthy();
    tap('Send');
    await later(UNDO_MS);
    expect(sentOf('write')).toMatchObject({ body: { remindAt: at8(10, 23) } });
  });

  it('picks a date from the next days, changes its mind, and sends none', async () => {
    await inbox();
    await writeToDana();
    bell();
    tap('On a date');
    tap('Thu, Nov 26');
    expect(screen.getByText(/If there's no reply by Thursday/)).toBeTruthy();
    bell();
    tap('No reminder');
    expect(screen.queryByText(NOTE)).toBeNull();
    tap('Send');
    await later(UNDO_MS);
    expect(sentOf('write')).toMatchObject({ body: { remindAt: null } });
  });

  it('keeps it in the draft, and opens a draft with its reminder; one that went by is let go', async () => {
    await inbox();
    await writeToDana();
    bell();
    tap('In a week');
    await later(700);
    const saves = sdk.mutate.mock.calls.filter(([name]) => name === 'save_draft');
    expect(saves.at(-1)?.[1]).toMatchObject({ body: { remindAt: at8(10, 27) } });
    cleanup();

    nav.pathname = '/inbox/drafts';
    sdk.answers.list_drafts = {
      items: [kept({ remindAt: '2026-12-01T08:00:00.000Z' })],
      nextCursor: null,
    };
    await inbox('desktop');
    tap('Dana Whitfield');
    expect(screen.getByText(NOTE)).toBeTruthy();
    cleanup();

    sdk.answers.list_drafts = {
      items: [kept({ remindAt: '2026-11-01T08:00:00.000Z' })],
      nextCursor: null,
    };
    await inbox('desktop');
    tap('Dana Whitfield');
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  describe('on a conversation', () => {
    beforeEach(() => {
      nav.pathname = '/inbox/wen';
      sdk.answers.get_thread = { thread, items: [item('m1')], answers: null, replying: [] };
      sdk.results.reply = { sent: true, why: null, item: null };
      sdk.results.cancel_reminder = { cancelled: true };
    });

    it('sends a reply with its reminder, and a later reply starts with none', async () => {
      await inbox();
      bell();
      tap('In 1 day');
      expect(screen.getByText(/If there's no reply by Tomorrow/)).toBeTruthy();
      type('Reply to Wen…', 'Following up.');
      tap('Send');
      await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('reply', expect.anything()));
      expect(sentOf('reply')).toMatchObject({
        body: { text: 'Following up.', remindAt: at8(10, 21) },
      });
      await waitFor(() => expect(screen.queryByText(NOTE)).toBeNull());
      type('Reply to Wen…', 'Thanks.');
      tap('Send');
      const replies = () => sdk.mutate.mock.calls.filter(([name]) => name === 'reply');
      await waitFor(() => expect(replies()).toHaveLength(2));
      expect(replies().at(-1)?.[1]).toMatchObject({ body: { text: 'Thanks.', remindAt: null } });
    });

    it('sends the reminder with a reply that goes through write, too', async () => {
      sdk.answers.get_thread = {
        thread,
        items: [
          item('m1', { direction: 'out', subject: 'Contract', cc: ['legal@vendor.example'] }),
        ],
        answers: null,
        replying: [],
      };
      sdk.results.write = { sent: true, why: null, asking: [], left: [], threadIds: ['wen'] };
      await inbox();
      press('Reply all');
      bell();
      tap('In a week');
      type('Reply to Wen…', 'Looks good.');
      tap('Send');
      await waitFor(() => expect(sdk.mutate).toHaveBeenCalledWith('write', expect.anything()));
      expect(sentOf('write')).toMatchObject({ body: { remindAt: at8(10, 27), threadId: 'wen' } });
    });

    it('offers no reminder on a note', async () => {
      await inbox();
      expect(screen.getAllByRole('button', { name: 'Remind me if no reply' })).toHaveLength(1);
      tap('Note');
      expect(screen.queryAllByRole('button', { name: 'Remind me if no reply' })).toHaveLength(0);
    });

    it('says no reply since the day, then Done or "Remind me again", never a cancel', async () => {
      sdk.answers.get_thread = {
        thread: { ...thread, noReplySince: new Date(2026, 10, 17, 9).toISOString() },
        items: [item('m1', { direction: 'out' })],
        answers: null,
        replying: [],
      };
      await inbox('phone');
      expect(screen.getByText('No reply since Tuesday')).toBeTruthy();
      // It came back: there is nothing left to cancel (INBOX-23).
      expect(screen.queryByText('Cancel reminder')).toBeNull();
      // "Remind me again" offers snooze's times: it comes back then.
      tap('Remind me again');
      expect(screen.getAllByText('Snooze until').length).toBeGreaterThan(0);
    });
  });

  it('says in For me which conversations came back with no reply, and since when', async () => {
    nav.pathname = '/inbox';
    sdk.answers.list = {
      items: [{ ...thread, noReplySince: new Date(2026, 10, 17, 9).toISOString() }],
      nextCursor: null,
    };
    await inbox('desktop');
    expect(screen.getAllByText(/No reply since Tuesday/).length).toBeGreaterThan(0);
  });

  it('is said in Spanish', async () => {
    nav.pathname = '/inbox/wen';
    sdk.answers.get_thread = {
      thread: { ...thread, noReplySince: new Date(2026, 10, 17, 9).toISOString() },
      items: [item('m1', { direction: 'out' })],
      answers: null,
      replying: [],
    };
    await inbox('desktop', 'es');
    expect(screen.getByText('Sin respuesta desde el martes')).toBeTruthy();
    expect(screen.getByText('Recordármelo de nuevo')).toBeTruthy();
  });
});

// Keep using Gmail or Outlook (C-099): /more/lines/forward wired to channels, and More › Lines with the
// choice, the forwarded line and the way back into its steps. The shell and the API client are doubles;
// what the route asks of the API, what it sends and where it goes is tested. The clock is held still.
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
  canGoBack: vi.fn(() => true),
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  /** Each read the routes made: its route's name and what it asked. */
  asked: [] as [string, unknown][],
  /** The options a read was made with, by route name: the latest one. */
  options: {} as Record<string, { refetchInterval?: (query: unknown) => unknown }>,
  loading: false,
  saving: false,
  /** The names of the routes whose call failed. */
  failed: [] as string[],
  /** A write that worked: its `onSuccess` runs. */
  succeed: false,
  mutate: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('expo-router', () => ({ router: nav }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useAccountId: () => 'a1',
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Ortiz', email: 'me@x.test' },
    accounts: [{ id: 'a1', isPrimary: true, role: 'owner' }],
  }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { refetchInterval?: (query: unknown) => unknown },
  ) => {
    sdk.asked.push([route.name, input]);
    if (options) sdk.options[route.name] = options;
    return {
      data: sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.mutate(route.name, input);
      if (sdk.succeed) options?.onSuccess?.({});
    },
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

const REACH = 'lumen-notes@send.reach.example';
const MAILBOX = 'maya.torres@gmail.example';
const CODE = '612845903';

const page = (items: unknown[]) => ({ items, nextCursor: null });
const line = (address: string, extra: object = {}) => ({
  id: address.split('@')[0],
  kind: 'email',
  address,
  capabilities: 'texts',
  purpose: 'sales',
  ownerId: 'u1',
  hours: null,
  privateCodes: false,
  status: 'active',
  personal: false,
  signAs: 'person',
  forwardedFrom: null,
  forwardedVia: null,
  ...extra,
});
const domain = (status = 'ready') => ({
  id: 'd1',
  name: 'lumennotes.example',
  status,
  checkedAt: null,
  records: [],
});
/** What the API says forwarding stands at. */
const forwarding = (over: object = {}) => {
  sdk.answers.get_forwarding = {
    forwarding: { reach: REACH, code: null, test: 'none', kept: null, ...over },
  };
};

beforeEach(() => {
  sdk.answers = { list_domains: page([domain()]) };
  sdk.asked = [];
  sdk.options = {};
  sdk.loading = false;
  sdk.saving = false;
  sdk.failed = [];
  sdk.succeed = false;
  nav.canGoBack.mockReturnValue(true);
  forwarding();
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('/more/lines, with Gmail or Outlook to keep (C-099)', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Lines } = await import('./app/more/lines/index.tsx');
    return show(<Lines />, locale);
  };
  const maya = line('maya@lumennotes.example', { personal: true, purpose: 'founder' });
  const hello = line('hello@lumennotes.example');
  const shared = line(REACH, { purpose: 'founder' });
  const kept = { ...shared, forwardedFrom: MAILBOX, forwardedVia: 'gmail' };
  const give = (lines: object[]) => {
    sdk.answers.list_lines = page(lines);
  };

  it('asks which first: her domain, or her Gmail or Outlook, which opens its three steps', async () => {
    give([hello, maya, shared]);
    await open();
    fireEvent.click(screen.getByText('Add an address'));
    expect(screen.getByText('What would you like to add?')).toBeTruthy();
    fireEvent.click(screen.getByText('Keep using Gmail or Outlook'));
    expect(nav.push).toHaveBeenCalledWith('/more/lines/forward');
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('shows the forwarded line as her mailbox, after the others, and opens its steps again', async () => {
    give([kept, hello, maya]);
    await open();
    const text = document.body.textContent ?? '';
    expect(text.indexOf('hello@lumennotes.example')).toBeLessThan(text.indexOf(MAILBOX));
    expect(screen.getByText('Forwarded from Gmail')).toBeTruthy();
    // The Reach address is her mailbox here, not a second row.
    expect(screen.queryByText(REACH)).toBeNull();
    fireEvent.click(screen.getByText(MAILBOX));
    expect(nav.push).toHaveBeenCalledWith('/more/lines/forward');
  });

  it('adds an address at once once her mailbox is kept: there is no more to ask', async () => {
    give([kept, maya]);
    await open();
    fireEvent.click(screen.getByText('Add an address'));
    expect(screen.queryByText('What would you like to add?')).toBeNull();
    expect(sdk.mutate).toHaveBeenCalledWith('add_address', {
      params: { id: 'd1' },
      body: { name: 'hello', purpose: 'sales' },
    });
  });

  it('keeps Add for her Gmail or Outlook when every address is there, and it adds none', async () => {
    give([
      line('news@lumennotes.example'),
      line('signup@lumennotes.example'),
      line('support@lumennotes.example'),
      hello,
      maya,
      shared,
    ]);
    await open();
    fireEvent.click(screen.getByText('Add an address'));
    fireEvent.click(screen.getByText('An address on your domain'));
    expect(sdk.mutate).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('says it in Spanish', async () => {
    give([kept, hello, maya]);
    await open('es');
    expect(screen.getByText('Reenviado desde Gmail')).toBeTruthy();
  });
});

describe('/more/lines/forward (C-099)', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Forward } = await import('./app/more/lines/forward.tsx');
    return show(<Forward />, locale);
  };
  const type = (address: string) =>
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
      target: { value: address },
    });
  const ask = () =>
    sdk.asked.filter(([name]) => name === 'get_forwarding').map(([, input]) => input);
  /** What the screen asks again when the answer is `data`, as its read says it. */
  const poll = (data: object | undefined) =>
    sdk.options.get_forwarding?.refetchInterval?.({ state: { data } });
  const steps = async (id = 'Gmail') => {
    await open();
    fireEvent.click(screen.getByText(id));
  };

  it('asks where her mail is now, and nothing of her mailbox yet', async () => {
    await open();
    expect(screen.getByText('Where is your mail now?')).toBeTruthy();
    expect(screen.getByText(/No password is asked for or kept/)).toBeTruthy();
    expect(screen.queryByLabelText(/password/i)).toBeNull();
    expect(ask()).toEqual([{ query: {} }]);
  });

  it('shows Gmail’s three steps with her Reach address to copy, and asks about a mailbox once it is one', async () => {
    await steps();
    expect(screen.getByText("Open Gmail's forwarding settings")).toBeTruthy();
    expect(screen.getByText('lumen-notes@')).toBeTruthy();
    expect(screen.getByText('send.reach.example')).toBeTruthy();
    expect(screen.getByText("Waiting for Gmail's email")).toBeTruthy();
    type('maya@gmail');
    expect(ask().at(-1)).toEqual({ query: {} });
    type(MAILBOX);
    expect(ask().at(-1)).toEqual({ query: { from: MAILBOX } });
  });

  it('opens the provider’s settings, and goes back to choose again', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    await steps('Outlook');
    fireEvent.click(screen.getByText('Open settings'));
    expect(opened).toHaveBeenCalledOnce();
    expect(String(opened.mock.calls[0]?.[0])).toContain('outlook.live.com');
    // A task's step back is a word in its foot; Close keeps the bar (PC-04).
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Where is your mail now?')).toBeTruthy();
    opened.mockRestore();
  });

  it('has no link for another provider, and tells Microsoft 365 an admin may need to allow it', async () => {
    await steps('Another provider');
    expect(screen.queryByText('Open settings')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByText('Microsoft 365'));
    expect(screen.getByText('Your admin may need to allow it')).toBeTruthy();
  });

  it('shows Gmail’s code once it was caught, to copy, and says Copied for a few seconds', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    forwarding({ code: CODE });
    await steps();
    type(MAILBOX);
    expect(screen.getByText('612 845 903')).toBeTruthy();
    expect(screen.queryByText("Waiting for Gmail's email")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy the code' }));
    });
    expect(writeText).toHaveBeenCalledWith(CODE);
    expect(screen.getByText('Copied')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('does not say Copied when the device has no clipboard to copy to', async () => {
    Object.assign(navigator, { clipboard: undefined });
    await steps();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy your Reach address' }));
    });
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('sends a test email to the mailbox she typed, and only once she typed one', async () => {
    await steps();
    expect(screen.getByRole('button', { name: 'Send a test email' }).hasAttribute('disabled')).toBe(
      true,
    );
    type(MAILBOX);
    fireEvent.click(screen.getByRole('button', { name: 'Send a test email' }));
    expect(sdk.mutate).toHaveBeenCalledWith('test_forwarding', { body: { from: MAILBOX } });
  });

  it('sends the test only once at a time', async () => {
    sdk.saving = true;
    await steps();
    type(MAILBOX);
    fireEvent.click(screen.getByRole('button', { name: 'Send a test email' }));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('says a test that has not come back, and why when Gmail is not confirmed', async () => {
    forwarding({ test: 'missing' });
    await steps();
    type(MAILBOX);
    expect(screen.getByText("The test hasn't come back")).toBeTruthy();
    expect(screen.getByText(/finish step 3/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send it again' })).toBeTruthy();
  });

  it('says forwarding works once the test is back, and keeps the line with what was tested', async () => {
    forwarding({ code: CODE, test: 'arrived' });
    await steps();
    type(MAILBOX);
    expect(screen.getByText('Forwarding works')).toBeTruthy();
    expect(screen.getByText(`The test email to ${MAILBOX} came back to Reach.`)).toBeTruthy();
    sdk.succeed = true;
    // "Done" keeps it: Reach's word "line" stays out of what she reads (START-20).
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(sdk.mutate).toHaveBeenCalledWith('keep_forwarding', {
      body: { from: MAILBOX, provider: 'gmail' },
    });
    // Kept, it goes back to Lines, where its row now shows.
    expect(nav.back).toHaveBeenCalledOnce();
  });

  it('keeps once at a time, and not before there is a mailbox', async () => {
    forwarding({ code: CODE, test: 'arrived' });
    sdk.saving = true;
    await steps();
    type(MAILBOX);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(sdk.mutate).not.toHaveBeenCalled();
  });

  it('opens a kept line as one line that it works, with a way to stop at its provider, and Done', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    forwarding({
      code: CODE,
      test: 'arrived',
      kept: { lineId: 'shared', from: MAILBOX, provider: 'outlook' },
    });
    await open();
    // Whatever she had picked, it stays the mailbox and provider it was tested with.
    expect(screen.getByText(`Forwarding from ${MAILBOX} works`)).toBeTruthy();
    // The steps are done: no field, no test, no step back.
    expect(screen.queryByDisplayValue(MAILBOX)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send a test email' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Stop forwarding' }));
    expect(String(opened.mock.calls[0]?.[0])).toContain('outlook.live.com');
    expect(sdk.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(nav.back).toHaveBeenCalledOnce();
    opened.mockRestore();
  });

  it('goes to Lines when there is nowhere to go back to', async () => {
    nav.canGoBack.mockReturnValue(false);
    await open();
    fireEvent.click(screen.getByLabelText('Close'));
    expect(nav.replace).toHaveBeenCalledWith('/more/lines');
  });

  it('says how replies go out: as her address on her ready domain, else from Reach', async () => {
    await steps('Google Workspace');
    type('maya@lumennotes.example');
    expect(screen.getByText('Your replies go out as maya@lumennotes.example.')).toBeTruthy();
    type(MAILBOX);
    expect(screen.getByText(/Your replies go out from your Reach address/)).toBeTruthy();
    // A domain still being connected is not hers yet.
    sdk.answers.list_domains = page([domain('pending')]);
    type('maya@lumennotes.example');
    expect(screen.queryByText('Your replies go out as maya@lumennotes.example.')).toBeNull();
  });

  it('asks again while Gmail’s code or the test is on its way, and no longer once it is there', async () => {
    await steps();
    // Nothing to wait for until she names her mailbox.
    expect(poll({ forwarding: { code: null, test: 'none', kept: null } })).toBe(false);
    type(MAILBOX);
    expect(poll({ forwarding: { code: null, test: 'none', kept: null } })).toBe(5000);
    expect(poll({ forwarding: { code: CODE, test: 'none', kept: null } })).toBe(false);
    expect(poll({ forwarding: { code: CODE, test: 'missing', kept: null } })).toBe(5000);
    expect(poll({ forwarding: { code: CODE, test: 'arrived', kept: null } })).toBe(false);
    expect(poll({ forwarding: { code: null, test: 'missing', kept: { lineId: 'x' } } })).toBe(
      false,
    );
    expect(poll(undefined)).toBe(false);
  });

  it('waits for no code from Outlook, only for the test', async () => {
    await steps('Outlook');
    type(MAILBOX);
    expect(poll({ forwarding: { code: null, test: 'none', kept: null } })).toBe(false);
    expect(poll({ forwarding: { code: null, test: 'missing', kept: null } })).toBe(5000);
  });

  it('says it is getting ready while it loads', async () => {
    sdk.loading = true;
    await open();
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
  });

  it('offers to try again: the read again, or the test or keep that failed', async () => {
    sdk.failed = ['get_forwarding'];
    const first = await open();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalledTimes(2);
    first.unmount();

    sdk.failed = ['test_forwarding'];
    const second = await open();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledOnce();
    second.unmount();

    sdk.failed = ['keep_forwarding'];
    await open();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledTimes(2);
  });

  it('says it in Spanish', async () => {
    await open('es');
    expect(screen.getByText('Sigue usando Gmail u Outlook')).toBeTruthy();
    expect(screen.getByText('Otro proveedor')).toBeTruthy();
  });
});

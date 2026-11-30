// /setup/domain, "Keep Google Workspace, Microsoft 365 or Zoho for some inboxes" (C-117): the approved
// views wired to the API. The shell and the API client are doubles; what the route asks of the API,
// and what it says of what comes back, is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { routeText } from 'channels-extension/split-route';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';
import { routeText as shownText } from './screens/split-steps.ts';

const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  failed: {} as Record<string, Error>,
  mutate: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
}));
type Options = { onSuccess?: (answer: unknown) => void };

vi.mock('expo-router', () => ({
  router: { replace: vi.fn(), push: vi.fn() },
  useLocalSearchParams: () => ({}),
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({
    user: { id: 'u1', name: 'Maya Ortiz', email: 'maya@lumennotes.example' },
    accounts: [{ id: 'a1', role: 'owner' }],
  }),
  useAccountId: () => 'a1',
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: sdk.answers[route.name],
    isPending: false,
    isError: false,
    refetch: sdk.refetch,
  }),
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: Options) => sdk.mutate(route.name, input, options),
    isPending: false,
    isError: route.name in sdk.failed,
    error: sdk.failed[route.name],
    reset: sdk.reset,
  }),
}));
vi.mock('./screens/share.ts', () => ({ copyText: vi.fn(), shareText: vi.fn() }));

const D = 'lumennotes.example';
const HOST = 'inbound-smtp.us-east-1.amazonaws.com';
const TEST = `reach-test-4821@${D}`;
const GOOGLE = { provider: 'Google Workspace', records: ['1 aspmx.l.google.com'], kept: false };

const rec = (id: string, purpose: string, type: string, name: string, value: string | null) => ({
  id,
  purpose,
  type,
  name,
  value,
  state: 'ready',
});
const sending = [
  rec('s1', 'sign', 'CNAME', `a1._domainkey.${D}`, 'a1.dkim.amazonses.com'),
  rec('s2', 'bounces', 'MX', `mail.${D}`, '10 feedback-smtp.us-east-1.amazonses.com'),
  rec('s3', 'policy', 'TXT', `_dmarc.${D}`, 'v=DMARC1; p=none;'),
];
/** The route as the API says it, for `hello@` and `support@` brought here, `maya@` and `sam@` kept. */
const split = (state: string, over: object = {}, family = 'google') => ({
  family,
  host: HOST,
  route: routeText(family as 'google', ['hello@', 'support@'], TEST),
  test: TEST,
  state,
  why: null,
  sent: state === 'steps' ? null : '2026-11-26T09:14:00Z',
  kept: ['maya@', 'sam@'],
  since: '2026-11-26T09:00:00Z',
  ...over,
});
const domain = (s: object | null = null, over: object = {}) => ({
  id: 'd1',
  name: D,
  status: 'ready',
  service: 'ses',
  catchAll: false,
  checkedAt: '2026-11-26T09:00:00Z',
  records: sending,
  receive: null,
  split: s,
  ...over,
});
const lines = [
  { id: 'l1', kind: 'email', address: `hello@${D}`, personal: false, ownerId: 'u1' },
  { id: 'l2', kind: 'email', address: `support@${D}`, personal: false, ownerId: 'u1' },
  { id: 'l3', kind: 'email', address: `maya@${D}`, personal: true, ownerId: 'u1' },
  { id: 'l4', kind: 'email', address: `sam@${D}`, personal: true, ownerId: 'u2' },
  { id: 'l5', kind: 'email', address: 'x@elsewhere.example', personal: false, ownerId: 'u1' },
];
const rights = {
  people: [
    { userId: 'u1', name: 'Maya Ortiz', role: 'owner' },
    { userId: 'u2', name: 'Sam Okafor', role: 'teammate' },
  ],
};

const call = (name: string) => {
  const found = sdk.mutate.mock.calls.find(([route]) => route === name);
  if (!found) throw new Error(`no call to ${name}`);
  return { input: found[1] as unknown, options: found[2] as Options };
};
const calls = (name: string) => sdk.mutate.mock.calls.filter(([route]) => route === name).length;

async function open(items: object[], mail: object | null = GOOGLE, locale: 'en' | 'es' = 'en') {
  sdk.answers = {
    list_domains: { items, nextCursor: null },
    list_lines: { items: lines, nextCursor: null },
    list_rights: rights,
    mail_at: { mail },
  };
  const { default: Domain } = await import('./app/setup/domain.tsx');
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">
        <Domain />
      </SizeProvider>
    </I18nProvider>,
  );
}
const params = { params: { id: 'd1' } };

beforeEach(() => {
  sdk.answers = {};
  sdk.failed = {};
  sdk.refetch.mockImplementation(async () => ({ data: sdk.answers.list_domains }));
});
afterEach(() => vi.clearAllMocks());

describe('/setup/domain: keep a provider for some inboxes (C-117)', () => {
  it('shows what stays and what comes, each member’s own kept, and asks for the steps', async () => {
    await open([domain()]);
    expect(screen.getByText('Which addresses keep their inbox at Google Workspace?')).toBeTruthy();
    for (const kept of ['maya@', 'sam@']) {
      const tick = screen.getByRole('checkbox', { name: `${kept} stays at Google Workspace` });
      expect(tick.getAttribute('aria-checked')).toBe('true');
    }
    expect(
      screen
        .getByRole('checkbox', { name: 'hello@ stays at Google Workspace' })
        .getAttribute('aria-checked'),
    ).toBe('false');
    fireEvent.click(screen.getByText('Show me the steps'));
    expect(call('keep_provider').input).toEqual({ ...params, body: { kept: ['maya@', 'sam@'] } });
  });

  it('keeps the addresses she ticks, and an address she unticks comes here', async () => {
    await open([domain()]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'maya@ stays at Google Workspace' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'hello@ stays at Google Workspace' }));
    fireEvent.click(screen.getByText('Show me the steps'));
    expect(call('keep_provider').input).toEqual({ ...params, body: { kept: ['hello@', 'sam@'] } });
  });

  it('has nothing to ask for while every address stays at the provider', async () => {
    await open([domain()]);
    for (const address of ['hello@', 'support@']) {
      fireEvent.click(
        screen.getByRole('checkbox', { name: `${address} stays at Google Workspace` }),
      );
    }
    expect(screen.getByText('Show me the steps').closest('button')?.disabled).toBe(true);
  });

  it('is left for the other ways when she picks one, and back with its own radio', async () => {
    await open([domain()]);
    fireEvent.click(screen.getByRole('radio', { name: /^A subdomain/ }));
    expect(screen.queryByText('Show me the steps')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /^Keep Google Workspace for some inboxes/ }));
    expect(screen.getByText('Show me the steps')).toBeTruthy();
  });

  it('opens its steps one at a time, then sends the test mail once the route is whole', async () => {
    await open([domain(split('steps'))]);
    expect(screen.getByText('Keeping Google Workspace for some inboxes')).toBeTruthy();
    expect(screen.getByText('Add Reach as a mail server')).toBeTruthy();
    fireEvent.click(screen.getByText('Next step'));
    expect(screen.getByText('Send hello@ and support@ to Reach')).toBeTruthy();
    // What the step says to paste is what the API kept: the same route.
    expect(shownText('google', ['hello@', 'support@'], TEST)).toBe(split('steps').route);
    fireEvent.click(screen.getByText('Send a test mail'));
    expect(call('test_split').input).toEqual({ ...params, body: {} });
  });

  it('reaches a step by its row, and not the last one before the test came through', async () => {
    await open([domain(split('steps'))]);
    fireEvent.click(screen.getByRole('button', { name: /^Open step 2/ }));
    expect(screen.getByText('Send hello@ and support@ to Reach')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Step 3/ }).getAttribute('aria-disabled')).toBe(
      'true',
    );
  });

  it('waits for the test mail, looks again, and says it is not here yet inside the hour', async () => {
    await open([domain(split('waiting'))]);
    expect(screen.getByText('Waiting for the test mail')).toBeTruthy();
    fireEvent.click(screen.getByText('Check again'));
    expect(sdk.refetch).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/It isn't here yet/)).toBeTruthy();
  });

  it('shows the test mail came when looking again finds it', async () => {
    await open([domain(split('waiting'))]);
    sdk.answers.list_domains = { items: [domain(split('free'))], nextCursor: null };
    fireEvent.click(screen.getByText('Check again'));
    await waitFor(() => expect(sdk.refetch).toHaveBeenCalled());
    expect(screen.queryByText(/It isn't here yet/)).toBeNull();
  });

  it('opens the step with the fix when the provider sent it back, and sends another', async () => {
    await open([domain(split('failed', { why: 'returned' }))]);
    expect(screen.getByText("The test mail didn't arrive")).toBeTruthy();
    expect(screen.getByText(/sent it back as an unknown address/)).toBeTruthy();
    expect(screen.getByText('Send hello@ and support@ to Reach')).toBeTruthy();
    fireEvent.click(screen.getByText('Send another test mail'));
    expect(call('test_split').input).toEqual({ ...params, body: {} });
  });

  it('opens the host when nothing came all hour, for Microsoft 365 too', async () => {
    await open([domain(split('failed', { why: 'silent' }, 'microsoft'))], {
      provider: 'Microsoft 365',
      records: ['0 x.mail.protection.outlook.com'],
      kept: false,
    });
    expect(screen.getByText(/Nothing arrived within the hour/)).toBeTruthy();
    expect(screen.getByText('Add a connector to Reach')).toBeTruthy();
  });

  it('frees the addresses up last, once the test came through', async () => {
    await open([domain(split('free'))]);
    expect(screen.getByText('The test mail came through Google Workspace')).toBeTruthy();
    fireEvent.click(screen.getByText("I've freed them up"));
    expect(call('free_split').input).toEqual({ ...params, body: {} });
  });

  it('says what to put back first with Change, and sets it back when she has undone it', async () => {
    await open([domain(split('free'))]);
    fireEvent.click(screen.getByText('Change'));
    // Nothing is freed yet: only what she did at Google, and I've undone it in the freeing-up's place.
    expect(screen.getByText(/To undo, delete the Reach setting in Gmail › Routing/)).toBeTruthy();
    expect(screen.queryByText("I've freed them up")).toBeNull();
    expect(calls('undo_split')).toBe(0);
    fireEvent.click(screen.getByText('Keep it'));
    expect(screen.queryByText(/To undo, delete the Reach setting/)).toBeNull();
    fireEvent.click(screen.getByText('Change'));
    fireEvent.click(screen.getByText("I've undone it"));
    expect(call('undo_split').input).toEqual({ ...params, body: {} });
    call('undo_split').options.onSuccess?.({});
  });

  it('goes straight back to the choices with Change before the test came through', async () => {
    await open([domain(split('steps'))]);
    fireEvent.click(screen.getByText('Change'));
    expect(call('undo_split').input).toEqual({ ...params, body: {} });
  });

  it('says where each address lands once it works, and how to undo it', async () => {
    await open([domain(split('on'))]);
    expect(
      screen.getByText('Mail to hello@ and support@ now comes here from Google Workspace'),
    ).toBeTruthy();
    expect(screen.getByText(/To bring another address here, add it to the route/)).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(screen.getByText(/add them back at Google Workspace first/)).toBeTruthy();
    fireEvent.click(screen.getByText("I've undone it"));
    expect(call('undo_split').input).toEqual({ ...params, body: {} });
  });

  it('is not offered for a provider it does not cover, or once mail comes in to Reach', async () => {
    await open([domain()], {
      provider: 'Fastmail',
      records: ['10 in1-smtp.messagingengine.com'],
      kept: false,
    });
    expect(screen.queryByText('Show me the steps')).toBeNull();
  });

  it('says it in Spanish', async () => {
    await open([domain(split('steps'))], GOOGLE, 'es');
    expect(screen.queryByText('Add Reach as a mail server')).toBeNull();
    expect(screen.getByText('Conservando Google Workspace para algunas bandejas')).toBeTruthy();
    expect(screen.getByText('Añade Reach como servidor de correo')).toBeTruthy();
    expect(screen.getByText('Siguiente paso')).toBeTruthy();
  });

  it('tries again when a step could not be saved', async () => {
    sdk.failed = { test_split: new Error('no') };
    await open([domain(split('steps'))]);
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalled();
  });
});

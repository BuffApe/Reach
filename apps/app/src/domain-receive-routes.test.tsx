// /setup/domain, "Receive mail here" (C-101): the approved views wired to the API. The shell and the
// API client are doubles; what the route asks of the API, and what it says of what comes back, is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  /** The error each failed call carries, by route name. */
  failed: {} as Record<string, Error>,
  domainId: undefined as string | undefined,
  mutate: vi.fn(),
  reset: vi.fn(),
}));
type Options = { onSuccess?: (answer: unknown) => void };

vi.mock('expo-router', () => ({
  router: { replace: vi.fn(), push: vi.fn() },
  useLocalSearchParams: () => ({ domainId: sdk.domainId }),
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
    isError: route.name in sdk.failed && route.name === 'list_domains',
    refetch: vi.fn(),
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
const REACH = '10 inbound-smtp.us-east-1.amazonaws.com';
const GOOGLE_5 = [
  '1 aspmx.l.google.com',
  '5 alt1.aspmx.l.google.com',
  '5 alt2.aspmx.l.google.com',
  '10 alt3.aspmx.l.google.com',
  '10 alt4.aspmx.l.google.com',
];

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
const receiving = (over: object = {}, host = D) => ({
  way: host === D ? 'domain' : 'subdomain',
  host,
  state: 'pending',
  checked: false,
  record: rec('rx', 'receive', 'MX', host, REACH),
  found: null,
  undo: [],
  provider: null,
  ...over,
});
const undo = (values: string[]) => values.map((v, i) => rec(`u${i}`, 'undo', 'MX', D, v));
const domain = (receive: object | null = null, over: object = {}) => ({
  id: 'd1',
  name: D,
  status: 'ready',
  service: 'ses',
  catchAll: false,
  checkedAt: '2026-11-22T10:00:00Z',
  records: sending,
  receive,
  ...over,
});
const lines = [
  { id: 'l1', kind: 'email', address: `hello@${D}`, personal: false, ownerId: 'u1' },
  { id: 'l2', kind: 'email', address: `maya@${D}`, personal: true, ownerId: 'u1' },
  { id: 'l3', kind: 'email', address: `sam@${D}`, personal: true, ownerId: 'u2' },
  { id: 'l4', kind: 'email', address: 'x@elsewhere.example', personal: false, ownerId: 'u1' },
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

async function open(
  items: object[],
  extra: Record<string, unknown> = {},
  locale: 'en' | 'es' = 'en',
) {
  sdk.answers = {
    list_domains: { items, nextCursor: null },
    list_lines: { items: lines, nextCursor: null },
    list_rights: rights,
    ...extra,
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

beforeEach(() => {
  sdk.answers = {};
  sdk.failed = {};
  sdk.domainId = undefined;
});
afterEach(() => vi.clearAllMocks());

it('rechecks the domain named in the fix link without adding a first address again', async () => {
  sdk.domainId = 'product';
  const fixed = domain(null, {
    id: 'product',
    name: 'buffapereach.example',
    status: 'wrong',
    lastReadyAt: '2026-11-27T12:00:00Z',
    records: [{ ...sending[0], state: 'wrong' }],
  });
  await open([domain(null, { status: 'wrong' }), fixed]);
  fireEvent.click(screen.getByRole('button', { name: /check/i }));
  const check = call('check_domain');
  expect(check.input).toEqual({ params: { id: 'product' }, body: {} });
  check.options.onSuccess?.({ domain: { ...fixed, status: 'ready' } });
  expect(calls('add_address')).toBe(0);
});

describe('/setup/domain: receive mail here (C-101)', () => {
  it('offers the two ways, the whole domain first for a new one, and asks for it', async () => {
    await open([domain()], { mail_at: { mail: null } });
    expect(screen.getByText('Receive mail here')).toBeTruthy();
    expect(screen.getByRole('radio', { name: `All of ${D}, Recommended` })).toBeTruthy();
    fireEvent.click(screen.getByText('Show me the record'));
    expect(call('receive_here').input).toEqual({
      params: { id: 'd1' },
      body: { way: 'domain', replace: false },
    });
  });

  it('asks for a subdomain by the name she types, and says why a name was refused', async () => {
    await open([domain()], { mail_at: { mail: null } });
    fireEvent.click(screen.getByRole('radio', { name: /^A subdomain/ }));
    fireEvent.change(screen.getByLabelText('Subdomain'), { target: { value: ' Mail ' } });
    fireEvent.click(screen.getByText('Show me the record'));
    expect(call('receive_here').input).toEqual({
      params: { id: 'd1' },
      body: { way: 'subdomain', name: 'mail', replace: false },
    });
    // The server refused it: the reason is said under the field, in the server's words.
    sdk.failed = { receive_here: new Error('Your sending records already use that name.') };
    fireEvent.change(screen.getByLabelText('Subdomain'), { target: { value: 'mail ' } });
    expect(screen.getByText('Your sending records already use that name.')).toBeTruthy();
    // A name she types again asks the call to forget its refusal.
    expect(sdk.reset).toHaveBeenCalled();
  });

  it('says a refusal with no sentence in its own words', async () => {
    await open([domain()], { mail_at: { mail: null } });
    fireEvent.click(screen.getByRole('radio', { name: /^A subdomain/ }));
    sdk.failed = { receive_here: new Error('') };
    fireEvent.change(screen.getByLabelText('Subdomain'), { target: { value: 'mail' } });
    expect(screen.getByText(/Use one plain name, such as help/)).toBeTruthy();
  });

  it('warns a domain that gets mail at a provider first, a subdomain picked, and says every record', async () => {
    await open([domain()], {
      mail_at: { mail: { provider: 'Google Workspace', records: GOOGLE_5, kept: false } },
    });
    expect(screen.getByText(`${D} gets its mail at Google Workspace today`)).toBeTruthy();
    // Keeping the provider for some inboxes (C-117) is the way to pick first for a provider it covers.
    expect(
      screen.getByRole('radio', { name: /^Keep Google Workspace for some inboxes/ }),
    ).toBeTruthy();
    // All of it anyway: nothing is asked of the API until she has read the warning and said yes.
    fireEvent.click(screen.getByRole('radio', { name: `All of ${D}` }));
    fireEvent.click(screen.getByText('Show me the record'));
    expect(calls('receive_here')).toBe(0);
    expect(screen.getByText('Mail will stop going to Google Workspace')).toBeTruthy();
    expect(screen.getByText('Priority 1')).toBeTruthy();
    expect(screen.getAllByText('Priority 5')).toHaveLength(2);
    expect(screen.getAllByText('Priority 10')).toHaveLength(2);
    fireEvent.click(screen.getByText('Yes, show me the record'));
    expect(call('receive_here').input).toEqual({
      params: { id: 'd1' },
      body: { way: 'domain', replace: true },
    });
  });

  it('goes back from the warning to another way without asking anything', async () => {
    await open([domain()], {
      mail_at: { mail: { provider: 'Zoho Mail', records: ['10 mx.zoho.com'], kept: false } },
    });
    fireEvent.click(screen.getByRole('radio', { name: `All of ${D}` }));
    fireEvent.click(screen.getByText('Show me the record'));
    fireEvent.click(screen.getByText('Pick another way'));
    expect(calls('receive_here')).toBe(0);
    // Back on the choices with the subdomain picked, keeping Zoho still offered beside it.
    expect(screen.getByRole('radio', { name: /^A subdomain/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Keep Zoho Mail for some inboxes/ })).toBeTruthy();
  });

  it('says "your mail provider" for one it does not know, and a subdomain needs no yes', async () => {
    await open([domain()], {
      mail_at: { mail: { provider: null, records: ['10 mx.parked.example'], kept: false } },
    });
    expect(screen.getByText(`${D} gets its mail at your mail provider today`)).toBeTruthy();
    fireEvent.click(screen.getByText('Show me the record'));
    expect(call('receive_here').input).toMatchObject({ body: { way: 'subdomain', name: 'help' } });
  });

  it('shows the record beside the others, its priority apart, and Change until mail comes in', async () => {
    // Sending is not found yet either, so its records show whole.
    const pending = sending.map((r) => ({ ...r, state: 'pending' }));
    await open([domain(receiving(), { status: 'pending', records: pending })]);
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText(`Receiving all of ${D}`)).toBeTruthy();
    expect(screen.getByText('inbound-smtp.us-east-1.amazonaws.com')).toBeTruthy();
    // The sending MX shows its priority apart too, and only its host is copied.
    expect(screen.getAllByText('Priority 10')).toHaveLength(2);
    expect(screen.getByText('feedback-smtp.us-east-1.amazonses.com')).toBeTruthy();
    expect(screen.getByText('Change')).toBeTruthy();
  });

  it('goes back to the choices with Change, and asks again for the other way', async () => {
    await open([domain(receiving())], { mail_at: { mail: null } });
    fireEvent.click(screen.getByText('Change'));
    expect(screen.getByRole('radio', { name: `All of ${D}, Recommended` })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /^A subdomain/ }));
    fireEvent.click(screen.getByText('Show me the record'));
    expect(call('receive_here').input).toEqual({
      params: { id: 'd1' },
      body: { way: 'subdomain', name: 'help', replace: false },
    });
    // Asked, she is back on the record.
    call('receive_here').options.onSuccess?.({ domain: domain(receiving({}, `help.${D}`)) });
  });

  it('comes back to a subdomain’s own name with Change', async () => {
    await open([domain(receiving({}, `desk.${D}`))]);
    expect(screen.getByText(`Receiving desk.${D} only`)).toBeTruthy();
    fireEvent.click(screen.getByText('Change'));
    expect((screen.getByLabelText('Subdomain') as HTMLInputElement).value).toBe('desk');
  });

  it('says not seen yet within the hour, naming what is still seen on the replace path', async () => {
    const kept = { undo: undo(GOOGLE_5), provider: 'Google Workspace' };
    await open([
      domain(
        receiving({ ...kept, checked: true, found: 'aspmx.l.google.com, alt1.aspmx.l.google.com' }),
      ),
    ]);
    expect(screen.getByText("We haven't seen it yet")).toBeTruthy();
    expect(
      screen.getByText(
        /We still see aspmx\.l\.google\.com, alt1\.aspmx\.l\.google\.com at lumennotes\.example\. If you've just deleted them/,
      ),
    ).toBeTruthy();
    expect(screen.queryByText("This record isn't right yet")).toBeNull();
    // The undo is the kept five, not what DNS shows now.
    expect(
      screen.getByText(/replace Google Workspace's 5 mail records with this one/),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: "Copy the value of Google Workspace's record 5" }),
    ).toBeTruthy();
  });

  it('says "Not right" only after the hour, naming what is left, one record or several', async () => {
    const kept = { undo: undo(GOOGLE_5), provider: 'Google Workspace', checked: true };
    const { unmount } = await open([
      domain(receiving({ ...kept, state: 'wrong', found: 'alt3.aspmx.l.google.com' })),
    ]);
    expect(screen.getByText("This record isn't right yet")).toBeTruthy();
    expect(
      screen.getByText(/still has Google Workspace's record \(alt3\.aspmx\.l\.google\.com\)/),
    ).toBeTruthy();
    unmount();
    await open([
      domain(
        receiving({
          ...kept,
          state: 'wrong',
          found: 'alt3.aspmx.l.google.com, alt4.aspmx.l.google.com',
        }),
      ),
    ]);
    expect(screen.getByText(/still has Google Workspace's records \(alt3/)).toBeTruthy();
  });

  it('says what a leftover record is on a domain with no provider', async () => {
    await open([domain(receiving({ checked: true, state: 'wrong', found: 'mx.parked.example' }))]);
    expect(screen.getByText(/still points to mx\.parked\.example/)).toBeTruthy();
  });

  it('once mail comes in, says where each address lands, a teammate’s own included', async () => {
    await open([domain(receiving({ state: 'ready', checked: true }))]);
    expect(screen.getByText(`Mail to ${D} now comes here`)).toBeTruthy();
    expect(screen.getByText('maya@')).toBeTruthy();
    expect(screen.getByText('sam@')).toBeTruthy();
    // His face where his mail lands, and over his address with the name its mail carries (C-139).
    expect(screen.getAllByRole('img', { name: 'Sam Okafor' })).toHaveLength(2);
    expect(screen.getByText(`sam@${D}`)).toBeTruthy();
    expect(screen.getByText('hello@')).toBeTruthy();
    // Another domain's address is not here, and what is nobody's goes back.
    expect(screen.queryByText('x@')).toBeNull();
    expect(screen.getByText('Back to the sender')).toBeTruthy();
    expect(screen.queryByText('Change')).toBeNull();
    expect(screen.getByText('Done')).toBeTruthy();
  });

  it('draws the business’s mark beside Shared once it has a name, as the sender list does (C-144)', async () => {
    const { routesOf } = await import('./screens/receive-data.ts');
    const people = [{ id: 'u2', name: 'Sam Okafor' }];
    // Only what routesOf reads of a line.
    const listed = lines as unknown as Parameters<typeof routesOf>[0];
    const shared = (business?: string) =>
      routesOf(listed, D, people, 'Shared', 'en', business).find((r) => r.to === 'Shared');
    expect(shared('Lumen Notes')).toMatchObject({ addresses: 'hello@', mark: 'Lumen Notes' });
    // With no name yet there is no mark, rather than a wrong one.
    expect(shared()?.mark).toBeUndefined();
    // On the page, from the business's own name.
    await open([domain(receiving({ state: 'ready', checked: true }))], {
      get_site: { profile: { businessName: 'Lumen Notes' } },
    });
    expect(screen.getAllByText('L').length).toBeGreaterThan(0);
  });

  it('keeps the provider’s records as the undo after mail comes in', async () => {
    await open([
      domain(
        receiving({
          state: 'ready',
          checked: true,
          undo: undo(GOOGLE_5),
          provider: 'Google Workspace',
        }),
      ),
    ]);
    expect(screen.getByText(/Keep a copy of Google Workspace's 5 records/)).toBeTruthy();
    expect(screen.getAllByText('Priority 5')).toHaveLength(2);
  });

  it('turns "Catch everything else" on and off', async () => {
    const { unmount } = await open([domain(receiving({ state: 'ready', checked: true }))]);
    fireEvent.click(screen.getByRole('switch', { name: 'Catch everything else' }));
    expect(call('set_catch_all').input).toEqual({ params: { id: 'd1' }, body: { on: true } });
    unmount();
    sdk.mutate.mockClear();
    await open([domain(receiving({ state: 'ready', checked: true }), { catchAll: true })]);
    // Any other address now lands in Shared too, beside hello@.
    expect(screen.getAllByText('Shared')).toHaveLength(2);
    fireEvent.click(screen.getByRole('switch', { name: 'Catch everything else' }));
    expect(call('set_catch_all').input).toEqual({ params: { id: 'd1' }, body: { on: false } });
  });

  it('is not offered by a mail server that keeps its own mail', async () => {
    await open([domain(null, { service: 'smtp' })]);
    expect(screen.queryByText('Receive mail here')).toBeNull();
  });

  it('tries again when "Catch everything else" could not be saved', async () => {
    sdk.failed = { set_catch_all: new Error('no') };
    await open([domain(receiving({ state: 'ready', checked: true }))]);
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalled();
  });

  it('says it in Spanish too, the several records included', async () => {
    await open(
      [
        domain(
          receiving({
            checked: true,
            undo: undo(GOOGLE_5),
            provider: 'Google Workspace',
            found: 'alt3.aspmx.l.google.com',
          }),
        ),
      ],
      {},
      'es',
    );
    expect(screen.getByText('Recibir correo aquí')).toBeTruthy();
    expect(
      screen.getByText(/reemplaza los 5 registros de correo de Google Workspace/),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /Todavía vemos alt3\.aspmx\.l\.google\.com en lumennotes\.example\. Si acabas de borrarlo/,
      ),
    ).toBeTruthy();
  });
});

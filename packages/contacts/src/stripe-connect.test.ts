// @vitest-environment node
// Connecting her own Stripe account (C-110): the page she is sent to, the way back, what is kept (and
// what never is), reading, and disconnecting. The simulator stands in for Stripe; the live provider is
// tried against `fakeHttp` only, so nothing leaves the process and no key is read or written. The clock
// is fixed, so every moment below is the one the test says.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ContactEntity } from './entity.ts';
import { deleteContacts, exportContacts } from './privacy.ts';
import extension from './server.ts';
import { StripeConnectionEntity } from './stripe-entity.ts';
import { makeState, STATE_MINUTES } from './stripe-state.ts';
import { identity, seedMembers } from './test/members.ts';
import { ACCOUNT, link, STRIPE_GRANT } from './test/stripe.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

const base = '/v1/ext/contacts';
const NOON = new Date('2026-11-22T12:00:00.000Z');
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const ZOE = '01928c6e-0000-7000-8000-0000000000a4';

type Method = 'GET' | 'POST' | 'DELETE';
interface Connection {
  account: string;
  connectedAt: string;
  readAt: string | null;
}

/** One test app with a watcher and a teammate beside the seeded member, and the calls the screens make. */
function harness(options: Parameters<typeof createProductTestApp>[1] = {}, settings?: object) {
  let t: TestApp;
  const call = (method: Method, url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url: `${base}${url}`,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const state = async () =>
    (await call('GET', '/stripe')).json() as { available: boolean; connection: Connection | null };
  const rows = () => t.app.orm.em.fork().find(StripeConnectionEntity, {});
  return {
    call,
    state,
    rows,
    app: () => t.app,
    setup: async () => {
      // The test app is made on the real clock: BuffCore names its test database by the time it
      // starts, and clears away databases whose name says they are old, so one made at a faked
      // NOON would be dropped by another package's run once NOON is a day past.
      t = await createProductTestApp(
        {
          product,
          modules: [...buffcoreModules(product, { identity }), extension],
          ...(settings ? { settings: { contacts: settings } } : {}),
        },
        options,
      );
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOON);
      await seedMembers(t, [
        { userId: WES, role: 'watcher' },
        { userId: ZOE, role: 'teammate' },
      ]);
    },
    close: async () => {
      vi.useRealTimers();
      await t?.close();
    },
  };
}

describe('connecting her Stripe account', () => {
  const h = harness();
  beforeAll(h.setup);
  afterAll(h.close);

  it('starts with nothing connected, and reading before she connects says to connect first', async () => {
    expect(await h.state()).toEqual({ available: true, connection: null, payments: null });
    const read = await h.call('POST', '/imports/stripe', member, {});
    expect(read.statusCode).toBe(409);
    expect(read.json()).toMatchObject({ messageKey: 'contacts.errors.stripeNotConnected' });
    // The investor update (C-036) has no figures until she connects.
    expect((await h.call('GET', '/stripe/numbers?month=2026-11')).json()).toEqual({
      numbers: null,
    });
  });

  it('sends her to Stripe with a state, and keeps nothing until she is back', async () => {
    const begun = (await h.call('POST', '/stripe/begin', member, {})).json() as {
      status: string;
      url: string;
    };
    expect(begun.status).toBe('started');
    const page = new URL(begun.url);
    // The simulator's page is the way back: her own screen, with a code and the state Reach made.
    expect(page.origin + page.pathname).toBe(
      new URL('/people/import/stripe', h.app().env.APE_APP_URL).href,
    );
    expect(page.searchParams.get('code')).toBeTruthy();
    expect(page.searchParams.get('state')).toBeTruthy();
    expect(await h.rows()).toHaveLength(0);
    expect(await h.state()).toEqual({ available: true, connection: null, payments: null });
  });

  it('connects on her way back, with her account and the moment, and never the token', async () => {
    const back = await link(h.call, '');
    expect(back).toEqual({
      status: 'connected',
      connection: { account: 'Lumen Notes', connectedAt: NOON.toISOString(), readAt: null },
    });
    // Payments start her flows from now on (C-136): nothing read yet.
    expect(await h.state()).toEqual({
      available: true,
      connection: back.connection,
      payments: { state: 'reading', last: null, readAt: null },
    });
    // The screen's answers never carry the token; the table holds it sealed, never as Stripe gave it.
    expect(JSON.stringify(await h.state())).not.toContain('sim-token');
    const [row] = await h
      .app()
      .orm.em.fork()
      .execute<{ stripe_token: string }[]>('select stripe_token from contacts_stripe_connection');
    expect(row?.stripe_token).toMatch(/^v1\./);
    expect(row?.stripe_token).not.toContain('sim-token');
    expect((await h.rows())[0]?.stripeToken).toBe('sim-token');
  });

  it('reads a month of figures for the investor update, and refuses a month that is not one', async () => {
    const month = async (value: string) =>
      (await h.call('GET', `/stripe/numbers?month=${value}`)).json();
    expect(await month('2026-10')).toEqual({ numbers: { paying: 35, revenueCents: 105000 } });
    expect(await month('2026-11')).toEqual({ numbers: { paying: 41, revenueCents: 123000 } });
    expect((await h.call('GET', '/stripe/numbers?month=2026-13')).statusCode).toBe(400);
  });

  it('does nothing when she connects twice, or comes back again', async () => {
    const again = (await h.call('POST', '/stripe/begin', member, {})).json();
    expect(again).toEqual({ status: 'connected' });
    vi.setSystemTime(new Date(NOON.getTime() + 60_000));
    const back = await h.call('POST', '/stripe/return', member, { code: 'sim_code', state: 'x' });
    expect(back.json()).toMatchObject({
      status: 'connected',
      connection: { connectedAt: NOON.toISOString() },
    });
    expect(await h.rows()).toHaveLength(1);
    vi.setSystemTime(NOON);
  });

  it('reads her customers with the connection and says when it last read, and a watcher only sees', async () => {
    vi.setSystemTime(new Date('2026-11-23T09:30:00.000Z'));
    const read = await h.call('POST', '/imports/stripe', member, {});
    expect(read.statusCode, read.body).toBe(200);
    expect((await h.state()).connection).toMatchObject({
      connectedAt: NOON.toISOString(),
      readAt: '2026-11-23T09:30:00.000Z',
    });
    vi.setSystemTime(NOON);
    const watcher = { ...member, id: WES };
    expect((await h.call('GET', '/stripe', watcher)).statusCode).toBe(200);
    for (const [method, url] of [
      ['POST', '/stripe/begin'],
      ['POST', '/stripe/return'],
      ['DELETE', '/stripe'],
      ['POST', '/imports/stripe'],
    ] as const) {
      const refused = await h.call(method, url, watcher, method === 'DELETE' ? undefined : {});
      expect(`${method} ${url} ${refused.statusCode}`).toBe(`${method} ${url} 403`);
    }
    expect(await h.rows()).toHaveLength(1);
  });

  it('lets a teammate disconnect, keeps her people, and reads nothing after', async () => {
    const view = (await h.call('POST', '/imports/stripe', member, {})).json() as {
      import: { id: string };
    };
    await h.call('POST', `/imports/${view.import.id}/start`, member, { answer: 'unsure' });
    await drainJobs(h.app());
    const brought = await h.app().orm.em.fork().count(ContactEntity, { originSource: 'stripe' });
    expect(brought).toBe(6);

    const stopped = await h.call('DELETE', '/stripe', { ...member, id: ZOE });
    expect(stopped.json()).toEqual({ status: 'disconnected', account: 'Lumen Notes', kept: 6 });
    expect(await h.rows()).toHaveLength(0);
    expect(await h.state()).toEqual({ available: true, connection: null, payments: null });
    expect(await h.app().orm.em.fork().count(ContactEntity, { originSource: 'stripe' })).toBe(6);
    const read = await h.call('POST', '/imports/stripe', member, {});
    expect(read.json()).toMatchObject({ messageKey: 'contacts.errors.stripeNotConnected' });
    // Disconnecting again has nothing to remove, and says so the same way.
    const twice = await h.call('DELETE', '/stripe');
    expect(twice.json()).toEqual({ status: 'disconnected', account: null, kept: 6 });
  });
});

describe('coming back from Stripe without connecting', () => {
  const h = harness();
  beforeAll(h.setup);
  afterAll(h.close);

  const back = async (body: object, who: object = member) =>
    (await h.call('POST', '/stripe/return', who, body)).json() as { status: string };
  const fresh = (who = member.id) => makeState(ACCOUNT, who, new Date());

  it('keeps nothing when she said no on Stripe, or Stripe could not go on', async () => {
    expect(await back({ error: 'access_denied' })).toEqual({
      status: 'declined',
      connection: null,
    });
    expect(await back({ error: 'server_error' })).toEqual({ status: 'failed', connection: null });
    expect(await h.rows()).toHaveLength(0);
  });

  it('refuses a way back that is not the one Reach sent: missing, made up, old, or someone else’s', async () => {
    const failed = { status: 'failed', connection: null };
    expect(await back({ code: 'sim_code' })).toEqual(failed);
    expect(await back({ state: fresh() })).toEqual(failed);
    expect(await back({ code: 'sim_code', state: 'v1.not.a.state' })).toEqual(failed);
    // Sent from another workspace, or by another person here.
    const other = makeState('01928c6e-0000-7000-8000-0000000000ff', member.id, new Date());
    expect(await back({ code: 'sim_code', state: other })).toEqual(failed);
    expect(await back({ code: 'sim_code', state: fresh(ZOE) })).toEqual(failed);
    // Too old: she had the page open past its time.
    const old = fresh();
    vi.setSystemTime(new Date(NOON.getTime() + (STATE_MINUTES + 1) * 60_000));
    expect(await back({ code: 'sim_code', state: old })).toEqual(failed);
    vi.setSystemTime(NOON);
    expect(await h.rows()).toHaveLength(0);
  });

  it('keeps nothing when Stripe refuses the code, and connects when she is in time', async () => {
    expect(await back({ code: 'refused', state: fresh() })).toEqual({
      status: 'failed',
      connection: null,
    });
    expect(await h.rows()).toHaveLength(0);
    // Still in time at the last minute.
    vi.setSystemTime(new Date(NOON.getTime() + STATE_MINUTES * 60_000));
    const ok = await back({ code: 'sim_code', state: makeState(ACCOUNT, member.id, NOON) });
    expect(ok.status).toBe('connected');
    vi.setSystemTime(NOON);
  });
});

describe('where her Stripe account is not connected from', () => {
  const h = harness();
  beforeAll(h.setup);
  afterAll(h.close);

  it('says it is unavailable where a customer reaches, and starts and reads nothing there', async () => {
    const ctx = h.app().ctx();
    const where = (APE_ENV: string) =>
      ({ ...ctx, app: { ...ctx.app, env: { ...ctx.app.env, APE_ENV } } }) as typeof ctx;
    const { beginStripe, readStripe, returnFromStripe, stopStripe } = await import(
      './stripe-connect.ts'
    );
    const caller = { accountId: ACCOUNT, userId: member.id, role: 'owner' as const };
    const production = where('production');
    expect(await beginStripe(production, caller)).toEqual({ status: 'unavailable' });
    expect(await readStripe(production, caller)).toEqual({
      available: false,
      connection: null,
      payments: null,
    });
    expect(
      await returnFromStripe(production, caller, { code: 'sim_code', state: fresh(caller) }),
    ).toEqual({ status: 'failed', connection: null });
    // Nothing to disconnect there either: no one to ask, so nothing is said to be gone.
    expect(await stopStripe(production, caller)).toMatchObject({ status: 'disconnected' });
  });

  const fresh = (caller: { accountId: string; userId: string }) =>
    makeState(caller.accountId, caller.userId, new Date());
});

describe('what privacy keeps of her connection', () => {
  const h = harness();
  beforeAll(h.setup);
  afterAll(h.close);

  it('lists that she connected Stripe in her export, never the token, and deletes it with her workspace', async () => {
    await link(h.call, '');
    const ctx = h.app().ctx();
    const exported = await exportContacts(ctx, { accountId: ACCOUNT } as never);
    const files = exported.json as Record<string, unknown[]>;
    expect(files['contacts/stripe.json']).toEqual([
      expect.objectContaining({
        account: 'acct_sim_lumen',
        name: 'Lumen Notes',
        connectedAt: NOON.toISOString(),
        readAt: null,
      }),
    ]);
    expect(JSON.stringify(exported)).not.toContain('sim-token');
    expect(JSON.stringify(exported)).not.toMatch(/"(stripeToken|token)"/);

    await h
      .app()
      .orm.em.fork()
      .transactional(async (em) => {
        await deleteContacts({ ...ctx, em }, { accountId: ACCOUNT } as never);
      });
    expect(await h.rows()).toHaveLength(0);
  });
});

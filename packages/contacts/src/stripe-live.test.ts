// @vitest-environment node
// Stripe itself behind her connection (C-110), tried against `fakeHttp` only: no live call is made, and
// the client id, secret and tokens below are made up and key-shaped to nothing. What is checked is what
// Reach asks Stripe for, what it keeps, and what it never sends or reads.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, fakeHttp, type HttpClient, type HttpRequest } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import extension from './server.ts';
import { StripeConnectionEntity } from './stripe-entity.ts';
import { identity } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';
import { IMPORT_MAX_ROWS } from './vocabulary.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

const KEYS = { clientId: 'client-fake', secret: 'secret-fake' };
const TOKEN = 'token-fake';
const NOON = new Date('2026-11-22T12:00:00.000Z');
const CONNECT = 'https://connect.stripe.com';
const API = 'https://api.stripe.com';

type Reply = { status?: number; body?: unknown };
type Routes = Record<string, Reply | ((req: HttpRequest) => Reply)>;

/** What Stripe answers when she has chosen her account in test mode: a token, her id and her name. */
const connected = (livemode = false): Routes => ({
  [`POST ${CONNECT}/oauth/token`]: {
    body: { access_token: TOKEN, stripe_user_id: 'acct_fake', livemode },
  },
  [`GET ${API}/v1/account`]: { body: { settings: { dashboard: { display_name: 'Lumen Notes' } } } },
  [`POST ${CONNECT}/oauth/deauthorize`]: { body: { stripe_user_id: 'acct_fake' } },
});

const customer = (n: number, email: string | null = `c${n}@example.com`) => ({
  id: `cus_${n}`,
  name: n % 2 ? `Customer ${n}` : null,
  email,
});

/** One app that talks to the fake Stripe, and the calls the screens make. */
async function open(routes: Routes | HttpClient, env?: Record<string, string>) {
  const http: HttpClient =
    typeof routes.request === 'function' ? (routes as HttpClient) : fakeHttp(routes as Routes);
  const t: TestApp = await createProductTestApp(
    {
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
      settings: { contacts: { stripe: KEYS } },
    },
    { http, ...(env ? { env } : {}) },
  );
  const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    t.server.inject({
      method,
      url: `/v1/ext/contacts${url}`,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });
  return { t, call, http: http as HttpClient & { calls?: HttpRequest[] } };
}

/** She goes to Stripe's page and comes back with a code: what the screen does with the page's own address. */
async function comeBack(h: Awaited<ReturnType<typeof open>>, code = 'code-fake') {
  const begun = (await h.call('POST', '/stripe/begin', {})).json() as { url: string };
  const state = new URL(begun.url).searchParams.get('state');
  const back = await h.call('POST', '/stripe/return', { code, state });
  return { begun: new URL(begun.url), back: back.json() as { status: string; connection: object } };
}

describe('the page Reach sends her to', () => {
  let h: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => {
    h = await open(connected());
  });
  afterAll(() => h.t.close());

  it("is Stripe's own sign-in page, read only, back to her screen, and no call is made yet", async () => {
    const answer = (await h.call('POST', '/stripe/begin', {})).json() as { url: string };
    const begun = new URL(answer.url);
    // Opening her page asks Stripe nothing: the first call comes when she is back.
    expect(h.http.calls).toEqual([]);
    expect(begun.origin + begun.pathname).toBe(`${CONNECT}/oauth/authorize`);
    expect(Object.fromEntries(begun.searchParams)).toMatchObject({
      response_type: 'code',
      client_id: KEYS.clientId,
      scope: 'read_only',
      redirect_uri: new URL('/people/import/stripe', h.t.app.env.APE_APP_URL).href,
    });
    // The secret is Reach's own and never goes in a page address she can see.
    expect(begun.href).not.toContain(KEYS.secret);
  });
});

describe('connecting through Stripe', () => {
  let h: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => {
    // Opened on the real clock: BuffCore names a test database by the time it starts and clears
    // away ones whose name says they are old, so one made at a faked NOON is dropped a day later.
    h = await open(connected());
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOON);
  });
  afterAll(async () => {
    vi.useRealTimers();
    await h.t.close();
  });
  const calls = () => (h.http.calls ?? []).map((call) => `${call.method ?? 'GET'} ${call.url}`);

  it('trades her code with Reach’s secret, names her account, and keeps only that and the sealed token', async () => {
    const { back } = await comeBack(h);
    expect(back).toEqual({
      status: 'connected',
      connection: { account: 'Lumen Notes', connectedAt: NOON.toISOString(), readAt: null },
    });
    expect(calls()).toEqual([`POST ${CONNECT}/oauth/token`, `GET ${API}/v1/account`]);
    const [exchange, named] = h.http.calls ?? [];
    expect(exchange?.headers?.authorization).toBe(`Bearer ${KEYS.secret}`);
    expect(new URLSearchParams(exchange?.body as string).toString()).toBe(
      'grant_type=authorization_code&code=code-fake',
    );
    expect(named?.headers?.authorization).toBe(`Bearer ${TOKEN}`);
    const rows = await h.t.app.orm.em.fork().find(StripeConnectionEntity, {});
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ stripeAccountId: 'acct_fake', name: 'Lumen Notes' });
    const [sealed] = await h.t.app.orm.em
      .fork()
      .execute<{ stripe_token: string }[]>('select stripe_token from contacts_stripe_connection');
    expect(sealed?.stripe_token).not.toContain(TOKEN);
  });

  it('reads her customers page by page with her token, and nothing but names and emails reach the review', async () => {
    const first = Array.from({ length: 100 }, (_, i) => customer(i + 1));
    const second = [customer(101), customer(102, null)];
    const routes: Routes = {
      [`GET ${API}/v1/customers?limit=100`]: { body: { data: first, has_more: true } },
      [`GET ${API}/v1/customers?limit=100&starting_after=cus_100`]: {
        body: { data: second, has_more: false },
      },
    };
    const reader = await open({
      ...connected(),
      ...routes,
    });
    await comeBack(reader);
    const read = await reader.call('POST', '/imports/stripe', {});
    expect(read.statusCode, read.body).toBe(200);
    const { import: view } = read.json() as {
      import: { review: { rows: number; unusable: { name?: string }[] } };
    };
    expect(view.review.rows).toBe(102);
    expect(view.review.unusable).toEqual([expect.objectContaining({ name: '' })]);
    const asked = (reader.http.calls ?? []).filter((call) => call.url.includes('/v1/customers'));
    expect(asked.map((call) => call.url)).toEqual([
      `${API}/v1/customers?limit=100`,
      `${API}/v1/customers?limit=100&starting_after=cus_100`,
    ]);
    for (const call of asked) expect(call.headers?.authorization).toBe(`Bearer ${TOKEN}`);
    await reader.t.close();
  });

  it('reads one month of charges with her token for the investor update, and answers two numbers', async () => {
    const charges = new URL(`${API}/v1/charges`);
    charges.searchParams.set('created[gte]', String(Date.UTC(2026, 9, 1) / 1000));
    charges.searchParams.set('created[lt]', String(Date.UTC(2026, 10, 1) / 1000));
    charges.searchParams.set('limit', '100');
    const paid = {
      status: 'succeeded',
      paid: true,
      amount_captured: 4900,
      amount_refunded: 0,
      currency: 'usd',
      customer: 'cus_1',
    };
    const reader = await open({
      ...connected(),
      [`GET ${charges.href}`]: {
        body: {
          data: [
            { id: 'ch_1', ...paid },
            { id: 'ch_2', ...paid },
          ],
          has_more: false,
        },
      },
    });
    await comeBack(reader);
    const read = await reader.call('GET', '/stripe/numbers?month=2026-10');
    expect(read.json()).toEqual({ numbers: { paying: 1, revenueCents: 9800 } });
    const asked = (reader.http.calls ?? []).filter((call) => call.url.includes('/v1/charges'));
    expect(asked.map((call) => call.url)).toEqual([charges.href]);
    expect(asked[0]?.headers?.authorization).toBe(`Bearer ${TOKEN}`);
    await reader.t.close();
  });

  it('says Stripe did not answer when a page fails, keeping the connection and reading nothing', async () => {
    const down = await open({
      ...connected(),
      [`GET ${API}/v1/customers?limit=100`]: { status: 500, body: { error: 'down' } },
    });
    await comeBack(down);
    const read = await down.call('POST', '/imports/stripe', {});
    expect(read.statusCode).toBe(409);
    expect(read.json()).toMatchObject({ messageKey: 'contacts.errors.stripeFailed' });
    expect(
      ((await down.call('GET', '/stripe')).json() as { connection: { readAt: string | null } })
        .connection.readAt,
    ).toBeNull();
    await down.t.close();
  });

  it('refuses a list longer than it can bring in, rather than reading part of it', async () => {
    let page = 0;
    const known = fakeHttp(connected());
    // Stripe always has another hundred: the connection is made as usual, then the list never ends.
    const endless: HttpClient = {
      request: async (req) => {
        if (!new URL(req.url).pathname.startsWith('/v1/customers')) return known.request(req);
        const data = Array.from({ length: 100 }, (_, i) => customer(page * 100 + i));
        page += 1;
        const reply = { data, has_more: true };
        return {
          status: 200,
          headers: new Headers(),
          text: JSON.stringify(reply),
          json: <T>() => reply as T,
        };
      },
    };
    const big = await open(endless);
    await comeBack(big);
    const read = await big.call('POST', '/imports/stripe', {});
    expect(read.statusCode).toBe(409);
    expect(read.json()).toMatchObject({ messageKey: 'contacts.errors.stripeBig' });
    expect(page).toBe(Math.floor(IMPORT_MAX_ROWS / 100) + 1);
    await big.t.close();
  });
});

describe('what Stripe refuses or must not give', () => {
  it('keeps nothing when Stripe refuses the code, or says nothing useful', async () => {
    for (const reply of [
      { status: 400, body: { error: 'invalid_grant' } },
      { status: 200, body: { stripe_user_id: 'acct_fake' } },
      { status: 200, body: 'not an object' },
    ]) {
      const h = await open({ [`POST ${CONNECT}/oauth/token`]: reply });
      const { back } = await comeBack(h);
      expect(back).toEqual({ status: 'failed', connection: null });
      expect(await h.t.app.orm.em.fork().count(StripeConnectionEntity, {})).toBe(0);
      await h.t.close();
    }
  });

  it('never connects a live-mode account outside production, and gives its access back at once', async () => {
    const h = await open(connected(true));
    const { back } = await comeBack(h);
    expect(back).toEqual({ status: 'failed', connection: null });
    expect(await h.t.app.orm.em.fork().count(StripeConnectionEntity, {})).toBe(0);
    expect((h.http.calls ?? []).map((call) => call.url)).toEqual([
      `${CONNECT}/oauth/token`,
      `${CONNECT}/oauth/deauthorize`,
    ]);
    await h.t.close();
  });

  it('names the account by its id when Stripe will not say its name', async () => {
    const routes = connected();
    routes[`GET ${API}/v1/account`] = { status: 403, body: {} };
    const h = await open(routes);
    const { back } = await comeBack(h);
    expect(back).toMatchObject({ status: 'connected', connection: { account: 'acct_fake' } });
    await h.t.close();
  });

  it('falls back to the business name, and says failed when Stripe cannot be reached at all', async () => {
    const routes = connected();
    routes[`GET ${API}/v1/account`] = { body: { business_profile: { name: 'Lumen Notes LLC' } } };
    const h = await open(routes);
    expect((await comeBack(h)).back).toMatchObject({
      connection: { account: 'Lumen Notes LLC' },
    });
    await h.t.close();
    // fakeHttp refuses what it was not told about, as a network that is down does.
    const down = await open({});
    expect((await comeBack(down)).back).toEqual({ status: 'failed', connection: null });
    await down.t.close();
  });
});

describe('disconnecting through Stripe', () => {
  it('removes Reach’s access at Stripe first, then deletes the token', async () => {
    const h = await open(connected());
    await comeBack(h);
    const stopped = await h.call('DELETE', '/stripe');
    expect(stopped.json()).toEqual({ status: 'disconnected', account: 'Lumen Notes', kept: 0 });
    const last = h.http.calls?.at(-1);
    expect(last?.url).toBe(`${CONNECT}/oauth/deauthorize`);
    expect(new URLSearchParams(last?.body as string).toString()).toBe(
      `client_id=${KEYS.clientId}&stripe_user_id=acct_fake`,
    );
    expect(last?.headers?.authorization).toBe(`Bearer ${KEYS.secret}`);
    expect(await h.t.app.orm.em.fork().count(StripeConnectionEntity, {})).toBe(0);
    await h.t.close();
  });

  it('keeps the connection and says so when Stripe does not answer, so it is never called gone when it is not', async () => {
    const routes = connected();
    routes[`POST ${CONNECT}/oauth/deauthorize`] = { status: 500, body: {} };
    const h = await open(routes);
    await comeBack(h);
    const stopped = await h.call('DELETE', '/stripe');
    expect(stopped.json()).toEqual({ status: 'failed', account: 'Lumen Notes', kept: 0 });
    expect(await h.t.app.orm.em.fork().count(StripeConnectionEntity, {})).toBe(1);
    await h.t.close();
  });

  it('counts access already taken away at Stripe as gone', async () => {
    const routes = connected();
    routes[`POST ${CONNECT}/oauth/deauthorize`] = {
      status: 401,
      body: { error: 'invalid_client' },
    };
    const h = await open(routes);
    await comeBack(h);
    expect((await h.call('DELETE', '/stripe')).json()).toMatchObject({ status: 'disconnected' });
    expect(await h.t.app.orm.em.fork().count(StripeConnectionEntity, {})).toBe(0);
    await h.t.close();
  });

  it('does not take a refused key for access that is already gone', async () => {
    const routes = connected();
    routes[`POST ${CONNECT}/oauth/deauthorize`] = {
      status: 401,
      body: { error: 'invalid_api_key' },
    };
    const h = await open(routes);
    await comeBack(h);
    expect((await h.call('DELETE', '/stripe')).json()).toMatchObject({ status: 'failed' });
    await h.t.close();
  });
});

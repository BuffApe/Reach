// @vitest-environment node
// Payments start her flows (C-136): Reach reads her connected account's new events through the
// read-only connection C-110 made. The simulator's account says what happened in test mode; the live
// provider is tried against a fake HTTP client only, so no call leaves the process and every token and
// key below is made up.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, enqueue, type HttpClient, type HttpRequest } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsentEntity, ContactEntity, EventEntity } from './entity.ts';
import { forgetContact } from './forget-delete.ts';
import extension from './server.ts';
import { StripeConnectionEntity } from './stripe-entity.ts';
import { PAYMENTS_EVERY, PAYMENTS_JOB, readPaymentsJob } from './stripe-payments.ts';
import { listPage, SIM_PAYER } from './stripe-sim-events.ts';
import { identity } from './test/members.ts';
import { link, STRIPE_GRANT } from './test/stripe.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

const base = '/v1/ext/contacts';
const NOW = new Date().toISOString();

async function open(options: Parameters<typeof createProductTestApp>[1] = {}, settings?: object) {
  const t: TestApp = await createProductTestApp(
    {
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
      ...(settings ? { settings: { contacts: settings } } : {}),
    },
    options,
  );
  const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    t.server.inject({
      method,
      url: `${base}${url}`,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });
  const em = () => t.app.orm.em.fork();
  // The worker's own job, queued as its schedule queues it and run as contacts' own: every connected
  // account, once. Stripe is reached only through `outbound`, which the job's context is granted.
  const read = async () => {
    await enqueue(t.app.ctx(), PAYMENTS_JOB, {}, { key: `now-${Date.now()}-${Math.random()}` });
    await drainJobs(t.app);
  };
  return { t, call, em, read };
}

describe('reading her payments through the simulator', () => {
  let h: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => {
    h = await open();
  });
  afterAll(() => h.t.close());

  it('is the worker’s own job, every 5 minutes as a five-field cron', () => {
    expect(readPaymentsJob).toMatchObject({ name: PAYMENTS_JOB, every: PAYMENTS_EVERY });
    expect(PAYMENTS_EVERY.split(' ')).toHaveLength(5);
  });

  it('reads nothing before she connects', async () => {
    await h.read();
    expect(await h.em().count(EventEntity, {})).toBe(0);
  });

  it('makes one order_paid of a Checkout and its invoice, a trial_ended and a subscription_ended, from Stripe', async () => {
    const linked = await link((method, url, _who, payload) => h.call(method, url, payload), '');
    expect(linked.status).toBe('connected');
    await h.read();
    const events = await h.em().find(EventEntity, {}, { orderBy: { at: 'asc' } });
    expect(events.map((e) => [e.name, e.origin, e.ref])).toEqual([
      // invoice.paid and checkout.session.completed share the invoice: one payment, once.
      ['order_paid', 'stripe', 'payment:in_test_sim_pro'],
      ['trial_ended', 'stripe', 'event:evt_test_sim_03'],
      ['subscription_ended', 'stripe', 'event:evt_test_sim_04'],
    ]);
    expect(events[0]?.props).toEqual({
      plan: 'Pro',
      order_total: '$24.00',
      stripe_customer: 'cus_test_sim_iris',
    });
    // No nickname on Dana's price: the product's name.
    expect(events[1]?.props).toEqual({ plan: 'Lumen Pro', stripe_customer: 'cus_test_sim_dana' });
    const [connection] = await h.em().find(StripeConnectionEntity, {});
    expect(events.every((e) => e.sourceId === connection?.id)).toBe(true);
    expect(connection).toMatchObject({
      lastEventId: 'evt_test_sim_04',
      paymentsRefused: false,
      lastPayment: { plan: 'Pro', amount: 2400, currency: 'USD', who: SIM_PAYER.name },
    });
    expect(connection?.eventsReadAt).toBeInstanceOf(Date);
  });

  it('matches or adds the person by email, from Stripe, with no consent: a receipt is transactional', async () => {
    const [paid] = await h.em().find(EventEntity, { name: 'order_paid' });
    const person = await h.em().findOneOrFail(ContactEntity, { id: paid?.contactId as string });
    expect(person).toMatchObject({ fullName: SIM_PAYER.name, originSource: 'stripe' });
    expect(await h.em().count(ConsentEntity, { contactId: person.id })).toBe(0);
  });

  it('reads each event once: the next read adds nothing', async () => {
    await h.read();
    expect(await h.em().count(EventEntity, {})).toBe(3);
  });

  it('says the last payment read and when on the Stripe page, and lists them with Stripe as their origin', async () => {
    const stripe = (await h.call('GET', '/stripe')).json();
    expect(stripe.payments).toMatchObject({
      state: 'reading',
      last: { plan: 'Pro', amount: 2400, currency: 'USD', who: SIM_PAYER.name },
    });
    expect(stripe.payments.readAt).toEqual(expect.any(String));
    // Without her product's key, her product's events aren't listed, and Stripe's are.
    const events = (await h.call('GET', '/events?limit=50')).json();
    expect(events.source).toBeNull();
    expect(events.events.map((e: { origin: string }) => e.origin)).toEqual([
      'stripe',
      'stripe',
      'stripe',
    ]);
  });

  it('counts a payment once for each connection: connected again, it reads what happens after', async () => {
    expect((await h.call('DELETE', '/stripe')).json()).toMatchObject({ status: 'disconnected' });
    const linked = await link((method, url, _who, payload) => h.call(method, url, payload), '');
    expect(linked.status).toBe('connected');
    await h.read();
    const paid = await h.em().find(EventEntity, { name: 'order_paid' });
    expect(paid).toHaveLength(2);
    expect(new Set(paid.map((e) => e.sourceId)).size).toBe(2);
    // The same person, matched by email, not a second Iris.
    expect(new Set(paid.map((e) => e.contactId)).size).toBe(1);
  });

  it('clears the last payment when its payer is forgotten, and keeps it for anyone else', async () => {
    const personOf = async (name: string) =>
      (await h.em().findOneOrFail(ContactEntity, { fullName: name })).id;
    const [payer, dana, lena] = await Promise.all(
      [SIM_PAYER.name, 'Dana Kim', 'Lena Haugen'].map(personOf),
    );
    const [paid] = await h.em().find(EventEntity, { name: 'order_paid' });
    const accountId = paid?.accountId as string;
    const forget = (id: string | undefined) =>
      forgetContact({ ...h.t.app.ctx(), em: h.em() } as never, {
        type: 'contact',
        id: id as string,
        accountId,
        anonymousId: 'forgotten',
      });
    const last = async () => (await h.call('GET', '/stripe')).json().payments.last;
    // It keeps who paid by their ID, never shown.
    const [kept] = await h.em().find(StripeConnectionEntity, {});
    expect(kept?.lastPayment?.personId).toBe(payer);
    expect(await last()).not.toHaveProperty('personId');
    await forget(dana);
    expect(await last()).toMatchObject({ who: SIM_PAYER.name });
    await forget(payer);
    expect(await last()).toBeNull();
    // Nothing left to clear: forgetting again changes nothing.
    await forget(payer);
    // One kept before it carried the ID goes too, matched by the name it says; one naming nobody stays.
    const keepOld = async (who: string) => {
      const em = h.em();
      const row = await em.findOneOrFail(StripeConnectionEntity, { accountId });
      row.lastPayment = { plan: '', amount: 100, currency: 'USD', who, at: NOW };
      await em.flush();
    };
    await keepOld('');
    await forget(payer);
    expect(await last()).toMatchObject({ who: '' });
    await keepOld('Lena Haugen');
    await forget(lena);
    expect(await last()).toBeNull();
  });
});

describe('each way Stripe tells it, against a fake client', () => {
  const now = Math.floor(Date.now() / 1000) + 60;
  let down = false;
  let refused = false;
  const reply = (code: number, body: unknown) => ({
    status: code,
    headers: new Headers(),
    text: JSON.stringify(body),
    json: <T>() => body as T,
  });
  const event = (id: string, type: string, object: object, n: number) => ({
    id,
    type,
    created: now + n,
    data: { object },
  });
  const first = [
    // A Checkout paid by its PaymentIntent, its plan in its line items, its person only on the customer.
    event(
      'evt_a',
      'checkout.session.completed',
      {
        id: 'cs_a',
        payment_status: 'paid',
        amount_total: 1000,
        currency: 'eur',
        customer: 'cus_zed',
        invoice: null,
        payment_intent: 'pi_a',
      },
      0,
    ),
    // An invoice with no plan Stripe will name.
    event(
      'evt_b',
      'invoice.paid',
      {
        id: 'in_b',
        amount_paid: 500,
        currency: 'eur',
        customer_email: 'noplan@example.com',
        lines: { data: [{ price: { nickname: null, product: 'prod_gone' } }] },
      },
      1,
    ),
  ];
  const second = [
    // Nobody Stripe can name: passed over.
    event('evt_c', 'customer.subscription.deleted', { id: 'sub_c', customer: 'cus_nobody' }, 2),
    // A price Stripe gives no product for.
    event(
      'evt_d',
      'invoice.paid',
      { id: 'in_d', amount_paid: 700, currency: 'eur', customer_email: 'bare@example.com' },
      3,
    ),
    // Nothing to start.
    event('evt_e', 'customer.subscription.updated', { id: 'sub_e' }, 4),
    // A Checkout whose line items Stripe won't give, and a product it gives no name for.
    event(
      'evt_f',
      'checkout.session.completed',
      {
        id: 'cs_f',
        payment_status: 'paid',
        amount_total: 300,
        currency: 'eur',
        invoice: { id: 'in_f' },
        customer_details: { email: 'f@example.com', name: 'Fay' },
      },
      5,
    ),
    event(
      'evt_g',
      'invoice.paid',
      {
        id: 'in_g',
        amount_paid: 200,
        currency: 'eur',
        customer_email: 'g@example.com',
        lines: { data: [{ price: { nickname: null, product: {} } }] },
      },
      6,
    ),
  ];
  const stripe: HttpClient = {
    request: async (req) => {
      const url = new URL(req.url);
      if (url.pathname === '/oauth/token') {
        return reply(200, {
          access_token: 'token-fake',
          stripe_user_id: 'acct_f',
          livemode: false,
        });
      }
      if (url.pathname === '/v1/account') return reply(200, { settings: {} });
      if (url.pathname === '/v1/events') {
        if (down) return reply(500, {});
        if (refused) return reply(401, { error: { type: 'invalid_request_error' } });
        const listed = listPage([...first, ...second].reverse(), url);
        return reply(listed.status, listed.body);
      }
      if (url.pathname === '/v1/checkout/sessions/cs_a/line_items') {
        return reply(200, { data: [{ price: { nickname: null, product: { name: 'Annual' } } }] });
      }
      if (url.pathname === '/v1/customers/cus_zed') {
        return reply(200, { email: 'zed@example.com', name: 'Zed Park' });
      }
      return reply(404, {});
    },
  };
  let h: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => {
    h = await open(
      { http: stripe },
      { stripe: { clientId: 'client-fake', secret: 'secret-fake' } },
    );
    const begun = (await h.call('POST', '/stripe/begin', {})).json() as { url: string };
    const state = new URL(begun.url).searchParams.get('state');
    await h.call('POST', '/stripe/return', { code: 'code-fake', state });
  });
  afterAll(() => h.t.close());

  it('reads every page, and keeps what each event says it can', async () => {
    await h.read();
    const events = await h.em().find(EventEntity, {}, { orderBy: { at: 'asc' } });
    expect(events.map((e) => [e.ref, e.props])).toEqual([
      ['payment:pi_a', { plan: 'Annual', order_total: '€10.00', stripe_customer: 'cus_zed' }],
      ['payment:in_b', { order_total: '€5.00' }],
      ['payment:in_d', { order_total: '€7.00' }],
      ['payment:in_f', { order_total: '€3.00' }],
      ['payment:in_g', { order_total: '€2.00' }],
    ]);
    const zed = await h.em().findOneOrFail(ContactEntity, { id: events[0]?.contactId as string });
    expect(zed.fullName).toBe('Zed Park');
    const [connection] = await h.em().find(StripeConnectionEntity, {});
    // The last one read is the last one listed, even one that starts nothing.
    expect(connection).toMatchObject({
      lastEventId: 'evt_g',
      lastPayment: { plan: '', amount: 200, currency: 'EUR', who: 'g@example.com' },
    });
  });

  it('changes nothing when Stripe doesn’t answer, and reads again next time', async () => {
    const [before] = await h.em().find(StripeConnectionEntity, {});
    down = true;
    await h.read();
    const [after] = await h.em().find(StripeConnectionEntity, {});
    expect(after?.eventsReadAt).toEqual(before?.eventsReadAt);
    expect(after?.paymentsRefused).toBe(false);
    down = false;
  });

  it('marks the connection when Stripe says its token no longer reads', async () => {
    refused = true;
    await h.read();
    expect((await h.call('GET', '/stripe')).json().payments).toMatchObject({ state: 'unreadable' });
  });
});

describe('more than 1,000 events in one read, against a fake client (C-143)', () => {
  const now = Math.floor(Date.now() / 1000) + 60;
  const reply = (code: number, body: unknown) => ({
    status: code,
    headers: new Headers(),
    text: JSON.stringify(body),
    json: <T>() => body as T,
  });
  /** Her account's events, oldest first: mostly ones that start nothing, a payment now and then. */
  const told: { id: string; type: string; created: number; data: { object: object } }[] = [];
  const paidAt = new Set<number>();
  const happen = (count: number, payments: number[]) => {
    for (const n of payments) paidAt.add(told.length + n);
    for (let i = 1; i <= count; i += 1) {
      const n = told.length + 1;
      told.push({
        id: `evt_${String(n).padStart(5, '0')}`,
        created: now + n,
        ...(paidAt.has(n)
          ? {
              type: 'invoice.paid',
              data: {
                object: {
                  id: `in_${n}`,
                  amount_paid: 100,
                  currency: 'eur',
                  customer_email: `p${n}@example.com`,
                },
              },
            }
          : { type: 'customer.subscription.updated', data: { object: { id: `sub_${n}` } } }),
      });
    }
  };
  const turns: string[] = [];
  let failOnTurn = 0;
  const stripe: HttpClient = {
    request: async (req) => {
      const url = new URL(req.url);
      if (url.pathname === '/oauth/token') {
        return reply(200, {
          access_token: 'token-fake',
          stripe_user_id: 'acct_m',
          livemode: false,
        });
      }
      if (url.pathname === '/v1/account') return reply(200, { settings: {} });
      if (url.pathname === '/v1/events') {
        turns.push(url.searchParams.get('ending_before') ? 'newer' : 'older');
        if (failOnTurn && turns.length === failOnTurn) return reply(500, {});
        const since = Number(url.searchParams.get('created[gte]') ?? 0);
        const listed = listPage(told.filter((one) => one.created >= since).reverse(), url);
        return reply(listed.status, listed.body);
      }
      return reply(404, {});
    },
  };
  let h: Awaited<ReturnType<typeof open>>;
  const connection = async () => (await h.em().find(StripeConnectionEntity, {}))[0];
  const paidRefs = async () =>
    (await h.em().find(EventEntity, {}, { orderBy: { at: 'asc' } })).map((e) => e.ref);
  beforeAll(async () => {
    h = await open(
      { http: stripe },
      { stripe: { clientId: 'client-fake', secret: 'secret-fake' } },
    );
    const begun = (await h.call('POST', '/stripe/begin', {})).json() as { url: string };
    const state = new URL(begun.url).searchParams.get('state');
    await h.call('POST', '/stripe/return', { code: 'code-fake', state });
  });
  afterAll(() => h.t.close());

  it('reads all 1,250 of a first read, oldest first, the oldest payment too', async () => {
    happen(1250, [1, 400, 1001, 1250]);
    await h.read();
    expect(await paidRefs()).toEqual([
      'payment:in_1',
      'payment:in_400',
      'payment:in_1001',
      'payment:in_1250',
    ]);
    // Back to the oldest page (13 of a hundred), then on to the newest (12 more).
    expect(turns.filter((one) => one === 'older')).toHaveLength(13);
    expect(turns.filter((one) => one === 'newer')).toHaveLength(12);
    expect(await connection()).toMatchObject({ lastEventId: 'evt_01250' });
  });

  it('goes on from the last one read: 1,100 more, with Stripe gone quiet partway, none skipped', async () => {
    turns.length = 0;
    happen(1100, [1, 150, 250, 1100]);
    // The third page doesn't come: the two before it are read, and the cursor stays at their last.
    failOnTurn = 3;
    await h.read();
    expect(await connection()).toMatchObject({ lastEventId: 'evt_01450' });
    expect((await paidRefs()).slice(4)).toEqual(['payment:in_1251', 'payment:in_1400']);
    failOnTurn = 0;
    await h.read();
    expect((await paidRefs()).slice(4)).toEqual([
      'payment:in_1251',
      'payment:in_1400',
      'payment:in_1500',
      'payment:in_2350',
    ]);
    expect(await connection()).toMatchObject({ lastEventId: 'evt_02350' });
    // Nothing new: one look, nothing read twice.
    turns.length = 0;
    await h.read();
    expect(turns).toEqual(['newer']);
    expect(await h.em().count(EventEntity, {})).toBe(8);
  });

  it('reads on from its moment when Stripe no longer keeps the last one read', async () => {
    const em = h.em();
    const [row] = await em.find(StripeConnectionEntity, {});
    if (!row) throw new Error('Expected a connection');
    row.lastEventId = 'evt_gone';
    await em.flush();
    happen(3, [2]);
    await h.read();
    expect(await connection()).toMatchObject({ lastEventId: 'evt_02353' });
    expect((await paidRefs()).at(-1)).toBe('payment:in_2352');
    expect(await h.em().count(EventEntity, {})).toBe(9);
  });
});

describe('a start her waitlist records', () => {
  let h: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => {
    h = await open();
  });
  afterAll(() => h.t.close());

  it('is kept once for its ref, with the waitlist as its origin, about the person named', async () => {
    const person = (
      await h.call('POST', '/people', { email: 'priya@example.com', name: 'Priya', tags: [] })
    ).json() as { person: { id: string } };
    const start = {
      name: 'waitlist_joined',
      origin: 'waitlist',
      source: '01928c6e-0000-7000-8000-0000000000c1',
      ref: 'waitlist:place-1',
      personId: person.person.id,
      created: true,
      properties: { position: 3, waitlist: 'Lumen Teams' },
    };
    expect((await h.call('POST', '/events/start', start)).json()).toEqual({ kept: true });
    expect((await h.call('POST', '/events/start', start)).json()).toEqual({ kept: false });
    const events = await h.em().find(EventEntity, {});
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      name: 'waitlist_joined',
      origin: 'waitlist',
      ref: 'waitlist:place-1',
      contactId: person.person.id,
      props: { position: 3, waitlist: 'Lumen Teams' },
    });
  });
});

describe('reading her payments from Stripe itself, against a fake client', () => {
  const KEYS = { clientId: 'client-fake', secret: 'secret-fake' };
  const TOKEN = 'token-fake';
  let status = 200;
  const asked: HttpRequest[] = [];
  const reply = (code: number, body: unknown) => ({
    status: code,
    headers: new Headers(),
    text: JSON.stringify(body),
    json: <T>() => body as T,
  });
  const paid = {
    id: 'evt_1',
    type: 'invoice.paid',
    created: Math.floor(Date.now() / 1000) + 60,
    data: {
      object: {
        id: 'in_1',
        amount_paid: 50000,
        currency: 'jpy',
        customer: 'cus_1',
        customer_email: 'ken@example.com',
        customer_name: 'Ken',
        lines: { data: [{ price: { nickname: null, product: 'prod_1' } }] },
      },
    },
  };
  // Stripe as the connection sees it: the sign-in, her account, her events and the product paid for.
  const stripe: HttpClient = {
    request: async (req) => {
      asked.push(req);
      const url = new URL(req.url);
      if (url.pathname === '/oauth/token') {
        return reply(200, { access_token: TOKEN, stripe_user_id: 'acct_fake', livemode: false });
      }
      if (url.pathname === '/v1/account') return reply(200, { settings: {} });
      if (url.pathname === '/v1/events') {
        return status === 200
          ? reply(200, { data: [paid], has_more: false })
          : reply(status, { error: { type: 'permission_error' } });
      }
      if (url.pathname === '/v1/products/prod_1') return reply(200, { name: 'Team plan' });
      return reply(404, {});
    },
  };
  let h: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => {
    h = await open({ http: stripe }, { stripe: KEYS });
    const begun = (await h.call('POST', '/stripe/begin', {})).json() as { url: string };
    const state = new URL(begun.url).searchParams.get('state');
    await h.call('POST', '/stripe/return', { code: 'code-fake', state });
  });
  afterAll(() => h.t.close());

  it('lists the account’s events with the read-only token, by GET only, since it was connected', async () => {
    await h.read();
    const events = asked.filter((req) => new URL(req.url).pathname === '/v1/events');
    expect(events).toHaveLength(1);
    const url = new URL(events[0]?.url as string);
    expect(events[0]?.method ?? 'GET').toBe('GET');
    expect(events[0]?.headers?.authorization).toBe(`Bearer ${TOKEN}`);
    expect(url.searchParams.getAll('types[]')).toEqual([
      'checkout.session.completed',
      'invoice.paid',
      'customer.subscription.updated',
      'customer.subscription.deleted',
    ]);
    expect(url.searchParams.get('created[gte]')).toEqual(expect.stringMatching(/^\d+$/));
    // Nothing but reads, and only from Stripe's own API.
    for (const req of asked.slice(2)) {
      expect(req.method ?? 'GET').toBe('GET');
      expect(new URL(req.url).host).toBe('api.stripe.com');
    }
  });

  it('formats the total in its own currency, and names the plan by the product', async () => {
    const [event] = await h.em().find(EventEntity, {});
    expect(event).toMatchObject({ name: 'order_paid', origin: 'stripe', ref: 'payment:in_1' });
    expect(event?.props).toEqual({
      plan: 'Team plan',
      order_total: '¥50,000',
      stripe_customer: 'cus_1',
    });
  });

  it('says a connection Stripe won’t list events for is unreadable, and stops reading it', async () => {
    status = 403;
    await h.read();
    expect((await h.call('GET', '/stripe')).json().payments).toMatchObject({ state: 'unreadable' });
    const before = asked.length;
    await h.read();
    expect(asked.length).toBe(before);
  });
});

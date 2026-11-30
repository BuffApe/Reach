// @vitest-environment node
// Bringing her Stripe customers in (C-010). Stripe is the simulator's made-up customers behind a
// connection made the way she makes it (C-110): nothing leaves the process, and no key is read or written.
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
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsentEntity, ContactEntity, ImportRowEntity } from './entity.ts';
import { runImport } from './import-run.ts';
import { alreadyIn } from './import-stripe.ts';
import { openStripe } from './imports.ts';
import extension from './server.ts';
import { providerOf } from './stripe.ts';
import { FAKE_CUSTOMERS, SIM_ACCOUNT, simulator } from './stripe-simulator.ts';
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

const WES = '01928c6e-0000-7000-8000-0000000000a3';
const NOBODY = '01928c6e-0000-7000-8000-0000000000ee';

/** Made-up people already in her list from a spreadsheet; the fake's Dana and Jamal are not. */
const BETA = [
  'Email,Name,Newsletter',
  'priya.nair@example.com,Priya Nair,yes',
  'marcus.bell@example.com,,',
  'hana.okafor@example.com,Hana Okafor,no',
  'lena.haugen@example.com,Lena Haugen,unsubscribed',
].join('\n');

interface View {
  id: string;
  source: string;
  status: string;
  file: string;
  tag: string;
  emailFound: boolean;
  review: {
    rows: number;
    people: number;
    merged: number;
    unusable: { row: number; reason: string; name?: string }[];
    said: number;
    blank: number;
  };
  answer: string | null;
  where: string;
  result: { agreed: number; waiting: number } | null;
}
interface Person {
  id: string;
  name: string;
  email: string;
  tags: string[];
  origin: { source: string; detail: string };
  consent: { channel: string; state: string; source: string | null; evidence: string | null }[];
}

/** One test app with her spreadsheet people in, and the calls the screens make. */
function harness() {
  let t: TestApp;
  const base = '/v1/ext/contacts';
  const call = (method: 'GET' | 'POST', url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const connect = async () => {
    const made = await call('POST', `${base}/imports/stripe`, member, {});
    expect(made.statusCode, made.body).toBe(200);
    return (made.json() as { import: View }).import;
  };
  const finish = async (id: string, body: object = {}) => {
    const started = await call('POST', `${base}/imports/${id}/start`, member, body);
    expect(started.statusCode, started.body).toBe(200);
    await drainJobs(t.app);
    return ((await call('GET', `${base}/imports/${id}`)).json() as { import: View }).import;
  };
  const standing = async (email: string) => {
    const list = (
      (await call('GET', `${base}/people?limit=100`)).json() as {
        items: { id: string; email: string }[];
      }
    ).items;
    const found = list.find((person) => person.email.toLowerCase() === email.toLowerCase());
    expect(found, email).toBeDefined();
    const read = await call('GET', `${base}/people/${found?.id}`);
    return (read.json() as { person: Person }).person;
  };
  const said = async (email: string) =>
    (await standing(email)).consent.find((row) => row.channel === 'email');
  const setup = async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, [{ userId: WES, role: 'watcher' }]);
    const made = await call('POST', `${base}/imports`, member, {
      file: 'beta-users.csv',
      text: BETA,
    });
    const view = (made.json() as { import: View }).import;
    await call('POST', `${base}/imports/${view.id}/start`, member, { answer: 'unsure' });
    await drainJobs(t.app);
    // Her Stripe account is connected the way she connects it: Stripe's page, and the way back.
    expect((await link(call, base)).status).toBe('connected');
  };
  const close = async () => t?.close();
  return {
    call,
    connect,
    finish,
    standing,
    said,
    setup,
    close,
    base,
    app: () => t.app,
  };
}

describe('the review of her Stripe customers', () => {
  const h = harness();
  beforeAll(h.setup);
  afterAll(h.close);

  it('reads the customers, tags them paying, names the two with no email and adds nobody', async () => {
    const view = await h.connect();
    expect(view).toMatchObject({
      source: 'stripe',
      status: 'matching',
      file: 'Stripe',
      tag: 'paying',
      emailFound: true,
      answer: null,
    });
    // Eight customers: four are already in her list (matched by email, however it is written),
    // two are new and two have no email. Stripe says nothing about email, so nobody has said yes.
    expect(view.review).toEqual({
      rows: 8,
      people: 2,
      merged: 4,
      unusable: [
        { row: 8, reason: 'noEmail', name: 'Kai Ventures LLC' },
        { row: 9, reason: 'noEmail', name: 'R. Osei' },
      ],
      said: 0,
      blank: 2,
    });
    const list = await h.call('GET', `${h.base}/people?limit=100`);
    expect((list.json() as { total: number }).total).toBe(4);
  });

  it('is read again the same way, and only an owner or teammate may connect', async () => {
    const view = await h.connect();
    const again = await h.call('GET', `${h.base}/imports/${view.id}`);
    expect((again.json() as { import: View }).import.review).toEqual(view.review);
    const watcher = await h.call('POST', `${h.base}/imports/stripe`, { ...member, id: WES }, {});
    expect(watcher.statusCode).toBe(403);
    const missing = await h.call('GET', `${h.base}/imports/${NOBODY}`);
    expect(missing.statusCode).toBe(404);
  });

  it('brings the new ones in as not yet, names Stripe as their source, and leaves the rest as they were', async () => {
    const view = await h.connect();
    const done = await h.finish(view.id, { answer: 'unsure' });
    expect(done).toMatchObject({ status: 'done', result: { agreed: 0, waiting: 2 } });
    // The counts do not change once they are in: the same two are new, the same four were there.
    expect(done.review).toMatchObject({ people: 2, merged: 4, blank: 2 });

    for (const email of ['dana.kim@example.com', 'jamal.reid@example.com']) {
      const person = await h.standing(email);
      expect(person.tags).toEqual(['paying']);
      expect(person.origin).toMatchObject({ source: 'stripe', detail: 'Stripe' });
      // Paying is not a yes: they have not answered.
      expect(await h.said(email)).toMatchObject({ state: 'unknown', source: null });
    }

    // Everyone already there is matched by email: tagged paying, still one person, answers untouched.
    const priya = await h.standing('priya.nair@example.com');
    expect(priya.tags.sort()).toEqual(['beta user', 'paying']);
    expect(priya.origin).toMatchObject({ source: 'spreadsheet' });
    expect(await h.said('priya.nair@example.com')).toMatchObject({
      state: 'agreed',
      source: 'import',
    });
    expect(await h.said('hana.okafor@example.com')).toMatchObject({ state: 'not-agreed' });
    expect(await h.said('lena.haugen@example.com')).toMatchObject({ state: 'stopped' });
    expect(await h.said('marcus.bell@example.com')).toMatchObject({ state: 'unknown' });
    const marcus = await h.standing('marcus.bell@example.com');
    expect(marcus.name).toBe('Marcus Bell');

    const total = (await h.call('GET', `${h.base}/people?limit=100`)).json() as { total: number };
    expect(total.total).toBe(6);

    // The customers without an email are named in the review and never became anyone.
    const rows = await h
      .app()
      .orm.em.fork()
      .find(ImportRowEntity, { jobId: view.id }, { orderBy: { rowNumber: 'asc' } });
    expect(rows.filter((row) => row.problem === 'noEmail').map((row) => row.cells)).toEqual([
      ['Kai Ventures LLC', ''],
      ['R. Osei', ''],
    ]);
    expect(rows.filter((row) => row.contactId !== null)).toHaveLength(6);
  });

  it('now finds everyone already in her list, and a second import changes no answer', async () => {
    const view = await h.connect();
    expect(view.review).toMatchObject({ people: 0, merged: 6, blank: 0 });
    const before = await h.app().orm.em.fork().count(ConsentEntity, {});
    const done = await h.finish(view.id, { answer: 'yes', where: 'Stripe page' });
    expect(done.result).toEqual({ agreed: 0, waiting: 0 });
    // Her yes is for the people who are new: nobody already there turns into a yes, and a stop stays.
    expect(await h.app().orm.em.fork().count(ConsentEntity, {})).toBe(before);
    expect(await h.said('dana.kim@example.com')).toMatchObject({ state: 'unknown' });
    expect(await h.said('lena.haugen@example.com')).toMatchObject({ state: 'stopped' });
  });

  it('runs again safely', async () => {
    const view = await h.connect();
    await h.finish(view.id);
    const before = await h.app().orm.em.fork().count(ContactEntity, {});
    await runImport(h.app().ctx(), view.id);
    expect(await h.app().orm.em.fork().count(ContactEntity, {})).toBe(before);
  });
});

describe('her yes for the Stripe customers who are new', () => {
  const h = harness();
  beforeAll(h.setup);
  afterAll(h.close);

  it('says yes for the new ones only when she chooses, with her note, and never over what was there', async () => {
    const view = await h.connect();
    const done = await h.finish(view.id, { answer: 'yes', where: 'Checkout page' });
    expect(done).toMatchObject({
      answer: 'yes',
      where: 'Checkout page',
      result: { agreed: 2, waiting: 0 },
    });
    for (const email of ['dana.kim@example.com', 'jamal.reid@example.com']) {
      expect(await h.said(email)).toMatchObject({
        state: 'agreed',
        source: 'owner',
        evidence: 'Checkout page',
      });
    }
    // Marcus never answered and was already there: Stripe's customer list is not his answer, nor is hers.
    expect(await h.said('marcus.bell@example.com')).toMatchObject({ state: 'unknown' });
    expect(await h.said('hana.okafor@example.com')).toMatchObject({ state: 'not-agreed' });
    expect(await h.said('lena.haugen@example.com')).toMatchObject({ state: 'stopped' });
  });
});

describe('the simulator', () => {
  const h = harness();
  beforeAll(h.setup);
  afterAll(h.close);

  it('serves the same made-up customers each time, and nothing outside development and tests', async () => {
    expect(await simulator.customers({} as never, SIM_ACCOUNT.token)).toEqual(FAKE_CUSTOMERS);
    // A token that is not its own reads nothing.
    expect(await simulator.customers({} as never, 'another')).toBeNull();
    const ctx = h.app().ctx();
    const where = (APE_ENV: string) =>
      ({ ...ctx, app: { ...ctx.app, env: { ...ctx.app.env, APE_ENV } } }) as typeof ctx;
    expect(providerOf(where('development'))).toBe(simulator);
    expect(providerOf(where('test'))).toBe(simulator);
    for (const env of ['staging', 'production']) expect(providerOf(where(env))).toBeNull();
    // Connected here, but where a customer reaches there is no one to read: it says so.
    await expect(
      openStripe(where('production'), {
        accountId: ACCOUNT,
        userId: 'u',
        role: 'owner',
      }),
    ).rejects.toMatchObject({ status: 409, messageKey: 'contacts.errors.stripeOff' });
  });

  it('counts nobody as already in her list when there is nobody to look for', async () => {
    expect(await alreadyIn({} as never, {} as never, [])).toBe(0);
  });

  it('serves no real person: every address is on the example domain', () => {
    for (const customer of FAKE_CUSTOMERS) {
      if (customer.email) expect(customer.email.toLowerCase()).toMatch(/@example\.com$/);
    }
  });
});

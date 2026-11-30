// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { migrateUp, revertModule } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, type Ctx, offered } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createCheckout } from './checkout.ts';
import { CheckoutEntity } from './entity.ts';
import { deleteTopups, exportTopups } from './privacy.ts';
import { activeProvider, providerOf } from './provider.ts';
import extension from './server.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';

// This package tests its own small product, independent of any product that adds it.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { topup: { package: 'topup-extension', reads: [], hosts: [] } },
});

const BASE = '/v1/ext/topup/checkouts';
const BACK = '/balance/add';
const ACCOUNT = MINIMAL.account.id;
const NOT_THERE = '01928c6e-0000-7000-8000-00000000dead';

describe('topup with the simulator (development and tests)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedTeam(t);
  });
  afterAll(() => t?.close());

  const call = (
    method: 'GET' | 'POST',
    url: string,
    as: object | null = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: as ? actAs(as as never) : {},
      ...(payload ? { payload } : {}),
    });
  const create = (body: object = {}, as: object | null = member) =>
    call('POST', BASE, as, {
      amountCents: 2000,
      reference: 'reach.topup',
      returnPath: BACK,
      ...body,
    });
  const check = (id: string, as: object | null = member) =>
    call('POST', `${BASE}/${id}/check`, as, {});
  const simulate = (id: string, outcome: string) =>
    call('POST', `${BASE}/${id}/simulate`, member, { outcome });
  const rows = () => t.app.orm.em.fork().find(CheckoutEntity, {});

  const topupSet = () => {
    const set = t.app.migrationSets().find(({ module }) => module === 'topup');
    if (!set) throw new Error('Missing extension migration');
    return set;
  };

  it('round-trips its migrations: up, down, up', async () => {
    const set = topupSet();
    const em = t.app.orm.em.fork();
    const down = await revertModule(em, set);
    expect(down.length).toBeGreaterThan(0);
    expect(await em.execute('select to_regclass(?) as name', ['topup_checkout'])).toEqual([
      { name: null },
    ]);
    expect(await migrateUp(em, [set])).toEqual(down.reverse());
  });

  it('keeps the rows of the table it had as `payments`, and forgets that key’s first migration', async () => {
    const set = topupSet();
    const em = t.app.orm.em.fork();
    await revertModule(em, set);
    // A database from before the rename: the old table, one paid top-up in it, the old key's record.
    await em.execute(
      `create table "payments_checkout" ("id" uuid not null, "account_id" uuid not null, "amount_cents" int not null, "reference" text not null, "provider" text not null, "provider_id" text null, "status" text not null default 'open', "created_at" timestamptz not null, "settled_at" timestamptz null, primary key ("id"))`,
    );
    await em.execute(
      `create index "payments_checkout_account_id_index" on "payments_checkout" ("account_id")`,
    );
    await em.execute(
      `alter table "payments_checkout" add constraint "payments_checkout_provider_check" check ("provider" in ('simulator', 'stripe'))`,
    );
    await em.execute(
      `alter table "payments_checkout" add constraint "payments_checkout_status_check" check ("status" in ('open', 'paid', 'failed'))`,
    );
    await em.execute(
      `insert into "payments_checkout" values ('01928c6e-0000-7000-8000-0000000000a1', ?, 1000, 'reach.topup', 'simulator', 'sim_old', 'paid', now(), now())`,
      [ACCOUNT],
    );
    await em.execute(
      `insert into app_migrations (module, name) values ('payments', '0001-init') on conflict do nothing`,
    );

    expect(await migrateUp(em, [set])).toEqual(['topup/0001-init']);

    expect(await em.execute('select to_regclass(?) as name', ['payments_checkout'])).toEqual([
      { name: null },
    ]);
    const kept = await em.execute(`select status, amount_cents from "topup_checkout"`);
    expect(kept).toEqual([{ status: 'paid', amount_cents: 1000 }]);
    expect(await em.execute(`select name from app_migrations where module = 'payments'`)).toEqual(
      [],
    );
    // Left as a database that never had the old table: the next test starts from an empty one.
    await em.execute(`delete from "topup_checkout"`);
  });

  it('offers opening a payment and asking how it went, calls no host, and holds no person data', () => {
    expect(extension.extension?.offers).toEqual([
      'topup.create_checkout',
      'topup.check_checkout',
      'topup.list_failed_checkouts',
    ]);
    expect(offered(t.app, 'topup.create_checkout')).toBe(true);
    expect(offered(t.app, 'topup.simulate_checkout')).toBe(false);
    expect(extension.extension?.hosts).toEqual([]);
    expect(extension.extension?.places ?? []).toEqual([]);
    expect(extension.extension?.reads).toEqual([]);
  });

  it('opens a checkout whose page to pay on is the way back, with its id on it', async () => {
    const made = await create();
    expect(made.statusCode, made.body).toBe(200);
    const { status, checkout, url } = made.json();
    expect(status).toBe('created');
    expect(checkout).toMatchObject({ status: 'open', amountCents: 2000, reference: 'reach.topup' });
    const back = new URL(url);
    expect(back.pathname).toBe(BACK);
    expect(back.searchParams.get('checkout')).toBe(checkout.id);
    // The way back is the app's own address, from the environment.
    expect(back.origin).toBe(new URL(t.app.env.APE_APP_URL).origin);
    const stored = (await rows()).find(({ id }) => id === checkout.id);
    expect(stored).toMatchObject({
      accountId: ACCOUNT,
      provider: 'simulator',
      status: 'open',
      settledAt: null,
    });
  });

  it('says it was paid when asked, and says the same however often it is asked', async () => {
    const { checkout } = (await create()).json();
    const first = (await check(checkout.id)).json();
    expect(first.checkout).toMatchObject({ id: checkout.id, status: 'paid' });
    expect((await check(checkout.id)).json()).toEqual(first);
    expect((await rows()).find(({ id }) => id === checkout.id)?.settledAt).toBeInstanceOf(Date);
  });

  it('fails a payment it was told to fail, and cannot be told again once it is settled', async () => {
    const { checkout } = (await create()).json();
    const told = (await simulate(checkout.id, 'failed')).json();
    expect(told).toMatchObject({ simulated: true, checkout: { status: 'failed' } });
    expect((await check(checkout.id)).json().checkout.status).toBe('failed');
    const again = (await simulate(checkout.id, 'paid')).json();
    expect(again).toMatchObject({ simulated: false, checkout: { status: 'failed' } });
  });

  it('finds nothing for a payment that is not the workspace’s', async () => {
    const em = t.app.orm.em.fork();
    const other = em.create(CheckoutEntity, {
      accountId: '01928c6e-0000-7000-8000-00000000ffff',
      amountCents: 1000,
      reference: 'someone.else',
      provider: 'simulator',
      providerId: 'sim_x',
      status: 'open',
      settledAt: null,
    });
    await em.flush();
    expect((await check(other.id)).statusCode).toBe(404);
    expect((await simulate(other.id, 'paid')).statusCode).toBe(404);
    expect((await check(NOT_THERE)).statusCode).toBe(404);
  });

  it('refuses an amount that is too small or too large, a reference that is not a key, and a way back to another site', async () => {
    for (const bad of [
      { amountCents: 49 },
      { amountCents: 1_000_001 },
      { reference: 'Reach Top Up' },
      { returnPath: 'https://evil.example/' },
      { returnPath: '//evil.example' },
      { returnPath: '/\\evil.example' },
      { returnPath: 'balance/add' },
    ]) {
      expect((await create(bad)).statusCode, JSON.stringify(bad)).toBe(400);
    }
  });

  it('lists the payments that failed, across workspaces, for Reach’s staff alone (C-129)', async () => {
    const failed = (await create({ amountCents: 5000 })).json().checkout.id as string;
    const paid = (await create({ amountCents: 1000 })).json().checkout.id as string;
    await simulate(failed, 'failed');
    await simulate(paid, 'paid');
    const url = '/v1/ext/topup/admin/checkouts/failed';
    const read = await call('GET', url, owner);
    expect(read.statusCode).toBe(200);
    const items = read.json().items as { id: string; accountId: string; amountCents: number }[];
    expect(items.map((item) => item.id)).toContain(failed);
    expect(items.map((item) => item.id)).not.toContain(paid);
    expect(items.find((item) => item.id === failed)).toMatchObject({
      accountId: ACCOUNT,
      amountCents: 5000,
    });
    // Only Reach's operators: a member, Maya included, is refused.
    expect((await call('GET', url, member)).statusCode).toBe(403);
  });

  it('keeps every payment to the Owner: a Teammate and a Watcher are refused, naming the action (C-125)', async () => {
    const opened = (await create()).json().checkout.id as string;
    for (const [who, name] of [
      [asTeammate, 'a Teammate'],
      [asWatcher, 'a Watcher'],
    ] as const) {
      for (const [res, key] of [
        [await create({}, who), 'topup.create_checkout'],
        [await check(opened, who), 'topup.check_checkout'],
        [
          await call('POST', `${BASE}/${opened}/simulate`, who, { outcome: 'paid' }),
          'topup.simulate_checkout',
        ],
      ] as const) {
        expect(res.statusCode, `${name}: ${key}`).toBe(403);
        expect(res.json().details).toEqual({ right: key });
      }
    }
    // Still the Owner's own: nothing above opened or settled anything.
    expect((await rows()).length).toBeGreaterThanOrEqual(1);
    expect((await check(opened)).statusCode).toBe(200);
  });

  it('refuses an operator, and a caller who is not signed in', async () => {
    const id = NOT_THERE;
    expect((await create({}, owner)).statusCode).toBe(403);
    expect((await check(id, owner)).statusCode).toBe(403);
    expect((await create({}, null)).statusCode).toBe(401);
    expect((await check(id, null)).statusCode).toBe(401);
    expect(
      (await call('POST', `${BASE}/${id}/simulate`, null, { outcome: 'paid' })).statusCode,
    ).toBe(401);
  });

  it("exports and deletes only the requested account's payments", async () => {
    const other = '01928c6e-0000-7000-8000-00000000eeee';
    const em = t.app.orm.em.fork();
    em.create(CheckoutEntity, {
      accountId: other,
      amountCents: 1000,
      reference: 'someone.else',
      provider: 'simulator',
      providerId: null,
      status: 'paid',
      settledAt: new Date(),
    });
    await em.flush();
    const people = { accountId: ACCOUNT, userIds: [MINIMAL.member.id], subjects: {} };
    const exported = (await exportTopups(t.app.ctx(), people)).json['topup/checkouts.json'];
    expect(exported.length).toBeGreaterThan(0);
    expect(exported[0]).toEqual({
      id: expect.any(String),
      status: expect.any(String),
      amountCents: expect.any(Number),
      reference: expect.any(String),
      createdAt: expect.any(String),
    });
    await deleteTopups(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect((await exportTopups(t.app.ctx(), people)).json['topup/checkouts.json']).toEqual([]);
    // Hers are gone; every other account's stays.
    const left = (await rows()).map(({ accountId }) => accountId);
    expect(left).not.toContain(ACCOUNT);
    expect(left).toContain(other);
  });
});

/** A context as far as choosing a provider and the way back read it: only the environment. */
const choosing = (env: string) =>
  ({ app: { env: { APE_ENV: env, APE_APP_URL: 'http://localhost:4702' } } }) as unknown as Ctx;
const input = { amountCents: 2000, reference: 'reach.topup', returnPath: BACK };

describe('who takes a payment', () => {
  it('uses the simulator in development and tests, and no one anywhere a customer reaches', () => {
    expect(activeProvider(choosing('development'))?.kind).toBe('simulator');
    expect(activeProvider(choosing('test'))?.kind).toBe('simulator');
    expect(activeProvider(choosing('staging'))).toBeNull();
    expect(activeProvider(choosing('production'))).toBeNull();
    expect(providerOf(choosing('production'), 'simulator')).toBeNull();
    // A provider that has no adapter yet takes nothing, wherever it is.
    expect(providerOf(choosing('development'), 'stripe')).toBeNull();
  });

  it('answers unavailable, opening nothing, where there is no provider', async () => {
    expect(await createCheckout(choosing('production'), ACCOUNT, input)).toEqual({
      status: 'unavailable',
    });
    expect(await createCheckout(choosing('staging'), ACCOUNT, input)).toEqual({
      status: 'unavailable',
    });
  });

  it('never sends her anywhere but the app, even if a way back that leaves it got this far', async () => {
    for (const returnPath of ['//evil.example/', 'https://evil.example/']) {
      expect(
        await createCheckout(choosing('development'), ACCOUNT, { ...input, returnPath }),
      ).toEqual({
        status: 'unavailable',
      });
    }
  });
});

describe('the simulator', () => {
  it('opens a page that is the way back, and says paid when asked', async () => {
    const ctx = choosing('test');
    const opened = await providerOf(ctx, 'simulator')?.start(ctx, {
      id: 'c1',
      amountCents: 1000,
      name: 'Add money',
      returnUrl: 'http://localhost:4702/balance/add?checkout=c1',
      cancelUrl: 'http://localhost:4702/balance/add?checkout=c1&canceled=1',
    });
    expect(opened?.url).toBe('http://localhost:4702/balance/add?checkout=c1');
    expect(opened?.providerId).toMatch(/^sim_/);
    expect(await providerOf(ctx, 'simulator')?.result(ctx, opened?.providerId ?? '')).toBe('paid');
  });
});

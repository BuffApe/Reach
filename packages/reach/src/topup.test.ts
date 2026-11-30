// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle, notFound } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BalanceEntryEntity } from './entity.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

/**
 * Reach asks `topup` by key and installs nothing of it, so its side of a top-up is tested against
 * a stand-in that offers the same two keys with the same answers. The real package is tested with
 * Reach in `topup-simulator.test.ts`.
 */
type Status = 'open' | 'paid' | 'failed';
const checkoutShape = z.object({
  id: zId,
  status: z.enum(['open', 'paid', 'failed']),
  amountCents: z.number().int(),
  reference: z.string(),
});
const createCheckout = route({
  method: 'POST',
  path: '/v1/ext/topup/checkouts',
  body: z.object({
    amountCents: z.number().int(),
    reference: z.string(),
    returnPath: z.string(),
  }),
  response: z.unknown(),
  name: 'create_checkout',
  action: { risk: 'high' },
  description: 'A stand-in for the topup package: start a checkout for an amount and a purpose.',
  closedBecause: 'A test double',
});
const checkCheckout = route({
  method: 'POST',
  path: '/v1/ext/topup/checkouts/:id/check',
  params: z.object({ id: zId }),
  body: z.object({}),
  response: z.unknown(),
  name: 'check_checkout',
  action: { risk: 'low' },
  description: 'A stand-in for the topup package: ask how a checkout stands.',
  closedBecause: 'A test double',
});

/** What the stand-in holds and how it answers; each test sets what it needs. */
const bank = {
  checkouts: new Map<string, { amountCents: number; reference: string; status: Status }>(),
  asked: [] as unknown[],
  offline: false,
  garbage: false,
};
const topup = defineExtension({
  key: 'topup',
  description: 'A stand-in for the topup package, answering what Reach asks of it.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['topup.create_checkout', 'topup.check_checkout'],
  routes: [
    handle(createCheckout, async ({ body }) => {
      bank.asked.push(body);
      if (bank.garbage) return { nonsense: true };
      if (bank.offline) return { status: 'unavailable' };
      const id = uuidv7();
      bank.checkouts.set(id, { ...body, status: 'open' });
      return { status: 'created', checkout: { id }, url: `https://pay.example/${id}` };
    }),
    handle(checkCheckout, async ({ params }) => {
      const found = bank.checkouts.get(params.id);
      if (!found) throw notFound();
      return { checkout: checkoutShape.parse({ id: params.id, ...found }) };
    }),
  ],
});

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'ai'],
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
    topup: { package: 'topup-extension', reads: [], hosts: [] },
    channels: STAND_IN_GRANT,
  },
});
const ai: AiConfig = {
  classes: { reach: { providers: ['anthropic'] } },
  profiles: {
    'reach.read_website': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 600, timeoutMs: 20_000 },
    },
  },
  fixtures: {},
};

const BASE = '/v1/ext/reach/balance';

describe('adding money, as Reach asks topup for it', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), topup, channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());
  beforeEach(async () => {
    bank.checkouts.clear();
    bank.asked = [];
    bank.offline = false;
    bank.garbage = false;
    await t.app.orm.em.fork().nativeDelete(BalanceEntryEntity, {});
  });

  const post = (url: string, payload: object) =>
    t.server.inject({ method: 'POST', url, headers: actAs(member as never), payload });
  const start = async (amountCents = 2000) =>
    (await post(`${BASE}/topups`, { amountCents, returnPath: '/balance/add' })).json();
  const check = async (id: string) => (await post(`${BASE}/topups/${id}/check`, {})).json();
  const balance = async () =>
    (await t.server.inject({ method: 'GET', url: BASE, headers: actAs(member as never) })).json();
  const pay = (id: string, status: Status) => {
    const found = bank.checkouts.get(id);
    if (found) found.status = status;
  };

  it('starts a top-up for an amount and a way back, and says where to pay', async () => {
    const started = await start(2000);
    expect(started).toMatchObject({
      status: 'started',
      url: expect.stringContaining('https://pay.example/'),
    });
    expect(bank.asked).toEqual([
      { amountCents: 2000, reference: 'reach.topup', returnPath: '/balance/add' },
    ]);
    // Nothing is added until it is paid.
    expect((await balance()).balanceCents).toBe(200);
  });

  it('adds nothing while the payment is open, or when it failed', async () => {
    const { topupId } = await start();
    expect(await check(topupId)).toEqual({ status: 'open', addedCents: 0, balanceCents: 200 });
    pay(topupId, 'failed');
    expect(await check(topupId)).toEqual({ status: 'failed', addedCents: 0, balanceCents: 200 });
  });

  it('adds the money once it is paid, once, however many times it is asked', async () => {
    const { topupId } = await start(5000);
    pay(topupId, 'paid');
    const first = await check(topupId);
    expect(first).toEqual({ status: 'paid', addedCents: 5000, balanceCents: 5200 });
    expect(await check(topupId)).toEqual(first);
    const now = await balance();
    expect(now).toMatchObject({ balanceCents: 5200, level: 'ok' });
    expect(now.entries[0]).toMatchObject({ kind: 'credit', what: 'topup', cents: 5000 });
    expect(now.entries.filter(({ what }: { what: string }) => what === 'topup')).toHaveLength(1);
  });

  it('lifts a zero balance out of the stop', async () => {
    const held = (await post(`${BASE}/reserve`, { cents: 200, what: 'update' })).json();
    await post(`${BASE}/settle`, { reservationId: held.reservationId, cents: 200 });
    expect(await balance()).toMatchObject({ balanceCents: 0, level: 'zero' });
    const { topupId } = await start(1000);
    pay(topupId, 'paid');
    await check(topupId);
    expect(await balance()).toMatchObject({ balanceCents: 1000, level: 'ok' });
  });

  it('says payments are unavailable, charging nothing, when payments is off or answers nonsense', async () => {
    bank.offline = true;
    expect(await start()).toEqual({ status: 'unavailable' });
    bank.offline = false;
    bank.garbage = true;
    expect(await start()).toEqual({ status: 'unavailable' });
  });

  it('finds nothing for a checkout that is not a top-up, or that payments does not know', async () => {
    const other = uuidv7();
    bank.checkouts.set(other, { amountCents: 1000, reference: 'someone.else', status: 'paid' });
    expect((await post(`${BASE}/topups/${other}/check`, {})).statusCode).toBe(404);
    expect((await post(`${BASE}/topups/${uuidv7()}/check`, {})).statusCode).toBe(404);
    expect((await balance()).balanceCents).toBe(200);
  });
});

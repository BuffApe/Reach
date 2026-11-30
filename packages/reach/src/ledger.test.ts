// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { levelOf } from './balance-words.ts';
import { BalanceEntryEntity, SiteProfileEntity } from './entity.ts';
import { recordFree, spend } from './ledger.ts';
import { deleteReach, exportReach } from './privacy.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';
import { creditPaidLine } from './topup.ts';

// This package tests its own small product, independent of the sample product's settings.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'ai'],
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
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
const ACCOUNT = MINIMAL.account.id;
const NOT_THERE = '01928c6e-0000-7000-8000-00000000dead';

describe('the prepaid balance', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());
  // Every test starts a workspace that has never looked at its balance.
  beforeEach(async () => {
    const em = t.app.orm.em.fork();
    await em.nativeDelete(BalanceEntryEntity, {});
    await em.nativeDelete(SiteProfileEntity, {});
  });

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
  const balance = async () => (await call('GET', BASE)).json();
  const reserve = (cents: number, extra: object = {}) =>
    call('POST', `${BASE}/reserve`, member, { cents, what: 'update', ...extra });
  const settle = (reservationId: string, cents: number) =>
    call('POST', `${BASE}/settle`, member, { reservationId, cents });
  /** Spend `cents` the way a send does: hold it, then settle it. Answers the hold's draw. */
  const spendOn = async (cents: number) => {
    const held = (await reserve(cents)).json();
    await settle(held.reservationId, cents);
    return held;
  };

  it('starts a workspace with the $2.00 starter credit the first time anything looks', async () => {
    const first = await balance();
    expect(first).toMatchObject({ balanceCents: 200, level: 'ok', freeLeft: null });
    expect(first.entries).toHaveLength(1);
    expect(first.entries[0]).toMatchObject({ kind: 'credit', what: 'starter', cents: 200 });
    // Looking again does not give it twice.
    expect((await balance()).balanceCents).toBe(200);
  });

  it('gives a workspace that read its website before the ledger existed the balance it had', async () => {
    const em = t.app.orm.em.fork();
    em.create(SiteProfileEntity, {
      accountId: ACCOUNT,
      businessName: 'Lumen Notes',
      line: 'Notes.',
      tone: 'Plain',
      questions: [],
      source: 'website',
      edited: false,
      readCostCents: 1,
      knowledgeMovedAt: null,
    });
    await em.flush();
    const now = await balance();
    expect(now.balanceCents).toBe(199);
    expect(now.entries.map(({ what }: { what: string }) => what)).toEqual(['site', 'starter']);
  });

  it('warns under a dollar and stops at zero', async () => {
    expect([levelOf(200), levelOf(100), levelOf(99), levelOf(1), levelOf(0), levelOf(-5)]).toEqual([
      'ok',
      'ok',
      'low',
      'low',
      'zero',
      'zero',
    ]);
    await spendOn(150);
    expect(await balance()).toMatchObject({ balanceCents: 50, level: 'low' });
    await spendOn(50);
    expect(await balance()).toMatchObject({ balanceCents: 0, level: 'zero' });
  });

  it('holds what a send will cost, and a hold the balance cannot cover is refused whole', async () => {
    const held = (await reserve(120)).json();
    expect(held).toMatchObject({ status: 'reserved', heldCents: 120, balanceCents: 80 });
    expect(await balance()).toMatchObject({ balanceCents: 80 });
    const short = (await reserve(100)).json();
    expect(short).toEqual({ status: 'short', balanceCents: 80, neededCents: 20 });
    // Nothing was held for the one that was refused.
    expect((await balance()).balanceCents).toBe(80);
  });

  it('lets only one of two holds made at the same moment through when the balance covers just one', async () => {
    // $2.00 starts, so each of these fits alone and both together do not.
    const answers = await Promise.all([
      reserve(150, { reference: 'at-once-1' }),
      reserve(150, { reference: 'at-once-2' }),
    ]);
    const got = answers.map((answer) => answer.json());
    expect(got.map(({ status }) => status).sort()).toEqual(['reserved', 'short']);
    expect(got.find(({ status }) => status === 'short')).toMatchObject({ balanceCents: 50 });
    expect((await balance()).balanceCents).toBe(50);
  });

  it('draws no more than the balance has when two costs are taken at the same moment', async () => {
    await recordFree(t.app.ctx(), ACCOUNT, 'firstEmail', 'first-email');
    const drawn = await Promise.all([
      spend(t.app.ctx(), ACCOUNT, 'site', 150, 'site:at-once-1'),
      spend(t.app.ctx(), ACCOUNT, 'site', 150, 'site:at-once-2'),
    ]);
    expect(drawn.sort((a, b) => a - b)).toEqual([50, 150]);
    expect((await balance()).balanceCents).toBe(0);
  });

  it('answers the same hold for the same key, and keeps holds apart otherwise', async () => {
    const a = (await reserve(10, { reference: 'send-1' })).json();
    const again = (await reserve(10, { reference: 'send-1' })).json();
    const other = (await reserve(10, { reference: 'send-2' })).json();
    expect(again.reservationId).toBe(a.reservationId);
    expect(other.reservationId).not.toBe(a.reservationId);
    expect((await balance()).balanceCents).toBe(180);
  });

  it('settles with what it really cost, gives back the rest, and settles once', async () => {
    const held = (await reserve(100)).json();
    const done = (await settle(held.reservationId, 40)).json();
    expect(done).toEqual({ drawnCents: 40, balanceCents: 160 });
    // Settling again, even with another figure, answers the first settlement.
    expect((await settle(held.reservationId, 100)).json()).toEqual(done);
    expect((await balance()).balanceCents).toBe(160);
    // It reads as one draw of what it cost, not as a hold and a release.
    const kinds = (await balance()).entries.map(({ kind, cents }: Record<string, unknown>) => [
      kind,
      cents,
    ]);
    expect(kinds).toEqual([
      ['draw', 40],
      ['credit', 200],
    ]);
  });

  it('never draws more than was held, and gives the whole hold back at zero', async () => {
    const big = (await reserve(30)).json();
    expect((await settle(big.reservationId, 500)).json()).toEqual({
      drawnCents: 30,
      balanceCents: 170,
    });
    const none = (await reserve(30)).json();
    expect((await settle(none.reservationId, 0)).json()).toEqual({
      drawnCents: 0,
      balanceCents: 170,
    });
  });

  it('sends to her own address free while the first ones last, then charges', async () => {
    expect((await balance()).freeLeft).toBeNull();
    // Her first email went: it was free, and the next five to herself are too.
    await recordFree(t.app.ctx(), ACCOUNT, 'firstEmail', 'first-email');
    expect(await balance()).toMatchObject({ freeLeft: 5 });
    for (const left of [4, 3, 2, 1, 0]) {
      const free = (await reserve(1, { toSelf: true })).json();
      expect(free).toMatchObject({ status: 'reserved', heldCents: 0, balanceCents: 200 });
      expect((await settle(free.reservationId, 1)).json()).toEqual({
        drawnCents: 0,
        balanceCents: 200,
      });
      expect((await balance()).freeLeft).toBe(left);
    }
    expect((await reserve(1, { toSelf: true })).json()).toMatchObject({ heldCents: 1 });
    // The free ones are listed as free.
    const listed = (await balance()).entries.map(({ kind }: { kind: string }) => kind);
    expect(listed.filter((kind: string) => kind === 'free')).toHaveLength(6);
  });

  it('takes a draw back once, and answers 404 for one that is not hers', async () => {
    const held = await spendOn(25);
    expect(held.status).toBe('reserved');
    const draw = (await balance()).entries.find(({ kind }: { kind: string }) => kind === 'draw');
    const reverse = () => call('POST', `${BASE}/reverse`, member, { entryId: draw.id });
    expect((await reverse()).json()).toEqual({ balanceCents: 200 });
    expect((await reverse()).json()).toEqual({ balanceCents: 200 });
    expect((await call('POST', `${BASE}/reverse`, member, { entryId: NOT_THERE })).statusCode).toBe(
      404,
    );
    expect((await settle(NOT_THERE, 1)).statusCode).toBe(404);
  });

  it('adds what a paid top-up line earned once, however often the line is told', async () => {
    const line = {
      lineId: '01928c6e-0000-7000-8000-0000000000b1',
      lineType: 'topup',
      amount: 2000,
      currency: 'usd',
    };
    expect(await creditPaidLine(t.app.ctx(), ACCOUNT, line)).toBe('credited');
    expect((await balance()).balanceCents).toBe(2200);
    expect(await creditPaidLine(t.app.ctx(), ACCOUNT, line)).toBe('credited');
    expect((await balance()).balanceCents).toBe(2200);
    // Another line is another payment.
    await creditPaidLine(t.app.ctx(), ACCOUNT, {
      ...line,
      lineId: '01928c6e-0000-7000-8000-0000000000b2',
      amount: 1000,
    });
    const now = await balance();
    expect(now.balanceCents).toBe(3200);
    expect(now.entries[0]).toMatchObject({ kind: 'credit', what: 'topup', cents: 1000 });
  });

  it('adds nothing for a line that is not a top-up, not in dollars, or earned nothing', async () => {
    const line = {
      lineId: '01928c6e-0000-7000-8000-0000000000b3',
      lineType: 'topup',
      amount: 1000,
      currency: 'usd',
    };
    for (const odd of [
      { lineType: 'plan' },
      { currency: 'eur' },
      { amount: 0 },
      { amount: -500 },
    ]) {
      expect(await creditPaidLine(t.app.ctx(), ACCOUNT, { ...line, ...odd })).toBe('ignored');
    }
    expect((await balance()).balanceCents).toBe(200);
  });

  it('never lets the balance go below zero', async () => {
    await recordFree(t.app.ctx(), ACCOUNT, 'firstEmail', 'first-email');
    expect(await spend(t.app.ctx(), ACCOUNT, 'site', 500, 'site:a')).toBe(200);
    expect(await spend(t.app.ctx(), ACCOUNT, 'site', 5, 'site:b')).toBe(0);
    expect((await balance()).balanceCents).toBe(0);
  });

  it('refuses an operator, a caller who is not signed in, and a refused input', async () => {
    const forms = [
      ['GET', BASE, undefined],
      ['POST', `${BASE}/reserve`, { cents: 1, what: 'update' }],
      ['POST', `${BASE}/settle`, { reservationId: NOT_THERE, cents: 1 }],
      ['POST', `${BASE}/reverse`, { entryId: NOT_THERE }],
      ['POST', `${BASE}/topups`, { amountCents: 1000, returnPath: '/balance/add' }],
      ['POST', `${BASE}/topups/${NOT_THERE}/check`, {}],
    ] as const;
    for (const [method, url, body] of forms) {
      expect((await call(method, url, owner, body)).statusCode).toBe(403);
      expect((await call(method, url, null, body)).statusCode).toBe(401);
    }
    expect((await reserve(-1)).statusCode).toBe(400);
    expect((await reserve(1, { what: 'text' })).statusCode).toBe(400);
  });

  it('refuses a top-up under $10 and a way back that is another site', async () => {
    const topup = (body: object) => call('POST', `${BASE}/topups`, member, body);
    expect((await topup({ amountCents: 999, returnPath: '/balance/add' })).statusCode).toBe(400);
    expect(
      (await topup({ amountCents: 1000, returnPath: 'https://evil.example/' })).statusCode,
    ).toBe(400);
    expect((await topup({ amountCents: 1000, returnPath: '//evil.example' })).statusCode).toBe(400);
  });

  it('says payments are unavailable, charging nothing, when no package takes them', async () => {
    const started = await call('POST', `${BASE}/topups`, member, {
      amountCents: 2000,
      returnPath: '/balance/add',
    });
    expect(started.json()).toEqual({ status: 'unavailable' });
    const checked = await call('POST', `${BASE}/topups/${NOT_THERE}/check`, member, {});
    expect(checked.json()).toEqual({ status: 'open', addedCents: 0, balanceCents: 200 });
  });

  it("exports and deletes only the requested account's ledger", async () => {
    const otherAccount = '01928c6e-0000-7000-8000-00000000ffff';
    const em = t.app.orm.em.fork();
    em.create(BalanceEntryEntity, {
      accountId: otherAccount,
      kind: 'credit',
      what: 'starter',
      amountCents: 200,
      reference: 'starter',
    });
    await em.flush();
    await spendOn(10);
    const people = { accountId: ACCOUNT, userIds: [MINIMAL.member.id], subjects: {} };
    const exported = (await exportReach(t.app.ctx(), people)).json['reach/balance.json'];
    // Her own starter credit and the hold, its release and its draw; the last two are written together.
    expect(
      exported
        .map(({ kind, amountCents }: Record<string, unknown>) => `${kind} ${amountCents}`)
        .sort(),
    ).toEqual(['credit 200', 'draw -10', 'hold -10', 'release 10']);
    await deleteReach(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect((await exportReach(t.app.ctx(), people)).json['reach/balance.json']).toEqual([]);
    const left = await t.app.orm.em.fork().find(BalanceEntryEntity, {});
    expect(left.map(({ accountId }) => accountId)).toEqual([otherAccount]);
  });
});

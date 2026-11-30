// @vitest-environment node
// What the AI's sorts and drafts cost (C-022): fractions of a cent in millionths of a dollar, added up for
// each workspace; one whole cent is drawn each time the total reaches a cent, the rest carried, and each
// cent drawn is a line of its own in her record, as the AI.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AiCostEntity, BalanceEntryEntity, SiteProfileEntity } from './entity.ts';
import { credit, spend } from './ledger.ts';
import { deleteReach, exportReach } from './privacy.ts';
import server from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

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
  profiles: {},
  fixtures: {},
};

const BASE = '/v1/ext/reach/balance';
const ACCOUNT = MINIMAL.account.id;

describe('the AI cost, carried to the cent', () => {
  let t: TestApp;
  let n = 0;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channelsEvent, server],
    });
  });
  afterAll(() => t?.close());
  beforeEach(async () => {
    const em = t.app.orm.em.fork();
    await em.nativeDelete(BalanceEntryEntity, {});
    await em.nativeDelete(AiCostEntity, {});
    await em.nativeDelete(SiteProfileEntity, {});
  });

  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member as never),
      ...(payload ? { payload } : {}),
    });
  /** One sort or draft cost `micros`: its own row, so its own reference. */
  const cost = async (micros: number, reference = `row-${++n}`) => {
    const res = await call('POST', `${BASE}/ai-cost`, { micros, reference });
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as { drawnCents: number; carriedMicros: number };
  };
  const balance = async () => (await call('GET', BASE)).json();
  const lines = async () =>
    (await balance()).entries.filter((e: { what: string }) => e.what === 'ai') as {
      kind: string;
      what: string;
      cents: number;
    }[];

  it('adds costs up and draws nothing while the total is under a cent', async () => {
    for (let i = 0; i < 19; i++) {
      expect(await cost(500)).toEqual({ drawnCents: 0, carriedMicros: 500 * (i + 1) });
    }
    expect((await balance()).balanceCents).toBe(200);
    expect(await lines()).toHaveLength(0);
  });

  it('draws exactly one cent at the crossing, and carries the rest', async () => {
    expect(await cost(6_000)).toEqual({ drawnCents: 0, carriedMicros: 6_000 });
    // 12,000 in all: one cent is drawn, 2,000 is carried, nothing rounded up.
    expect(await cost(6_000)).toEqual({ drawnCents: 1, carriedMicros: 2_000 });
    expect((await balance()).balanceCents).toBe(199);
    // 20,000 in all after 8,000 more: the second cent, nothing left.
    expect(await cost(8_000)).toEqual({ drawnCents: 1, carriedMicros: 0 });
    expect((await balance()).balanceCents).toBe(198);
  });

  it('draws one cent at the very cent, and none a millionth under it', async () => {
    expect(await cost(9_999)).toEqual({ drawnCents: 0, carriedMicros: 9_999 });
    expect(await cost(1)).toEqual({ drawnCents: 1, carriedMicros: 0 });
  });

  it('draws a cent for each whole cent one cost holds', async () => {
    expect(await cost(25_000)).toEqual({ drawnCents: 2, carriedMicros: 5_000 });
    expect((await balance()).balanceCents).toBe(198);
  });

  it('counts the same cost once, however often it is handed over', async () => {
    await cost(6_000, 'row-same');
    expect(await cost(6_000, 'row-same')).toEqual({ drawnCents: 0, carriedMicros: 6_000 });
    expect((await balance()).balanceCents).toBe(200);
  });

  it('never draws the same cent twice when costs come at the same moment', async () => {
    const answers = await Promise.all([cost(6_000), cost(6_000)]);
    expect(answers.map((a) => a.drawnCents).sort()).toEqual([0, 1]);
    expect((await balance()).balanceCents).toBe(199);
    expect(await lines()).toHaveLength(1);
    // Twenty more at once: 132,000 in all is thirteen cents, each drawn once.
    await Promise.all(Array.from({ length: 20 }, () => cost(6_000)));
    expect((await balance()).balanceCents).toBe(200 - 13);
    expect(await lines()).toHaveLength(13);
  });

  it('shows each cent drawn as one line of her record, for the AI', async () => {
    await cost(10_000);
    await cost(10_000);
    expect(await lines()).toMatchObject([
      { kind: 'draw', what: 'ai', cents: 1 },
      { kind: 'draw', what: 'ai', cents: 1 },
    ]);
  });

  it('never takes the balance below zero, and draws what it owes once there is money again', async () => {
    await spend(t.app.ctx(), ACCOUNT, 'site', 200, 'site:all');
    expect(await cost(30_000)).toEqual({ drawnCents: 0, carriedMicros: 30_000 });
    expect((await balance()).balanceCents).toBe(0);
    await credit(t.app.ctx(), ACCOUNT, 'topup', 1_000, 'topup:test');
    // The next cost draws the three cents it owes, and carries its own 500.
    expect(await cost(500)).toEqual({ drawnCents: 3, carriedMicros: 500 });
    expect((await balance()).balanceCents).toBe(997);
  });

  it('refuses a cost that is nothing, too large or has no key', async () => {
    for (const body of [
      { micros: 0, reference: 'x' },
      { micros: 2_000_000, reference: 'x' },
      { micros: 5 },
    ]) {
      expect((await call('POST', `${BASE}/ai-cost`, body)).statusCode).toBe(400);
    }
  });

  it('goes with the account export and deletion', async () => {
    await cost(500, 'row-export');
    const ctx = t.app.ctx();
    const out = await exportReach(ctx, { accountId: ACCOUNT } as never);
    expect(out.json['reach/ai-cost.json']).toMatchObject([
      { reference: 'row-export', micros: 500 },
    ]);
    await deleteReach(ctx, { accountId: ACCOUNT } as never);
    expect(await t.app.orm.em.fork().count(AiCostEntity, { accountId: ACCOUNT })).toBe(0);
  });
});

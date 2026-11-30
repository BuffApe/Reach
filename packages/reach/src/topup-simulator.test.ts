// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
// The real topup package, with its simulator: Reach asks it by key and installs nothing of it.
import topup from '../../topup/src/server.ts';
import { BalanceEntryEntity } from './entity.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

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

const BALANCE = '/v1/ext/reach/balance';
const CHECKOUTS = '/v1/ext/topup/checkouts';

describe('adding money, with Reach and the real topup package', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), topup, channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());
  beforeEach(async () => {
    await t.app.orm.em.fork().nativeDelete(BalanceEntryEntity, {});
  });

  const post = (url: string, payload: object) =>
    t.server.inject({ method: 'POST', url, headers: actAs(member as never), payload });
  const balance = async () =>
    (
      await t.server.inject({ method: 'GET', url: BALANCE, headers: actAs(member as never) })
    ).json();
  const start = async (amountCents: number) => {
    const made = await post(`${BALANCE}/topups`, { amountCents, returnPath: '/balance/add' });
    expect(made.statusCode, made.body).toBe(200);
    return made.json();
  };

  it('sends her to the way back with her payment on it, and adds the money once it is asked about', async () => {
    const started = await start(2000);
    expect(started.status).toBe('started');
    const back = new URL(started.url);
    expect(back.pathname).toBe('/balance/add');
    expect(back.searchParams.get('checkout')).toBe(started.topupId);
    expect((await balance()).balanceCents).toBe(200);

    const paid = await post(`${BALANCE}/topups/${started.topupId}/check`, {});
    expect(paid.json()).toEqual({ status: 'paid', addedCents: 2000, balanceCents: 2200 });
    // However often she is sent back, it is added once.
    await post(`${BALANCE}/topups/${started.topupId}/check`, {});
    const now = await balance();
    expect(now.balanceCents).toBe(2200);
    expect(now.entries.filter(({ what }: { what: string }) => what === 'topup')).toHaveLength(1);
  });

  it('adds nothing when the payment failed, and says so', async () => {
    const started = await start(1000);
    const told = await post(`${CHECKOUTS}/${started.topupId}/simulate`, { outcome: 'failed' });
    expect(told.json()).toMatchObject({ simulated: true });
    const failed = await post(`${BALANCE}/topups/${started.topupId}/check`, {});
    expect(failed.json()).toEqual({ status: 'failed', addedCents: 0, balanceCents: 200 });
    expect((await balance()).balanceCents).toBe(200);
  });

  it('does not confirm a payment someone else asked for as a top-up', async () => {
    const other = await post(CHECKOUTS, {
      amountCents: 5000,
      reference: 'someone.else',
      returnPath: '/elsewhere',
    });
    const { checkout } = other.json();
    expect((await post(`${BALANCE}/topups/${checkout.id}/check`, {})).statusCode).toBe(404);
    expect((await balance()).balanceCents).toBe(200);
  });
});

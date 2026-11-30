// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';

// C-125: money is the Owner's, the rest of what writes or spends is a Teammate's too, and a Watcher reads.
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

const BASE = '/v1/ext/reach';
const GONE = '01928c6e-0000-7000-8000-00000000dead';

type Door = readonly ['POST' | 'PATCH', string, object, string];
/** What adds money: the Owner's alone. */
const MONEY: Door[] = [
  [
    'POST',
    `${BASE}/balance/topups`,
    { amountCents: 1000, returnPath: '/balance' },
    'reach.create_topup',
  ],
  ['POST', `${BASE}/balance/topups/${GONE}/check`, {}, 'reach.check_topup'],
];
/** What a Teammate may do besides: what writes, sends, or holds, settles and reverses what a send costs. */
const REST: Door[] = [
  ['POST', `${BASE}/balance/reserve`, { cents: 5, what: 'update' }, 'reach.reserve_balance'],
  ['POST', `${BASE}/balance/settle`, { reservationId: GONE, cents: 1 }, 'reach.settle_balance'],
  ['POST', `${BASE}/balance/reverse`, { entryId: GONE }, 'reach.reverse_balance'],
  ['POST', `${BASE}/balance/ai-cost`, { micros: 500, reference: 'row-1' }, 'reach.carry_ai_cost'],
  ['POST', `${BASE}/site/read`, { text: 'Lumen Notes.' }, 'reach.read_site'],
  [
    'POST',
    `${BASE}/site/answers`,
    { name: 'Lumen', what: 'Notes', who: 'Us' },
    'reach.save_answers',
  ],
  ['PATCH', `${BASE}/site`, { line: 'Notes.' }, 'reach.edit_site'],
  ['POST', `${BASE}/site/knowledge`, {}, 'reach.move_site'],
  ['POST', `${BASE}/first-email/draft`, {}, 'reach.draft_first_email'],
  ['POST', `${BASE}/first-email/send`, {}, 'reach.send_first_email'],
];

describe('who may do what in reach (C-125)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai, identity }), channelsEvent, extension],
    });
    await seedTeam(t);
  });
  afterAll(() => t?.close());

  const call = (method: 'GET' | 'POST' | 'PATCH', url: string, who: object, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });

  const refused = async (who: object, doors: Door[]) => {
    for (const [method, url, body, key] of doors) {
      const res = await call(method, url, who, body);
      expect(res.statusCode, `${key}: ${res.body}`).toBe(403);
      expect(res.json().details).toEqual({ right: key });
    }
  };
  const allowed = async (who: object, doors: Door[]) => {
    for (const [method, url, body, key] of doors) {
      const res = await call(method, url, who, body);
      expect(res.statusCode, `${key}: ${res.body}`).not.toBe(403);
    }
  };

  it('keeps adding money to the Owner', async () => {
    await refused(asTeammate, MONEY);
    await refused(asWatcher, MONEY);
    // The Owner passes the right and is stopped, if at all, by the payment itself.
    await allowed(member, MONEY);
  });

  it('lets a Teammate do the rest, and a Watcher none of it', async () => {
    await refused(asWatcher, REST);
    await allowed(asTeammate, REST);
    await allowed(member, REST);
  });

  it('lets every role read the balance and the site', async () => {
    for (const who of [member, asTeammate, asWatcher]) {
      expect((await call('GET', `${BASE}/balance`, who)).statusCode).toBe(200);
      expect((await call('GET', `${BASE}/site`, who)).statusCode).toBe(200);
    }
  });
});

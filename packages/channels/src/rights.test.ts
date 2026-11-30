// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import extension from './server.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';

// C-125: the Owner and a Teammate set up lines and domains and send; a Watcher reads.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const BASE = '/v1/ext/channels';

describe('who may do what in channels (C-125)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
      settings: { channels: { footer: 'Sent with the test product' } },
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

  /** Every write and send, each with a body that passes validation, so only the right can refuse it. */
  const doors = (lineId: string, domainId: string) =>
    [
      [
        'POST',
        `${BASE}/lines`,
        { kind: 'email', address: `a-${uuidv7()}@mail.example`, purpose: 'support' },
        'channels.add_line',
      ],
      ['PATCH', `${BASE}/lines/${lineId}`, { purpose: 'support' }, 'channels.update_line'],
      [
        'POST',
        `${BASE}/send`,
        { lineId, to: 'ana@example.com', subject: 'Hi', body: 'Hello' },
        'channels.send',
      ],
      [
        'POST',
        `${BASE}/domains`,
        { name: `d-${uuidv7().slice(-8)}.example` },
        'channels.add_domain',
      ],
      ['POST', `${BASE}/domains/${domainId}/check`, {}, 'channels.check_domain'],
      // "Catch everything else" (C-101): the team's to turn on.
      ['POST', `${BASE}/domains/${domainId}/catch-all`, { on: true }, 'channels.set_catch_all'],
      [
        'POST',
        `${BASE}/domains/${domainId}/addresses`,
        { name: 'hello', purpose: 'support' },
        'channels.add_address',
      ],
      // The test mail through the route that keeps her provider for some inboxes (C-117).
      ['POST', `${BASE}/domains/${domainId}/split/test`, {}, 'channels.test_split'],
      // Keeping her Gmail or Outlook forwarded in (C-099).
      ['POST', `${BASE}/forwarding/test`, { from: 'ana@example.com' }, 'channels.test_forwarding'],
      [
        'POST',
        `${BASE}/forwarding`,
        { from: 'ana@example.com', provider: 'gmail' },
        'channels.keep_forwarding',
      ],
    ] as const;

  it('lets the Owner and a Teammate do each, and refuses a Watcher each, naming the action', async () => {
    const domain = (await call('POST', `${BASE}/domains`, member, { name: 'shop.example' })).json()
      .domain.id as string;
    // A line is changed by the person who owns it, so each role changes the line it made itself.
    const lineOf = async (who: object, address: string) =>
      (
        await call('POST', `${BASE}/lines`, who, { kind: 'email', address, purpose: 'support' })
      ).json().line.id as string;
    for (const [who, address] of [
      [member, 'owner@mail.example'],
      [asTeammate, 'teammate@mail.example'],
    ] as const) {
      for (const [method, url, body, key] of doors(await lineOf(who, address), domain)) {
        const res = await call(method, url, who, body);
        expect(res.statusCode, `${key}: ${res.body}`).not.toBe(403);
      }
    }
    const line = await lineOf(member, 'other@mail.example');
    for (const [method, url, body, key] of doors(line, domain)) {
      const res = await call(method, url, asWatcher, body);
      expect(res.statusCode, `${key}: ${res.body}`).toBe(403);
      expect(res.json().details).toEqual({ right: key });
    }
  });

  it('lets every role read', async () => {
    for (const who of [member, asTeammate, asWatcher]) {
      for (const url of [
        '/lines',
        '/domains',
        '/messages',
        '/quote?kind=email&to=ana@example.com',
      ]) {
        const res = await call('GET', `${BASE}${url}`, who);
        expect(res.statusCode, `${url}: ${res.body}`).not.toBe(403);
      }
    }
  });
});

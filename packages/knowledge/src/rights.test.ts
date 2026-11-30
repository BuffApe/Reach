// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import extension from './server.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';

// C-125: the Owner and a Teammate teach, fix and forget what the business knows; a Watcher reads.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    knowledge: { package: 'knowledge-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const BASE = '/v1/ext/knowledge';

describe('who may do what in knowledge (C-125)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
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
  const fact = {
    type: 'document',
    kind: 'fact',
    title: 'Hours',
    text: 'Open nine to five.',
    source: 'test',
  };

  it('lets the Owner and a Teammate remember, update and forget, and refuses a Watcher each, naming it', async () => {
    for (const who of [member, asTeammate]) {
      const made = await call('POST', `${BASE}/items`, who, fact);
      expect(made.statusCode, made.body).toBe(200);
      const { id } = made.json().item;
      expect(
        (await call('PATCH', `${BASE}/items/${id}`, who, { text: 'Open ten to six.' })).statusCode,
      ).toBe(200);
      expect((await call('POST', `${BASE}/forget`, who, { id })).statusCode).toBe(200);
    }
    const kept = (await call('POST', `${BASE}/items`, member, fact)).json().item.id as string;
    for (const [method, url, body, key] of [
      ['POST', `${BASE}/items`, fact, 'knowledge.remember'],
      ['PATCH', `${BASE}/items/${kept}`, { text: 'Closed.' }, 'knowledge.update'],
      ['POST', `${BASE}/forget`, { id: kept }, 'knowledge.forget'],
    ] as const) {
      const res = await call(method, url, asWatcher, body);
      expect(res.statusCode, key).toBe(403);
      expect(res.json().details).toEqual({ right: key });
    }
    // The Watcher changed nothing.
    const recalled = await call('GET', `${BASE}/items?type=document`, asWatcher);
    expect(recalled.json().items.map((item: { text: string }) => item.text)).toEqual([
      'Open nine to five.',
    ]);
  });

  it('lets every role read', async () => {
    for (const who of [member, asTeammate, asWatcher]) {
      expect((await call('GET', `${BASE}/items?type=document`, who)).statusCode).toBe(200);
      expect((await call('GET', `${BASE}/recall?question=hours`, who)).statusCode).toBe(200);
    }
  });
});

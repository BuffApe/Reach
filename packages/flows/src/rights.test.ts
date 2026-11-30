// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import extension from './server.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';

// C-125: the Owner and a Teammate write and send; a Watcher reads. The full list of doors, with each
// role at each, is the API's test (apps/api/src/roles.test.ts); this one keeps the package's own check.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'ai'],
  extensions: { flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] } },
});

const profile = {
  runtime: 'direct',
  candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
  instructions: 'v1',
  limits: { maxOutputTokens: 700, timeoutMs: 20_000 },
} as const;
const ai: AiConfig = {
  classes: { flows: { providers: ['anthropic'] } },
  profiles: { 'flows.write_newsletter': profile, 'flows.sentence_to_recipe': profile },
  fixtures: {},
};

const BASE = '/v1/ext/flows';

type Door = readonly ['POST' | 'PUT', string, object, string];
/** A signature is a person's own, so its door takes the caller's ID. */
const doors = (me: string): Door[] => {
  const gone = uuidv7();
  return [
    ['PUT', `${BASE}/postal-address`, { address: '1 Main Street' }, 'flows.set_postal_address'],
    [
      'POST',
      `${BASE}/flows`,
      { name: 'Welcome', steps: [{ kind: 'wait', settings: { minutes: 5 } }] },
      'flows.create_flow',
    ],
    ['PUT', `${BASE}/playbooks/beta-feedback/state`, { state: 'off' }, 'flows.set_playbook_state'],
    ['POST', `${BASE}/playbooks/launch/update`, {}, 'flows.start_playbook_update'],
    ['POST', `${BASE}/updates`, { intent: 'Tell them.' }, 'flows.start_update'],
    ['POST', `${BASE}/updates/${gone}/send`, {}, 'flows.send_update'],
    ['POST', `${BASE}/updates/${gone}/undo`, {}, 'flows.undo_update'],
    ['POST', `${BASE}/sending/resume`, {}, 'flows.resume_sending'],
    [
      'POST',
      `${BASE}/templates`,
      { name: 'News', purpose: 'newsletter', subject: 'Hi', body: 'Hello', fallback: '' },
      'flows.create_template',
    ],
    [
      'PUT',
      `${BASE}/look/signature`,
      { kind: 'person', ownerId: me, body: 'Sam' },
      'flows.save_signature',
    ],
  ];
};

describe('who may do what in flows (C-125)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai, identity }), extension],
    });
    await seedTeam(t);
  });
  afterAll(() => t?.close());

  const call = (method: 'GET' | 'POST' | 'PUT', url: string, who: object, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });

  it('lets the Owner and a Teammate through each door, and refuses a Watcher each, naming the action', async () => {
    for (const who of [member, asTeammate]) {
      for (const [method, url, body, key] of doors(who.id)) {
        const res = await call(method, url, who, body);
        expect(res.statusCode, `${key}: ${res.body}`).not.toBe(403);
      }
    }
    for (const [method, url, body, key] of doors(asWatcher.id)) {
      const res = await call(method, url, asWatcher, body);
      expect(res.statusCode, `${key}: ${res.body}`).toBe(403);
      expect(res.json().details).toEqual({ right: key });
    }
  });

  it('reserves sending the investor update for the Owner', async () => {
    const body = { key: '0'.repeat(64), body: 'A monthly update.' };
    const url = `${BASE}/playbooks/investor/update`;
    expect((await call('POST', url, member, body)).statusCode).toBe(409);
    for (const person of [asTeammate, asWatcher]) {
      const denied = await call('POST', url, person, body);
      expect(denied.statusCode).toBe(403);
      expect(denied.json().details).toEqual({ right: 'flows.send_investor_update' });
    }
  });

  it('lets every role read the updates, the flows, the templates and the look', async () => {
    for (const who of [member, asTeammate, asWatcher]) {
      for (const url of [
        '/updates',
        '/flows',
        '/templates',
        '/look',
        '/postal-address',
        '/playbooks/investor/update',
      ]) {
        const res = await call('GET', `${BASE}${url}`, who);
        expect(res.statusCode, `${url}: ${res.body}`).not.toBe(403);
      }
    }
  });
});

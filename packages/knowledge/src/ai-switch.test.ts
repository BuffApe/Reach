// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AiActionEntity } from './entity.ts';
import { deleteKnowledge, exportKnowledge } from './privacy.ts';
import extension from './server.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';

// C-032: the AI's one switch. It is on until the Owner turns it off; the Owner alone changes it,
// everyone reads it; each change is an event with who and when, and asking for the state it is in
// keeps nothing new.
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

const BASE = '/v1/ext/knowledge/ai';
const ACCOUNT = member.accountIds?.[0] as string;

describe("the AI's switch (C-032)", () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedTeam(t);
  });
  afterAll(() => t?.close());

  const call = (method: 'GET' | 'POST', url: string, who: object, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const turn = (on: boolean, who: object = member) => call('POST', `${BASE}/switch`, who, { on });
  const rows = () =>
    t.app.orm.em.fork().find(AiActionEntity, { accountId: ACCOUNT }, { orderBy: { at: 'asc' } });

  it('is on until the Owner turns it off, and everyone reads it', async () => {
    for (const who of [member, asTeammate, asWatcher]) {
      const res = await call('GET', BASE, who);
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json()).toEqual({ on: true, by: null, at: null });
    }
    expect(await rows()).toHaveLength(0);
  });

  it('is turned off by the Owner, with who and when, and every role reads the same', async () => {
    const before = Date.now();
    const off = await turn(false);
    expect(off.statusCode, off.body).toBe(200);
    expect(off.json()).toMatchObject({ on: false, by: member.id });
    expect(new Date(off.json().at).getTime()).toBeGreaterThanOrEqual(before - 1_000);
    for (const who of [member, asTeammate, asWatcher]) {
      expect((await call('GET', BASE, who)).json()).toEqual(off.json());
    }
  });

  it('keeps nothing new when it is asked for the state it is already in', async () => {
    const first = (await call('GET', BASE, member)).json();
    expect((await turn(false)).json()).toEqual(first);
    expect(await rows()).toHaveLength(1);
  });

  it('refuses a Teammate and a Watcher, naming the right, and changes nothing', async () => {
    for (const who of [asTeammate, asWatcher]) {
      for (const on of [true, false]) {
        const res = await turn(on, who);
        expect(res.statusCode).toBe(403);
        expect(res.json().details).toEqual({ right: 'knowledge.set_ai_switch' });
      }
    }
    expect((await call('GET', BASE, member)).json().on).toBe(false);
    expect(await rows()).toHaveLength(1);
  });

  it('refuses what is not a switch', async () => {
    expect((await call('POST', `${BASE}/switch`, member, { on: 'yes' })).statusCode).toBe(400);
    expect((await call('POST', `${BASE}/switch`, member, {})).statusCode).toBe(400);
  });

  it('is turned back on as a second event, the newest being the state', async () => {
    const on = await turn(true);
    expect(on.json()).toMatchObject({ on: true, by: member.id });
    expect((await rows()).map((row) => [row.kind, row.enabled, row.memberId])).toEqual([
      ['switch', false, member.id],
      ['switch', true, member.id],
    ]);
  });

  it('goes with the account’s export and deletion', async () => {
    await turn(false);
    const ctx = { em: t.app.orm.em.fork() } as never;
    const exported = await exportKnowledge(ctx, { accountId: ACCOUNT } as never);
    expect(exported.json['knowledge/ai-switch.json']).toEqual([
      { kind: 'switch', on: false, by: member.id, at: expect.any(String) },
      { kind: 'switch', on: true, by: member.id, at: expect.any(String) },
      { kind: 'switch', on: false, by: member.id, at: expect.any(String) },
    ]);
    await deleteKnowledge(ctx, { accountId: ACCOUNT } as never);
    expect(await rows()).toHaveLength(0);
    expect((await call('GET', BASE, member)).json()).toEqual({ on: true, by: null, at: null });
  });
});

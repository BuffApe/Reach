// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DialEntity } from './entity.ts';
import { deleteKnowledge, exportKnowledge } from './privacy.ts';
import extension from './server.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';
import { choosable, DIAL_KINDS, DIAL_SETTINGS, groupOf, startOf } from './vocabulary.ts';

// C-075: the AI's dial for each kind of decision. A workspace starts on the cautious start; the Owner
// alone moves a dial; what a kind may take is a rule (filing may go Alone, a reply stops at Ask first, a
// locked kind at Suggest); each move keeps who and when, and a move to where it is keeps nothing new.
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

describe('the dial’s rules', () => {
  it('lists twelve kinds in four groups', () => {
    expect(DIAL_KINDS).toHaveLength(12);
    expect(DIAL_KINDS.map(groupOf)).toEqual([
      'sort',
      'sort',
      'reply',
      'reply',
      'reply',
      'reply',
      'locked',
      'locked',
      'locked',
      'locked',
      'locked',
      'memory',
    ]);
  });

  it('lets filing take all four, a reply three, and a locked kind two', () => {
    expect(choosable('spam')).toEqual(DIAL_SETTINGS);
    expect(choosable('sales-lead')).toEqual(['off', 'suggest', 'ask']);
    expect(choosable('remember')).toEqual(['off', 'suggest', 'ask']);
    expect(choosable('angry')).toEqual(['off', 'suggest']);
    expect(choosable('minor')).toEqual(['off', 'suggest']);
  });

  it('starts cautious: filing alone, everything else suggested', () => {
    expect(DIAL_KINDS.filter((kind) => startOf(kind) === 'alone')).toEqual([
      'spam',
      'notification',
    ]);
    expect(DIAL_KINDS.filter((kind) => startOf(kind) === 'suggest')).toHaveLength(10);
  });
});

describe("the AI's dials (C-075)", () => {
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
  const move = (kind: string, setting: string, who: object = member) =>
    call('POST', `${BASE}/dial`, who, { kind, setting });
  const rows = () => t.app.orm.em.fork().find(DialEntity, { accountId: ACCOUNT });
  type Dial = {
    kind: string;
    setting: string;
    locked: boolean;
    by: string | null;
    at: string | null;
  };
  const all = async (who: object = member) =>
    ((await call('GET', `${BASE}/dials`, who)).json() as { items: Dial[] }).items;

  it('starts every workspace on the cautious start, with nobody having moved anything', async () => {
    for (const who of [member, asTeammate, asWatcher]) {
      const items = await all(who);
      expect(items.map((d) => d.kind)).toEqual([...DIAL_KINDS]);
      expect(items.map((d) => [d.kind, d.setting])).toEqual(
        DIAL_KINDS.map((kind) => [kind, startOf(kind)]),
      );
      expect(items.every((d) => d.by === null && d.at === null)).toBe(true);
      expect(items.filter((d) => d.locked).map((d) => d.kind)).toEqual([
        'billing',
        'angry',
        'press',
        'legal',
        'minor',
      ]);
    }
    expect(await rows()).toHaveLength(0);
  });

  it('moves a dial for the Owner, with who and when, and every role reads the same', async () => {
    const before = Date.now();
    const res = await move('sales-lead', 'ask');
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({ kind: 'sales-lead', setting: 'ask', by: member.id });
    expect(new Date(res.json().at).getTime()).toBeGreaterThanOrEqual(before - 1_000);
    for (const who of [member, asTeammate, asWatcher]) {
      const dial = (await all(who)).find((d) => d.kind === 'sales-lead');
      expect(dial).toMatchObject({ setting: 'ask', by: member.id });
      // The others are as they were.
      expect((await all(who)).find((d) => d.kind === 'support')?.setting).toBe('suggest');
    }
  });

  it('keeps nothing new for a move to where the dial already is', async () => {
    const first = (await all()).find((d) => d.kind === 'sales-lead');
    expect((await move('sales-lead', 'ask')).json()).toMatchObject({
      by: member.id,
      at: first?.at,
    });
    // The cautious start counts too: spam is already Alone, so nobody moved it.
    expect((await move('spam', 'alone')).json()).toMatchObject({
      setting: 'alone',
      by: null,
      at: null,
    });
    expect(await rows()).toHaveLength(1);
  });

  it('moves the same dial again in its own row, the newest move being who and when', async () => {
    const res = await move('sales-lead', 'off');
    expect(res.json()).toMatchObject({ setting: 'off', by: member.id });
    const mine = (await rows()).filter((row) => row.kind === 'sales-lead');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ setting: 'off', locked: false, threshold: 90 });
  });

  it('refuses a Teammate and a Watcher, naming the right, and changes nothing', async () => {
    for (const who of [asTeammate, asWatcher]) {
      const res = await move('support', 'off', who);
      expect(res.statusCode).toBe(403);
      expect(res.json().details).toEqual({ right: 'knowledge.set_ai_dial' });
    }
    expect((await all()).find((d) => d.kind === 'support')?.setting).toBe('suggest');
  });

  it('refuses what a kind may not take, and what is not a dial, and changes nothing', async () => {
    // Alone on a reply waits for C-076; a locked kind stops at Suggest.
    for (const [kind, setting] of [
      ['sales-lead', 'alone'],
      ['remember', 'alone'],
      ['angry', 'ask'],
      ['billing', 'alone'],
      ['legal', 'ask'],
      ['minor', 'alone'],
    ]) {
      const res = await move(kind as string, setting as string);
      expect(res.statusCode, `${kind} ${setting}`).toBe(400);
    }
    expect((await move('nope', 'off')).statusCode).toBe(400);
    expect((await move('spam', 'sometimes')).statusCode).toBe(400);
    expect((await all()).find((d) => d.kind === 'angry')?.setting).toBe('suggest');
  });

  it('lets a locked kind go Off, filing go to every setting, and a reply to Ask first', async () => {
    expect((await move('angry', 'off')).json()).toMatchObject({ setting: 'off', locked: true });
    expect((await move('angry', 'suggest')).json()).toMatchObject({ setting: 'suggest' });
    for (const setting of DIAL_SETTINGS) {
      expect((await move('notification', setting)).json().setting).toBe(setting);
    }
    expect((await move('personal', 'ask')).json().setting).toBe('ask');
  });

  it('reads a row nobody is named on as the cautious start says: no one, no time', async () => {
    const em = t.app.orm.em.fork();
    em.create(DialEntity, {
      accountId: ACCOUNT,
      kind: 'candidate',
      setting: 'off',
      locked: false,
      threshold: 90,
      changedBy: null,
      changedAt: null,
    });
    await em.flush();
    expect((await all()).find((d) => d.kind === 'candidate')).toMatchObject({
      setting: 'off',
      by: null,
      at: null,
    });
    const exported = await exportKnowledge(
      { em: t.app.orm.em.fork() } as never,
      {
        accountId: ACCOUNT,
      } as never,
    );
    expect(
      exported.json['knowledge/ai-dials.json'].find(
        (d: { kind: string }) => d.kind === 'candidate',
      ),
    ).toMatchObject({ by: null, at: null });
    await em.nativeDelete(DialEntity, { accountId: ACCOUNT, kind: 'candidate' });
  });

  it('goes with the account’s export and deletion', async () => {
    const ctx = { em: t.app.orm.em.fork() } as never;
    const exported = await exportKnowledge(ctx, { accountId: ACCOUNT } as never);
    const dials = exported.json['knowledge/ai-dials.json'];
    expect(dials.map((d: { kind: string }) => d.kind).sort()).toEqual(
      ['angry', 'notification', 'personal', 'sales-lead'].sort(),
    );
    expect(dials[0]).toEqual({
      kind: expect.any(String),
      setting: expect.any(String),
      locked: expect.any(Boolean),
      threshold: 90,
      by: member.id,
      at: expect.any(String),
    });
    await deleteKnowledge(ctx, { accountId: ACCOUNT } as never);
    expect(await rows()).toHaveLength(0);
    expect((await all()).map((d) => d.setting)).toEqual(DIAL_KINDS.map(startOf));
  });
});

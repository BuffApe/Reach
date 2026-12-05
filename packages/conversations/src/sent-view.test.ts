// @vitest-environment node
// How Sent opens (C-144): each member makes her own default (her team's, her product's, or everything),
// a watcher too; it is hers alone, refused for anyone signed out or outside the workspace, and goes with
// the account's export and deletion. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteConversations, exportConversations } from './privacy.ts';
import { SentViewEntity } from './sent-view.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    conversations: {
      package: 'conversations-extension',
      reads: ['content', 'contact'],
      hosts: [],
    },
  },
});

const SAM = '01928c6e-0000-7000-8000-0000000000c1';
const WES = '01928c6e-0000-7000-8000-0000000000c3';
const STRANGER = '01928c6e-0000-7000-8000-0000000000c9';
const as = (id: string) => ({ ...member, id });
const PATH = '/v1/ext/conversations/sent-view';

describe('how Sent opens', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
  });
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'PUT', who: object | null, payload?: object) =>
    t.server.inject({
      method,
      url: PATH,
      headers: who ? actAs(who as never) : {},
      ...(payload ? { payload } : {}),
    });
  const opensOn = async (who: object) => (await call('GET', who)).json().opensOn;

  it('opens on everything until she makes another way her own, and only for her', async () => {
    expect(await opensOn(member)).toBeNull();
    const made = await call('PUT', member, { opensOn: 'team' });
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json()).toEqual({ opensOn: 'team' });
    expect(await opensOn(member)).toBe('team');
    // Sam's Sent still opens on everything: the default is hers, not the team's.
    expect(await opensOn(as(SAM))).toBeNull();
    await call('PUT', member, { opensOn: 'product' });
    expect(await opensOn(member)).toBe('product');
    // Unchecked: Sent opens on everything again.
    await call('PUT', member, { opensOn: null });
    expect(await opensOn(member)).toBeNull();
    expect(await t.app.orm.em.fork().count(SentViewEntity, { memberId: member.id })).toBe(0);
  });

  it('is a watcher’s own too', async () => {
    const made = await call('PUT', as(WES), { opensOn: 'product' });
    expect(made.statusCode, made.body).toBe(200);
    expect(await opensOn(as(WES))).toBe('product');
  });

  it('refuses a kind Sent does not hold, someone signed out, and someone outside the workspace', async () => {
    expect((await call('PUT', member, { opensOn: 'robots' })).statusCode).toBe(400);
    expect((await call('GET', null)).statusCode).toBe(401);
    expect((await call('PUT', null, { opensOn: 'team' })).statusCode).toBe(401);
    expect((await call('GET', as(STRANGER))).statusCode).toBe(403);
    expect((await call('PUT', as(STRANGER), { opensOn: 'team' })).statusCode).toBe(403);
  });

  it('is part of the account’s data: exported with it, deleted with it', async () => {
    await call('PUT', as(SAM), { opensOn: 'team' });
    const people = { accountId: MINIMAL.account.id, userIds: [member.id], subjects: {} };
    const exported = await exportConversations(t.app.ctx(), people);
    expect(exported.json['conversations/sent-views.json']).toContainEqual({
      memberId: SAM,
      opensOn: 'team',
    });
    await deleteConversations(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect(await t.app.orm.em.fork().count(SentViewEntity, { accountId: MINIMAL.account.id })).toBe(
      0,
    );
  });
});

// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LineEntity } from '../../channels/src/entity.ts';
import channels from '../../channels/src/server.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

// Mail to someone's own address is theirs from the start (C-021, Q9, C-113).
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    conversations: {
      package: 'conversations-extension',
      reads: ['content', 'contact'],
      hosts: [],
    },
  },
});

const OWNER = member.id;
const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const ANA = '01928c6e-0000-7000-8000-0000000000a2';
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';

describe("conversations on someone's own address", () => {
  let t: TestApp;
  let own: string;
  let shared: string;

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), channels, extension],
    });
    await seedMembers(t, [
      { userId: OWNER, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: ANA, role: 'teammate' },
    ]);
    const em = t.app.orm.em.fork();
    const accountId = member.accountIds?.[0] as string;
    const line = (address: string, ownerId: string | null, personal: boolean) =>
      em.create(LineEntity, {
        accountId,
        kind: 'email',
        address,
        capabilities: 'texts',
        purpose: personal ? 'founder' : 'support',
        ownerId,
        hours: null,
        privateCodes: false,
        status: 'active',
        personal,
        signAs: 'person',
        createdAt: new Date(),
      });
    const mine = line('sam@shop.example', SAM, true);
    const team = line('hello@shop.example', null, false);
    await em.flush();
    own = mine.id;
    shared = team.id;
  });
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST', url: string, who: object, payload?: object) =>
    t.server.inject({ method, url, headers: actAs(who as never), ...(payload ? { payload } : {}) });
  const open = (lineId: string, peer: string) =>
    call('POST', `${base}/open`, member, {
      lineId,
      peer,
      body: 'Hello',
      reference: `${lineId}${peer}`,
    });
  const take = (id: string, who: object) => call('POST', `${base}/threads/${id}/take`, who, {});
  const hand = (id: string, memberId: string, who: object) =>
    call('POST', `${base}/threads/${id}/assign`, who, { memberId });
  const ids = async (view: string, who: object) =>
    (await call('GET', `${base}/threads?view=${view}&limit=100`, who))
      .json()
      .items.map((thread: { id: string }) => thread.id);

  it('is held by its address’s owner from the start, and is theirs in Mine, never Unassigned', async () => {
    const opened = await open(own, 'dana@example.com');
    expect(opened.statusCode, opened.body).toBe(200);
    const { thread } = opened.json();
    expect(thread.holder).toMatchObject({ memberId: SAM });
    expect(await ids('mine', as(SAM))).toContain(thread.id);
    expect(await ids('unassigned', member)).not.toContain(thread.id);
    // More mail on it changes nothing.
    const more = await call('POST', `${base}/open`, member, {
      lineId: own,
      peer: 'dana@example.com',
      body: 'Again',
    });
    expect(more.json().thread.holder).toMatchObject({ memberId: SAM });
  });

  it('is not picked up or taken by anyone else, the owner too: they ask in a note', async () => {
    const [id] = await ids('mine', as(SAM));
    for (const who of [as(ANA), member]) {
      const refused = await take(id, who);
      expect(refused.statusCode, refused.body).toBe(403);
      expect(refused.json().messageKey).toBe('conversations.errors.own');
    }
    expect((await take(id, as(SAM))).statusCode).toBe(200);
    expect(
      (await call('GET', `${base}/threads/${id}`, as(SAM))).json().thread.holder,
    ).toMatchObject({ memberId: SAM });
  });

  it('is not handed to anyone, by its owner or by the workspace’s owner', async () => {
    const [id] = await ids('mine', as(SAM));
    for (const who of [as(SAM), member]) {
      const refused = await hand(id, ANA, who);
      expect(refused.statusCode, refused.body).toBe(403);
    }
    expect(await ids('mine', as(ANA))).toEqual([]);
  });

  it('leaves a shared address as it was: the first to pick it up holds it, the owner takes it back', async () => {
    const { thread } = (await open(shared, 'lena@example.com')).json();
    expect(thread.holder).toBeNull();
    expect((await take(thread.id, as(SAM))).statusCode).toBe(200);
    expect((await take(thread.id, as(ANA))).statusCode).toBe(403);
    const back = await take(thread.id, member);
    expect(back.statusCode, back.body).toBe(200);
    expect(back.json().thread.holder).toMatchObject({ memberId: OWNER });
  });
});

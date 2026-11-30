// @vitest-environment node
// How an email reads, and Spam (C-112), in `conversations` alone: what an item keeps beside its words,
// the Spam view that no other view shares, "Not spam" and "Always show", and who may do either.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import channels from '../../channels/src/server.ts';
import { exportConversations } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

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

const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';

const mail = {
  blocks: [
    { kind: 'heading', id: 'b0', text: 'Issue 48' },
    { kind: 'link', id: 'b1', text: 'Read', address: 'a.example/x', href: 'https://a.example/x' },
  ],
  quoted: 'Earlier',
  files: [{ id: 'f0', name: 'Deck.pdf', kind: 'pdf', bytes: 1024 }],
  unconfirmed: 'paypal.example',
};

describe('mail that reads well, and Spam', () => {
  let t: TestApp;
  let lineId: string;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), channels, extension],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
    const line = await call('POST', '/v1/ext/channels/lines', member, {
      kind: 'email',
      address: 'hello@shop.example',
      purpose: 'support',
    });
    lineId = line.json().line.id;
  });
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST', url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const open = (peer: string, extra: object = {}) =>
    call('POST', `${base}/open`, member, { lineId, peer, body: 'Hello', ...extra });
  const view = async (name: string) =>
    (await call('GET', `${base}/threads?view=${name}&limit=100`))
      .json()
      .items.map((x: { id: string }) => x.id);

  it('keeps how a mail reads beside its words, and gives it back with the thread', async () => {
    const opened = await open('rich@example.com', { mail, reference: 'r-1' });
    expect(opened.statusCode, opened.body).toBe(200);
    expect(opened.json().item.mail).toEqual(mail);
    const id = opened.json().thread.id;
    const read = (await call('GET', `${base}/threads/${id}`)).json();
    expect(read.items[0].mail).toEqual(mail);
    expect(read.thread).toMatchObject({ spam: false, showImages: false });
    const plain = await open('plain@example.com');
    expect(plain.json().item.mail).toBeNull();
    const out = await exportConversations(t.app.ctx(), {
      accountId: member.accountIds?.[0] as string,
      anonymousId: 'anon',
    } as never);
    const items = out.json['conversations/items.json'] as { mail: unknown }[];
    expect(items.map((x) => x.mail)).toContainEqual(mail);
  });

  it('refuses a mail that carries a link that is not a web address, or too much', async () => {
    const bad = (blocks: object[]) => open('bad@example.com', { mail: { blocks } });
    for (const href of ['javascript:x', 'data:text/html,x', 'ftp://a.example/']) {
      const link = { kind: 'link', id: 'b0', text: 'x', address: 'x', href };
      expect((await bad([link])).statusCode, href).toBe(400);
    }
    expect((await bad([{ kind: 'script', id: 'b0', text: 'x' }])).statusCode).toBe(400);
    const many = Array.from({ length: 401 }, (_, i) => ({ kind: 'para', id: `b${i}`, text: 'x' }));
    expect((await bad(many)).statusCode).toBe(400);
  });

  it('starts spam in Spam, in no other view, and leaves a conversation already in the inbox alone', async () => {
    const spam = await open('spam@junk.example', { spam: true });
    const id = spam.json().thread.id;
    expect(spam.json().thread.spam).toBe(true);
    expect(await view('spam')).toContain(id);
    for (const other of ['mine', 'unassigned', 'open', 'snoozed', 'done', 'all']) {
      expect(await view(other)).not.toContain(id);
    }
    // More from them stays in Spam, and an outgoing item never starts one there.
    expect((await open('spam@junk.example', { spam: true })).json().thread.spam).toBe(true);
    expect(
      (await open('out@junk.example', { spam: true, direction: 'out' })).json().thread.spam,
    ).toBe(false);
    // Someone the team already talks with: the spam verdict does not move them.
    const known = await open('known@example.com');
    const again = await open('known@example.com', { spam: true });
    expect(again.json().thread.id).toBe(known.json().thread.id);
    expect(again.json().thread.spam).toBe(false);
  });

  it('moves a conversation back with "Not spam", for an Owner and a Teammate, never a Watcher', async () => {
    const id = (await open('maybe@junk.example', { spam: true })).json().thread.id;
    const refused = await call('POST', `${base}/threads/${id}/not-spam`, as(WES), {});
    expect(refused.statusCode).toBe(403);
    expect(await view('spam')).toContain(id);
    // Without `contacts` there is nothing to remember the sender in; the conversation still moves.
    const moved = await call('POST', `${base}/threads/${id}/not-spam`, as(SAM), {});
    expect(moved.statusCode, moved.body).toBe(200);
    expect(moved.json().thread.spam).toBe(false);
    expect(await view('spam')).not.toContain(id);
    expect(await view('open')).toContain(id);
    // Not in Spam: nothing changes.
    expect(
      (await call('POST', `${base}/threads/${id}/not-spam`, member, {})).json().thread.spam,
    ).toBe(false);
    const missing = await call(
      'POST',
      `${base}/threads/01928c6e-0000-7000-8000-0000000000ff/not-spam`,
      member,
      {},
    );
    expect(missing.statusCode).toBe(404);
  });

  it('remembers "Always show" on the conversation, for a Teammate, never a Watcher', async () => {
    const id = (await open('shown@example.com', { mail })).json().thread.id;
    expect((await call('POST', `${base}/threads/${id}/show-images`, as(WES), {})).statusCode).toBe(
      403,
    );
    const shown = await call('POST', `${base}/threads/${id}/show-images`, as(SAM), {});
    expect(shown.json().thread.showImages).toBe(true);
    expect((await call('GET', `${base}/threads/${id}`)).json().thread.showImages).toBe(true);
  });
});

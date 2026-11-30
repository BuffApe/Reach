// @vitest-environment node
// Mail that reads well, across the three packages (C-112): what arrives is cleaned and kept beside its
// words, spam waits in Spam and makes nobody a contact, a virus never arrives, and "Not spam" lets a
// sender's later mail in.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import contacts from '../../contacts/src/server.ts';
import conversations from '../../conversations/src/server.ts';
import channels from './server.ts';
import { simulateInbound } from './simulate-inbound.ts';

const reads = ['content', 'contact'] as const;
const productOf = (...names: string[]) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions: Object.fromEntries(
      names.map((name) => [
        name,
        {
          package: `${name}-extension`,
          reads: [...reads],
          // A wider grant is fine: contacts calls Stripe (C-110), and none of these others call anyone.
          hosts: ['connect.stripe.com', 'api.stripe.com'],
          places: ['api.stripe.com'],
        },
      ]),
    ),
  });

const ACCOUNT = member.accountIds?.[0] as string;
const HELLO = 'hello@maya.example';

interface Listed {
  id: string;
  peer: string;
  spam: boolean;
  showImages: boolean;
  personId: string | null;
}
interface Item {
  kind: string;
  body: string;
  direction: string;
  mail: null | {
    blocks: { kind: string; text?: string; alt?: string; address?: string; href?: string }[];
    quoted?: string;
    forwarded?: boolean;
    files?: { name: string; kind: string; bytes: number }[];
    unconfirmed?: string;
  };
}

async function start(names: string[], modules: object[]) {
  const composition = productOf(...names);
  const t = await createProductTestApp({
    product: composition,
    modules: [...buffcoreModules(composition), ...modules] as never,
  });
  const call = (method: 'GET' | 'POST', url: string, payload?: object, who: object = member) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const domain = await call('POST', '/v1/ext/channels/domains', { name: 'maya.example' });
  const domainId = domain.json().domain.id as string;
  await call('POST', `/v1/ext/channels/domains/${domainId}/check`, {});
  const line = await call('POST', `/v1/ext/channels/domains/${domainId}/addresses`, {
    name: 'hello',
    purpose: 'support',
  });
  expect(line.statusCode, line.body).toBe(200);
  const arrive = (from: string, mail: Partial<Parameters<typeof simulateInbound>[2]> = {}) =>
    simulateInbound(t.app, ACCOUNT, { to: HELLO, from, body: '', ...mail });
  const view = async (name: string) =>
    (await call('GET', `/v1/ext/conversations/threads?view=${name}&limit=100`)).json()
      .items as Listed[];
  const items = async (id: string) =>
    (await call('GET', `/v1/ext/conversations/threads/${id}`)).json().items as Item[];
  const find = async (email: string) =>
    (await call('GET', `/v1/ext/contacts/find?email=${encodeURIComponent(email)}`)).json();
  return { t, call, arrive, view, items, find, lineId: line.json().line.id as string };
}

describe('mail that reads well, with contacts (C-112)', () => {
  let s: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    s = await start(['contacts', 'channels', 'conversations'], [contacts, channels, conversations]);
  }, 60_000);
  afterAll(async () => s?.t.close());

  const only = async (peer: string) => {
    const all = [...(await s.view('all')), ...(await s.view('spam'))];
    return all.find((one) => one.peer === peer) as Listed;
  };

  it('keeps an HTML mail as clean blocks beside its words, and nothing that could run', async () => {
    const html =
      '<h1>Issue 48</h1><script>steal()</script><p>Read <a href="https://smallteams.example/issues/48?utm=x">the issue</a>.</p>' +
      '<img src="https://track.example/p.gif" width="1" height="1"><img src="https://cdn.example/a.png" alt="Chart">' +
      '<form action="https://evil.example"><input name="p"></form>';
    expect(await s.arrive('news@smallteams.example', { subject: 'Issue 48', body: '', html })).toBe(
      'stored',
    );
    const thread = await only('news@smallteams.example');
    const [item] = await s.items(thread.id);
    expect(item?.body).toBe('Issue 48\n\nIssue 48\n\nRead\n\nthe issue\n\n.\n\nChart');
    expect(item?.mail?.blocks).toMatchObject([
      { kind: 'heading', text: 'Issue 48' },
      { kind: 'para', text: 'Read' },
      {
        kind: 'link',
        text: 'the issue',
        address: 'smallteams.example/issues/48',
        href: 'https://smallteams.example/issues/48?utm=x',
      },
      { kind: 'para', text: '.' },
      { kind: 'image', alt: 'Chart' },
    ]);
    const text = JSON.stringify(item?.mail);
    expect(text).not.toMatch(/steal|track\.example|cdn\.example|evil|script|<form/);
    expect(thread.spam).toBe(false);
  });

  it('keeps a plain mail as it is: no extra, until it quotes, has files or a doubtful sender', async () => {
    await s.arrive('dana@example.com', { subject: 'Hi', body: 'Just words.' });
    const plain = await only('dana@example.com');
    expect((await s.items(plain.id))[0]?.mail).toBeNull();

    await s.arrive('lee@example.com', {
      body: 'Thursday works.\n\nOn Mon, Dana wrote:\n> Can we meet?',
      files: [{ name: 'Deck.pdf', type: 'application/pdf', bytes: 248_000 }],
      checks: { sender: 'unconfirmed' },
    });
    const lee = await only('lee@example.com');
    expect((await s.items(lee.id))[0]?.mail).toMatchObject({
      blocks: [{ kind: 'para', text: 'Thursday works.' }],
      quoted: 'On Mon, Dana wrote:\nCan we meet?',
      files: [{ name: 'Deck.pdf', kind: 'pdf', bytes: 248_000 }],
      unconfirmed: 'example.com',
    });
  });

  it('never lets a mail marked as a virus reach the inbox, and keeps nothing of it', async () => {
    expect(await s.arrive('bad@virus.example', { body: 'open me', checks: { virus: true } })).toBe(
      'ignored',
    );
    expect([...(await s.view('all')), ...(await s.view('spam'))].map((x) => x.peer)).not.toContain(
      'bad@virus.example',
    );
    const kept = await s.call('GET', '/v1/ext/channels/messages?limit=100');
    expect(JSON.stringify(kept.json())).not.toContain('virus.example');
  });

  it('files spam in Spam, makes nobody a contact, and asks nothing of them', async () => {
    await s.arrive('promo@deals.example', { body: 'STOP', checks: { spam: true } });
    const thread = await only('promo@deals.example');
    expect(thread).toMatchObject({ spam: true, personId: null });
    expect((await s.view('spam')).map((x) => x.id)).toContain(thread.id);
    for (const view of ['mine', 'unassigned', 'open', 'snoozed', 'done', 'all']) {
      expect((await s.view(view)).map((x) => x.id)).not.toContain(thread.id);
    }
    expect((await s.find('promo@deals.example')).id).toBeNull();
  });

  it('says "Not spam": it moves back, the address is marked, and its later mail comes in', async () => {
    await s.arrive('maybe@shop.example', { body: 'Your order', checks: { spam: true } });
    const thread = await only('maybe@shop.example');
    expect(thread.spam).toBe(true);
    const moved = await s.call('POST', `/v1/ext/conversations/threads/${thread.id}/not-spam`, {});
    expect(moved.statusCode, moved.body).toBe(200);
    expect(moved.json().thread.spam).toBe(false);
    expect((await s.view('spam')).map((x) => x.id)).not.toContain(thread.id);
    expect((await s.view('open')).map((x) => x.id)).toContain(thread.id);
    expect((await s.find('maybe@shop.example')).id).not.toBeNull();
    // Saying it twice changes nothing.
    const again = await s.call('POST', `/v1/ext/conversations/threads/${thread.id}/not-spam`, {});
    expect(again.json().thread.spam).toBe(false);

    // Later mail comes in, written another way, and from a thread of its own: the address is what is marked.
    const marked = await s.call('GET', '/v1/ext/contacts/not-spam?email=Maybe%2Btag@Shop.example');
    expect(marked.json()).toEqual({ notSpam: true });
    await s.call('POST', '/v1/ext/contacts/not-spam', { email: 'fresh@shop.example' });
    await s.arrive('Fresh@Shop.example', { body: 'Hello', checks: { spam: true } });
    expect((await only('fresh@shop.example')).spam).toBe(false);
    const unmarked = await s.call('GET', '/v1/ext/contacts/not-spam?email=nobody@shop.example');
    expect(unmarked.json()).toEqual({ notSpam: false });
  });

  it('leaves spam from someone the team already talks with in the inbox thread', async () => {
    await s.arrive('ana@example.com', { body: 'Hello' });
    await s.arrive('ana@example.com', { body: 'Buy now', checks: { spam: true } });
    const thread = await only('ana@example.com');
    expect(thread.spam).toBe(false);
    expect(await s.items(thread.id)).toHaveLength(2);
  });

  it('remembers "Always show from this sender" on the conversation', async () => {
    const thread = await only('news@smallteams.example');
    expect(thread.showImages).toBe(false);
    const shown = await s.call(
      'POST',
      `/v1/ext/conversations/threads/${thread.id}/show-images`,
      {},
    );
    expect(shown.json().thread.showImages).toBe(true);
    expect((await only('news@smallteams.example')).showImages).toBe(true);
  });

  it('refuses a link that is not a web address, however it got there', async () => {
    const lineId = s.lineId;
    for (const href of ['javascript:alert(1)', 'data:text/html,x', 'mailto:a@b.example']) {
      const refused = await s.call('POST', '/v1/ext/conversations/open', {
        lineId,
        peer: 'x@example.com',
        body: 'x',
        mail: { blocks: [{ kind: 'link', id: 'b0', text: 'x', address: 'x', href }] },
      });
      expect(refused.statusCode, href).toBe(400);
    }
  });
});

describe('mail that reads well, with only channels and conversations (C-112)', () => {
  let s: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    s = await start(['channels', 'conversations'], [channels, conversations]);
  }, 60_000);
  afterAll(async () => s?.t.close());

  it('still files spam in Spam, and "Not spam" still moves it back', async () => {
    await s.arrive('promo@deals.example', { body: 'Buy', checks: { spam: true } });
    const [thread] = await s.view('spam');
    expect(thread?.peer).toBe('promo@deals.example');
    const moved = await s.call('POST', `/v1/ext/conversations/threads/${thread?.id}/not-spam`, {});
    expect(moved.json().thread.spam).toBe(false);
  });
});

// @vitest-environment node
// What the inbox screens read and do (C-020), against a real `contacts`, `channels` and `flows`:
// the views and one line's, each row with who it is with and its newest words, and a reply that
// passes the sending gate and goes out on the line. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { findPeople } from '@buffcore/modules/identity';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MessageEntity } from '../../channels/src/entity.ts';
import { TEAMMATE as CHANNELS } from '../../channels/src/rights.ts';
import channels from '../../channels/src/server.ts';
import contacts from '../../contacts/src/server.ts';
import { TEAMMATE as FLOWS } from '../../flows/src/rights.ts';
import flows from '../../flows/src/server.ts';
import { ItemEntity } from './entity.ts';
import { TEAMMATE, WATCHER } from './rights.ts';
import extension from './server.ts';
import { seedMembers } from './test/members.ts';

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  conversations: {
    package: 'conversations-extension',
    reads: ['content', 'contact'],
    hosts: [],
  },
};
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: grant,
});
const identity = {
  accountRoles: { teammate: [...TEAMMATE, ...CHANNELS, ...FLOWS], watcher: [...WATCHER] },
};

const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const NOBODY = '01928c6e-0000-7000-8000-00000000dead';
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';

describe('the inbox', () => {
  let t: TestApp;
  let hello: string;
  let billing: string;
  let dana: string;
  /** Until a line's domain is ready it sends only to its owner, so a reply that goes is to her. */
  let mine: { id: string; email: string };

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), contacts, channels, flows, extension],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
    hello = await line('hello@shop.example');
    billing = await line('billing@shop.example');
    dana = await person('Dana Whitfield', 'dana@example.com');
    const [owner] = await findPeople(t.app.orm.em.fork(), [member.id]);
    const email = owner?.email ?? '';
    mine = { id: await person('Maya Torres', email), email };
  });
  afterAll(async () => t?.close());

  const call = (
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    who: object = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  async function line(address: string) {
    const made = await call('POST', '/v1/ext/channels/lines', member, {
      kind: 'email',
      address,
      purpose: 'support',
    });
    return made.json().line.id as string;
  }
  async function person(name: string, email: string) {
    const made = await call('POST', '/v1/ext/contacts/people', member, { name, email });
    return made.json().person.id as string;
  }
  const open = (lineId: string, peer: string, body: string, extra: object = {}) =>
    call('POST', `${base}/open`, member, { lineId, peer, body, ...extra });
  const ids = async (query: string, who: object = member) =>
    (await call('GET', `${base}/threads?limit=100&${query}`, who))
      .json()
      .items.map((x: { id: string }) => x.id);
  const reply = (id: string, text: string, who: object = member) =>
    call('POST', `${base}/threads/${id}/reply`, who, { text });

  it('lists a row with who it is with and its newest words, and the views by state', async () => {
    const first = (
      await open(hello, 'dana@example.com', 'Can you send the invoice?', {
        personId: dana,
      })
    ).json().thread;
    await open(hello, 'dana@example.com', 'Also, the date.', { personId: dana });
    const second = (await open(billing, 'pat@example.com', 'Where is my refund?')).json().thread;
    const third = (await open(hello, 'kim@example.com', 'Hi there')).json().thread;

    const listed = (await call('GET', `${base}/threads?view=open&limit=100`)).json().items;
    const row = listed.find((x: { id: string }) => x.id === first.id);
    expect(row).toMatchObject({
      name: 'Dana Whitfield',
      peer: 'dana@example.com',
      last: { body: 'Also, the date.', direction: 'in' },
    });
    const unnamed = listed.find((x: { id: string }) => x.id === second.id);
    expect(unnamed).toMatchObject({ name: null, last: { body: 'Where is my refund?' } });

    // One address's own view keeps only its line's conversations.
    expect(await ids(`view=open&lineId=${billing}`)).toEqual([second.id]);
    expect((await ids(`view=open&lineId=${hello}`)).sort()).toEqual([first.id, third.id].sort());

    // Held, snoozed and finished ones leave the ones nobody holds, and each has its own view.
    expect((await call('POST', `${base}/threads/${first.id}/take`, member, {})).statusCode).toBe(
      200,
    );
    expect(await ids('view=unassigned')).not.toContain(first.id);
    expect(await ids('view=open')).toContain(first.id);
    const until = new Date(Date.now() + 3_600_000).toISOString();
    await call('PATCH', `${base}/threads/${first.id}`, member, { snoozedUntil: until });
    expect(await ids('view=snoozed')).toEqual([first.id]);
    expect(await ids('view=open')).not.toContain(first.id);
    await call('PATCH', `${base}/threads/${third.id}`, member, { status: 'done' });
    expect(await ids('view=done')).toEqual([third.id]);
    expect(await ids('view=open')).toEqual([second.id]);
    expect((await ids('view=all')).sort()).toEqual([first.id, second.id, third.id].sort());
  });

  it('answers on the line, through the gate, and the reply joins the timeline', async () => {
    const opened = (await open(billing, mine.email, 'A question', { personId: mine.id })).json();
    const sent = await reply(opened.thread.id, 'Happy to help.');
    expect(sent.statusCode, sent.body).toBe(200);
    expect(sent.json()).toMatchObject({
      sent: true,
      item: { kind: 'message', direction: 'out', body: 'Happy to help.' },
    });
    const thread = (await call('GET', `${base}/threads/${opened.thread.id}`)).json();
    expect(thread.items.map((x: { body: string }) => x.body)).toEqual([
      'A question',
      'Happy to help.',
    ]);
    // The message went out through channels on that line.
    const messages = (await call('GET', `/v1/ext/channels/messages?lineId=${billing}`)).json();
    expect(messages.items[0]).toMatchObject({ direction: 'out', body: 'Happy to help.' });
  });

  it('keeps the conversation’s subject on a reply, with one Re: (C-139)', async () => {
    const opened = (
      await open(billing, mine.email, 'About my invoice', { personId: mine.id })
    ).json();
    // The mail it opened from, as channels kept it: its subject already answers one.
    const em = t.app.orm.em.fork();
    const [first] = await em.find(ItemEntity, { threadId: opened.thread.id });
    const arrived = em.create(MessageEntity, {
      accountId: member.accountIds?.[0] as string,
      lineId: billing,
      channel: 'email',
      direction: 'in',
      personId: null,
      peer: mine.email,
      subject: 'RE: Invoice for October',
      body: 'About my invoice',
      status: 'received',
      providerId: null,
      costCents: 0,
      sentBy: null,
      createdAt: new Date(),
    });
    if (first) first.reference = arrived.id;
    await em.flush();
    expect((await reply(opened.thread.id, 'Sent it again.')).statusCode).toBe(200);
    const messages = (await call('GET', `/v1/ext/channels/messages?lineId=${billing}`)).json();
    expect(messages.items[0]).toMatchObject({
      direction: 'out',
      body: 'Sent it again.',
      subject: 'Re: Invoice for October',
    });
  });

  it('sends nothing, and says why, when the gate skips the person', async () => {
    const opened = (await open(hello, 'ghost@example.com', 'Hello?', { personId: NOBODY })).json();
    const held = await reply(opened.thread.id, 'Hi!');
    expect(held.statusCode, held.body).toBe(200);
    expect(held.json()).toMatchObject({ sent: false, item: null });
    expect(held.json().why).toEqual(expect.any(String));
    const thread = (await call('GET', `${base}/threads/${opened.thread.id}`)).json();
    expect(thread.items).toHaveLength(1);
  });

  it('cannot answer a conversation with nobody in People, and a watcher never answers', async () => {
    const opened = (await open(hello, 'stranger@example.com', 'Hello')).json();
    const none = await reply(opened.thread.id, 'Hi');
    expect(none.statusCode).toBe(409);
    expect(none.json().code).toBe('conflict');
    const watched = await reply(opened.thread.id, 'Hi', as(WES));
    expect(watched.statusCode).toBe(403);
    // A teammate may.
    const theirs = (await open(hello, mine.email, 'Hi', { personId: mine.id })).json();
    expect((await reply(theirs.thread.id, 'Hello', as(SAM))).statusCode).toBe(200);
  });

  it('says so, and sends nothing, when the line is not ready to send to others', async () => {
    const opened = (await open(hello, 'lee@example.com', 'Hi', { personId: dana })).json();
    const refused = await reply(opened.thread.id, 'Hello');
    expect(refused.statusCode).toBe(400);
    expect(refused.json().messageKey).toBe('channels.errors.ownAddressOnly');
    const thread = (await call('GET', `${base}/threads/${opened.thread.id}`)).json();
    expect(thread.items).toHaveLength(1);
  });

  it('shows no words for a voicemail the caller may not hear', async () => {
    const opened = (
      await open(hello, 'vm@example.com', 'Call me back', { kind: 'voicemail' })
    ).json();
    const seenByOwner = (await call('GET', `${base}/threads?view=open&limit=100`)).json().items;
    const mine = seenByOwner.find((x: { id: string }) => x.id === opened.thread.id);
    expect(mine.last.body).toBe('Call me back');
    const seenBySam = (await call('GET', `${base}/threads?view=open&limit=100`, as(SAM))).json()
      .items;
    const theirs = seenBySam.find((x: { id: string }) => x.id === opened.thread.id);
    expect(theirs.last.body).toBe('');
  });
});

describe('a reply with a package missing', () => {
  const LINE = '01928c6e-0000-7000-8000-0000000000c1';
  const PERSON = '01928c6e-0000-7000-8000-0000000000c2';

  /** A small workspace with only some of the packages: a conversation with a person is opened in it. */
  async function appWith(keys: (keyof typeof grant)[], modules: object[]) {
    const wanted = defineProduct({
      name: 'test',
      buffcore: BUFFCORE_VERSION,
      platforms: ['web'],
      locales: ['en', 'es'],
      features: ['api-keys'],
      extensions: Object.fromEntries(keys.map((key) => [key, grant[key]])),
    });
    const app = await createProductTestApp({
      product: wanted,
      modules: [...buffcoreModules(wanted), ...modules, extension] as never,
    });
    const post = (url: string, payload: object) =>
      app.server.inject({ method: 'POST', url, headers: actAs(member), payload });
    return { app, post };
  }

  it('says the sending checks are off with no flows, and gives no name with no contacts', async () => {
    const { app, post } = await appWith(['conversations'], []);
    try {
      const opened = await post(`${base}/open`, {
        lineId: LINE,
        peer: 'a@example.com',
        body: 'Hi',
        personId: PERSON,
      });
      expect(opened.json().thread).toMatchObject({ personId: PERSON, name: null });
      const refused = await post(`${base}/threads/${opened.json().thread.id}/reply`, {
        text: 'Hello',
      });
      expect(refused.statusCode).toBe(409);
      expect(refused.json().messageKey).toBe('conversations.errors.noGate');
    } finally {
      await app.close();
    }
  });

  it('says the line is not there with no channels, and still names the person', async () => {
    const { app, post } = await appWith(['contacts', 'flows', 'conversations'], [contacts, flows]);
    try {
      const made = await post('/v1/ext/contacts/people', { name: 'Ann', email: 'a@example.com' });
      const opened = await post(`${base}/open`, {
        lineId: LINE,
        peer: 'a@example.com',
        body: 'Hi',
        personId: made.json().person.id,
      });
      expect(opened.json().thread.name).toBe('Ann');
      const refused = await post(`${base}/threads/${opened.json().thread.id}/reply`, {
        text: 'Hello',
      });
      expect(refused.statusCode).toBe(409);
      expect(refused.json().messageKey).toBe('conversations.errors.noChannel');
    } finally {
      await app.close();
    }
  });
});

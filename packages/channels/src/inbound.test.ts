// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { Event } from '@buffcore/modules/events';
import { actAs, createProductTestApp, member } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import contacts from '../../contacts/src/server.ts';
import { ThreadEntity } from '../../conversations/src/entity.ts';
import conversations from '../../conversations/src/server.ts';
import { LineEntity } from './entity.ts';
import channels from './server.ts';
import { simulateInbound } from './simulate-inbound.ts';

// The inbound path across the three packages (C-074), and then channels with only conversations.
const reads = ['content', 'contact'] as const;
const extension = (name: string) => ({
  package: `${name}-extension`,
  reads: [...reads],
  // A wider grant is fine: contacts calls Stripe (C-110), and none of these others call anyone.
  hosts: ['connect.stripe.com', 'api.stripe.com'],
  places: ['api.stripe.com'],
});
const productOf = (...names: string[]) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions: Object.fromEntries(names.map((name) => [name, extension(name)])),
  });

const ACCOUNT = member.accountIds?.[0] as string;
const HELLO = 'hello@maya.example';

/** A started app with a line the mail arrives on, and the calls a test makes. */
async function start(composition: ReturnType<typeof productOf>, modules: object[]) {
  const t = await createProductTestApp({
    product: composition,
    modules: [...buffcoreModules(composition), ...modules] as never,
  });
  const call = (method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });
  // The line is an address on a ready domain (the fake DNS finds every record), so mail can go out on it.
  const domain = await call('POST', '/v1/ext/channels/domains', { name: 'maya.example' });
  const domainId = domain.json().domain.id as string;
  await call('POST', `/v1/ext/channels/domains/${domainId}/check`, {});
  const line = await call('POST', `/v1/ext/channels/domains/${domainId}/addresses`, {
    name: 'hello',
    purpose: 'support',
  });
  expect(line.statusCode, line.body).toBe(200);
  const lineId = line.json().line.id as string;
  const arrive = (from: string, body: string, subject = '') =>
    simulateInbound(t.app, ACCOUNT, { to: HELLO, from, subject, body });
  const threads = async () =>
    (await call('GET', '/v1/ext/conversations/threads?view=all&limit=100')).json().items as {
      id: string;
      peer: string;
      personId: string | null;
      status: string;
    }[];
  const timeline = async (id: string) =>
    (await call('GET', `/v1/ext/conversations/threads/${id}`)).json().items as {
      body: string;
      direction: string;
    }[];
  const sent = async (to: string) =>
    (
      (await call('GET', '/v1/ext/channels/messages?direction=out&limit=100')).json().items as {
        peer: string;
        subject: string;
      }[]
    ).filter((message) => message.peer === to);
  return { t, call, lineId, arrive, threads, timeline, sent };
}

describe('what arrives becomes a conversation (C-074)', () => {
  let s: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    s = await start(productOf('contacts', 'channels', 'conversations'), [
      contacts,
      channels,
      conversations,
    ]);
  }, 60_000);
  afterAll(async () => s?.t.close());

  const person = async (email: string) =>
    (await s.call('GET', `/v1/ext/contacts/find?email=${encodeURIComponent(email)}`)).json();
  const standing = async (id: string) =>
    (await s.call('GET', `/v1/ext/contacts/can-send?id=${id}&channel=email`)).json().state;
  const known = async (email: string, state?: 'agreed' | 'not-agreed') => {
    const made = await s.call('POST', '/v1/ext/contacts/people', { email });
    const id = made.json().person.id as string;
    if (state) {
      await s.call('POST', `/v1/ext/contacts/people/${id}/consent`, {
        channel: 'email',
        state,
        source: 'owner',
      });
    }
    return id;
  };
  const threadOf = async (peer: string) => (await s.threads()).find((one) => one.peer === peer);

  it('opens a conversation on the line, finds the person by key or makes one with consent unknown', async () => {
    expect(await s.arrive('Ana@Example.com', 'Do you ship?', 'Question')).toBe('stored');
    const thread = await threadOf('ana@example.com');
    expect(thread).toBeDefined();
    const ana = await person('ana@example.com');
    expect(ana.id).not.toBeNull();
    expect(thread?.personId).toBe(ana.id);
    expect(await standing(ana.id)).toBe('unknown');
    expect(await s.timeline(thread?.id as string)).toMatchObject([
      { direction: 'in', body: 'Question\n\nDo you ship?' },
    ]);

    // A second message joins the same conversation, and reopens it when it was done.
    await s.call('PATCH', `/v1/ext/conversations/threads/${thread?.id}`, { status: 'done' });
    await s.arrive('ana@example.com', 'Hello?');
    expect((await s.threads()).filter((one) => one.peer === 'ana@example.com')).toHaveLength(1);
    expect((await threadOf('ana@example.com'))?.status).toBe('open');
    expect(await s.timeline(thread?.id as string)).toHaveLength(2);
  });

  it('names the workspace a message arrived for in its event, though a provider acts for none (C-041)', async () => {
    await s.arrive('eve@example.com', 'Is this still on?');
    const events = await s.t.app.orm.em
      .fork()
      .find(Event, { name: 'channels.message_status', props: { direction: 'in' } });
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.props.account === ACCOUNT)).toBe(true);
  });

  it('uses the person who is already there, whichever way their address was written', async () => {
    const id = await known('Bo@Example.com', 'agreed');
    await s.arrive('bo@example.com', 'Where is my order?');
    expect((await threadOf('bo@example.com'))?.personId).toBe(id);
  });

  it('honours "stop" at once, tells the person, and opens no conversation', async () => {
    const id = await known('sam@example.com', 'agreed');
    expect(await standing(id)).toBe('agreed');
    expect(await s.arrive('sam@example.com', 'STOP')).toBe('stored');
    expect(await standing(id)).toBe('stopped');
    expect(await threadOf('sam@example.com')).toBeUndefined();
    expect(await s.sent('sam@example.com')).toMatchObject([{ subject: 'You are unsubscribed' }]);
    // Saying it again is honoured too, and nobody is told twice.
    await s.arrive('sam@example.com', 'unsubscribe');
    expect(await s.sent('sam@example.com')).toHaveLength(1);
    expect(await threadOf('sam@example.com')).toBeUndefined();
  });

  it('honours a stop from someone not on the list yet, and by subject when there are no words', async () => {
    await s.arrive('new@example.com', '', 'Re: Unsubscribe');
    const added = await person('new@example.com');
    expect(added.id).not.toBeNull();
    expect(await standing(added.id)).toBe('stopped');
    expect(await threadOf('new@example.com')).toBeUndefined();
    // Quoted text under the words does not matter, nor does the case or the punctuation.
    await s.arrive('quoted@example.com', 'Please stop emailing me!\n\n> Our latest update');
    expect(await standing((await person('quoted@example.com')).id)).toBe('stopped');
    await s.arrive('es@example.com', 'Darme de baja.');
    expect(await standing((await person('es@example.com')).id)).toBe('stopped');
  });

  it('keeps a message that only mentions the word as a conversation for a person to read', async () => {
    const id = await known('mia@example.com', 'agreed');
    await s.arrive('mia@example.com', "Please don't stop the updates, I like them");
    expect(await standing(id)).toBe('agreed');
    expect(await threadOf('mia@example.com')).toBeDefined();
  });

  it('makes a bounce and an out-of-office conversations too', async () => {
    await s.arrive('mailer-daemon@example.com', 'Delivery failed', 'Undeliverable: your update');
    await s.arrive('lee@example.com', 'I am away until Monday.', 'Automatic reply: update');
    for (const peer of ['mailer-daemon@example.com', 'lee@example.com']) {
      expect(await threadOf(peer), peer).toBeDefined();
    }
  });

  it('keeps and flags what comes from someone who asked not to be contacted on email', async () => {
    const flagged = async (peer: string) =>
      (await s.t.app.orm.em.fork().findOneOrFail(ThreadEntity, { peer })).noContact;
    const no = await known('no@example.com', 'not-agreed');
    await s.arrive('no@example.com', 'Can I get a refund?');
    expect(await threadOf('no@example.com')).toBeDefined();
    expect(await flagged('no@example.com')).toBe(true);
    // Their next message says otherwise once they agree: the flag follows the latest one.
    await s.call('POST', `/v1/ext/contacts/people/${no}/consent`, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
    });
    await s.arrive('no@example.com', 'Actually, thanks');
    expect(await flagged('no@example.com')).toBe(false);
    // A person who stopped and writes something else is kept and flagged too.
    const stopped = await known('gone@example.com', 'agreed');
    await s.arrive('gone@example.com', 'stop');
    expect(await standing(stopped)).toBe('stopped');
    await s.arrive('gone@example.com', 'Why did I get this in the first place?');
    expect(await flagged('gone@example.com')).toBe(true);
    // Someone who agreed, or never answered, is not flagged.
    expect(await flagged('ana@example.com')).toBe(false);
    expect(await flagged('bo@example.com')).toBe(false);
  });

  it('keeps the conversation on the address alone when contacts will not take it as an address', async () => {
    // Plain enough for the line to read, not an address contacts accepts.
    expect(await s.arrive('a@b.c', 'Hello')).toBe('stored');
    expect(await threadOf('a@b.c')).toMatchObject({ personId: null });
  });

  it('keeps what arrives for a workspace with no owner, and hands it to no one', async () => {
    const stranger = '01928c6e-0000-7000-8000-00000000ffff';
    const em = s.t.app.orm.em.fork();
    em.create(LineEntity, {
      accountId: stranger,
      kind: 'email',
      address: 'hi@nobody.example',
      capabilities: 'both',
      purpose: 'support',
      ownerId: null,
      hours: null,
    });
    await em.flush();
    const before = (await s.threads()).length;
    const arrived = await simulateInbound(s.t.app, stranger, {
      to: 'hi@nobody.example',
      from: 'zed@example.com',
      body: 'Hello',
    });
    expect(arrived).toBe('stored');
    expect(await s.threads()).toHaveLength(before);
    expect(await person('zed@example.com')).toMatchObject({ id: null });
  });

  it('honours a stop even when the reply cannot be sent on a line that only receives', async () => {
    const quiet = await s.call('POST', '/v1/ext/channels/lines', {
      kind: 'email',
      address: 'quiet@maya.example',
      purpose: 'support',
      capabilities: 'receive_only',
    });
    expect(quiet.statusCode, quiet.body).toBe(200);
    const id = await known('ray@example.com', 'agreed');
    await simulateInbound(s.t.app, ACCOUNT, {
      to: 'quiet@maya.example',
      from: 'ray@example.com',
      body: 'stop',
    });
    expect(await standing(id)).toBe('stopped');
    expect(await s.sent('ray@example.com')).toEqual([]);
  });
});

describe('what arrives with no conversations installed (C-074)', () => {
  let s: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    s = await start(productOf('contacts', 'channels'), [contacts, channels]);
  }, 60_000);
  afterAll(async () => s?.t.close());

  it('is kept with its message, the person found or made, and a stop is still honoured', async () => {
    expect(await s.arrive('kim@example.com', 'Hello')).toBe('stored');
    const kim = (await s.call('GET', '/v1/ext/contacts/find?email=kim@example.com')).json();
    expect(kim.id).not.toBeNull();
    const [kept] = (await s.call('GET', '/v1/ext/channels/messages?direction=in')).json().items;
    expect(kept).toMatchObject({ peer: 'kim@example.com', personId: kim.id });
    await s.arrive('kim@example.com', 'stop');
    const state = await s.call('GET', `/v1/ext/contacts/can-send?id=${kim.id}&channel=email`);
    expect(state.json().state).toBe('stopped');
  });
});

describe('what arrives with no contacts installed (C-074)', () => {
  let s: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    s = await start(productOf('channels', 'conversations'), [channels, conversations]);
  }, 60_000);
  afterAll(async () => s?.t.close());

  it('is a conversation on the address alone, and a stop is one too: nothing could honour it', async () => {
    await s.arrive('cy@example.com', 'stop');
    const [thread] = await s.threads();
    expect(thread).toMatchObject({ peer: 'cy@example.com', personId: null });
    expect(await s.timeline(thread?.id as string)).toMatchObject([{ body: 'stop' }]);
    expect(await s.sent('cy@example.com')).toEqual([]);
  });
});

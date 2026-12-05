// @vitest-environment node
// A reply knows what it answered (C-023): mail that comes in is matched to the email Reach sent, by the reply headers or
// else by the thread, and told to `conversations` with what it was taken as, a stop or an unsubscribe included. The
// update an email was a copy of is `flows`' to say (a stand-in here); without an email of ours to answer, nothing is kept.
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import contacts from '../../contacts/src/server.ts';
import { ReplyLinkEntity } from '../../conversations/src/entity.ts';
import conversations from '../../conversations/src/server.ts';
import { MessageEntity } from './entity.ts';
import channels from './server.ts';
import { simulateInbound } from './simulate-inbound.ts';

const UPDATE = '01928c6e-0000-7000-8000-0000000000c1';
const SUBJECT = 'The CSV export is live';
/** The emails the stand-in `flows` says were copies of the update. */
const copies = new Set<string>();
const flows = defineExtension({
  key: 'flows',
  description: 'A stand-in for the updates: it says which emails were copies of one.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['flows.find_update'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/flows/update-of-message',
        query: z.object({ messageId: zId }),
        response: z.unknown(),
        name: 'find_update',
        description: 'A test stand-in that knows the emails it was told of.',
        closedBecause: 'A test stand-in',
      }),
      async ({ query }) => ({
        update: copies.has(query.messageId) ? { id: UPDATE, subject: SUBJECT } : null,
      }),
    ),
  ],
});

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: Object.fromEntries(
    ['contacts', 'channels', 'conversations', 'flows'].map((name) => [
      name,
      {
        package: `${name}-extension`,
        reads: ['content', 'contact'],
        // A wider grant is fine: contacts calls Stripe (C-110), and none of these others call anyone.
        hosts: ['connect.stripe.com', 'api.stripe.com'],
        places: ['api.stripe.com'],
      },
    ]),
  ),
});

const ACCOUNT = member.accountIds?.[0] as string;

describe('a reply knows what it answered (C-023)', () => {
  let t: Awaited<ReturnType<typeof createProductTestApp>>;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, channels, conversations, flows] as never,
    });
    const domain = await call('POST', '/v1/ext/channels/domains', { name: 'maya.example' });
    const domainId = domain.json().domain.id as string;
    await call('POST', `/v1/ext/channels/domains/${domainId}/check`, {});
    const line = await call('POST', `/v1/ext/channels/domains/${domainId}/addresses`, {
      name: 'hello',
      purpose: 'support',
    });
    expect(line.statusCode, line.body).toBe(200);
    lineId = line.json().line.id as string;
  }, 60_000);
  afterAll(async () => t?.close());

  let lineId = '';
  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });

  /** An email Reach sent to `to`, as an update's copy or not: its ID and the provider's ID for it. */
  const sendTo = async (to: string, asCopy: boolean) => {
    const sent = await call('POST', '/v1/ext/channels/send', {
      lineId,
      to,
      subject: SUBJECT,
      body: 'It is.',
    });
    expect(sent.statusCode, sent.body).toBe(200);
    const { id, providerId } = sent.json().message as { id: string; providerId: string };
    if (asCopy) copies.add(id);
    return { id, providerId };
  };
  const arrive = (from: string, body: string, headers: object = {}) =>
    simulateInbound(t.app, ACCOUNT, { to: 'hello@maya.example', from, body, ...headers });
  const replies = async () =>
    (await call('GET', `/v1/ext/conversations/replies?updateId=${UPDATE}`)).json().replies as {
      peer: string;
      name: string | null;
      kind: string;
      words: string;
      threadId: string | null;
    }[];
  const repliesOf = async (peer: string) => (await replies()).filter((one) => one.peer === peer);
  const links = (peer: string) =>
    t.app.orm.em.fork().find(ReplyLinkEntity, { accountId: ACCOUNT, peer });

  it('links a reply, by its reply header, to the update and the conversation it opened', async () => {
    const copy = await sendTo('priya@example.com', true);
    await arrive('Priya@Example.com', 'Does the export keep my tags?', {
      inReplyTo: `<${copy.providerId}>`,
    });
    const [reply] = await repliesOf('priya@example.com');
    expect(reply).toMatchObject({
      kind: 'conversation',
      words: 'Does the export keep my tags?',
      name: null,
    });
    expect(reply?.threadId).toBeTruthy();
    const thread = await call('GET', `/v1/ext/conversations/threads/${reply?.threadId}`);
    expect(thread.json().answers).toEqual({ updateId: UPDATE, subject: SUBJECT });
  });

  it('follows the references when In-Reply-To names nothing of ours, newest first', async () => {
    const copy = await sendTo('dana@example.com', true);
    await arrive('dana@example.com', 'Can it run every week by itself?', {
      inReplyTo: '<someone-elses@mail.example>',
      references: [`<${copy.providerId}>`, '<someone-elses@mail.example>'],
    });
    expect(await repliesOf('dana@example.com')).toHaveLength(1);
  });

  it('prefers what the headers say to the newest email sent to them', async () => {
    const copy = await sendTo('eli@example.com', true);
    await sendTo('eli@example.com', false);
    await arrive('eli@example.com', 'Thanks!', { inReplyTo: copy.providerId });
    expect(await repliesOf('eli@example.com')).toHaveLength(1);
  });

  it('answers the newest email sent to them when a mail program drops the headers', async () => {
    await sendTo('bo@example.com', false);
    await sendTo('bo@example.com', true);
    await arrive('bo@example.com', 'Where is my order?');
    expect(await repliesOf('bo@example.com')).toHaveLength(1);
    // The newest email was not an update's: the reply is linked to that email alone, so no update lists it.
    await sendTo('cy@example.com', true);
    await sendTo('cy@example.com', false);
    await arrive('cy@example.com', 'Hello?');
    expect(await repliesOf('cy@example.com')).toEqual([]);
    expect(await links('cy@example.com')).toMatchObject([{ kind: 'conversation', updateId: null }]);
  });

  it('remembers a stop or an unsubscribe by what it was, and opens no conversation', async () => {
    const stop = await sendTo('theo@example.com', true);
    await arrive('theo@example.com', 'STOP', { inReplyTo: stop.providerId });
    const unsubscribe = await sendTo('jon@example.com', true);
    await arrive('jon@example.com', 'Please unsubscribe me.', {
      inReplyTo: unsubscribe.providerId,
    });
    expect(await repliesOf('theo@example.com')).toMatchObject([
      { kind: 'stop', words: 'STOP', threadId: null },
    ]);
    expect(await repliesOf('jon@example.com')).toMatchObject([
      { kind: 'unsubscribe', words: 'Please unsubscribe me.', threadId: null },
    ]);
    // Saying it again is honoured and remembered too, once for each message.
    await arrive('jon@example.com', 'baja', { inReplyTo: unsubscribe.providerId });
    expect(await repliesOf('jon@example.com')).toHaveLength(2);
    const threads = (await call('GET', '/v1/ext/conversations/threads?view=all&limit=100')).json();
    expect(threads.items.map((one: { peer: string }) => one.peer)).not.toContain('jon@example.com');
  });

  it('takes an unsubscribe by its subject when there are no words, and shows the subject as theirs', async () => {
    const copy = await sendTo('sub@example.com', true);
    await arrive('sub@example.com', '', { subject: 'Re: Unsubscribe', inReplyTo: copy.providerId });
    expect(await repliesOf('sub@example.com')).toMatchObject([
      { kind: 'unsubscribe', words: 'Re: Unsubscribe', threadId: null },
    ]);
    // "Stop" by its subject is a stop.
    const other = await sendTo('halt@example.com', true);
    await arrive('halt@example.com', '', { subject: 'STOP', inReplyTo: other.providerId });
    expect(await repliesOf('halt@example.com')).toMatchObject([{ kind: 'stop' }]);
  });

  it('says a message is the workspace’s own and which way it went, and 404s for any other', async () => {
    const copy = await sendTo('own@example.com', false);
    const own = await call('GET', `/v1/ext/channels/messages/${copy.id}`);
    expect(own.statusCode, own.body).toBe(200);
    // With its subject, which a reply answers (C-139).
    expect(own.json()).toEqual({
      message: { id: copy.id, lineId, direction: 'out', subject: SUBJECT },
    });
    // A message of another workspace is 404, whatever its ID.
    const em = t.app.orm.em.fork();
    const theirs = em.create(MessageEntity, {
      accountId: '01928c6e-0000-7000-8000-00000000ffff',
      lineId,
      channel: 'email',
      direction: 'in',
      personId: null,
      peer: 'x@example.com',
      subject: '',
      body: 'Not yours',
      status: 'received',
      providerId: null,
      costCents: 0,
      sentBy: null,
      createdAt: new Date(),
    });
    await em.flush();
    for (const id of [theirs.id, '01928c6e-0000-7000-8000-0000000000ee']) {
      expect((await call('GET', `/v1/ext/channels/messages/${id}`)).statusCode).toBe(404);
    }
  });

  it('keeps nothing for a message that answers none of our emails', async () => {
    await arrive('stranger@example.com', 'Hi, a question for you');
    expect(await links('stranger@example.com')).toEqual([]);
    // Nor for headers naming an email nobody sent, to someone we never wrote to.
    await arrive('lost@example.com', 'Hello', { inReplyTo: '<nobody-sent-this@mail.example>' });
    expect(await links('lost@example.com')).toEqual([]);
  });
});

describe('a reply with no flows and no contacts to say what it answered (C-023)', () => {
  let t: Awaited<ReturnType<typeof createProductTestApp>>;
  const alone = defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions: Object.fromEntries(
      ['channels', 'conversations'].map((name) => [
        name,
        { package: `${name}-extension`, reads: ['content', 'contact'], hosts: [] },
      ]),
    ),
  });
  beforeAll(async () => {
    t = await createProductTestApp({
      product: alone,
      modules: [...buffcoreModules(alone), channels, conversations] as never,
    });
  }, 60_000);
  afterAll(async () => t?.close());

  it('links to the message alone', async () => {
    const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
      t.server.inject({ method, url, headers: actAs(member), ...(payload ? { payload } : {}) });
    const domain = await call('POST', '/v1/ext/channels/domains', { name: 'maya.example' });
    const domainId = domain.json().domain.id as string;
    await call('POST', `/v1/ext/channels/domains/${domainId}/check`, {});
    const line = await call('POST', `/v1/ext/channels/domains/${domainId}/addresses`, {
      name: 'hello',
      purpose: 'support',
    });
    const sent = await call('POST', '/v1/ext/channels/send', {
      lineId: line.json().line.id,
      to: 'kim@example.com',
      subject: SUBJECT,
      body: 'It is.',
    });
    await simulateInbound(t.app, ACCOUNT, {
      to: 'hello@maya.example',
      from: 'kim@example.com',
      body: 'Thanks',
    });
    const [link] = await t.app.orm.em.fork().find(ReplyLinkEntity, { peer: 'kim@example.com' });
    expect(link).toMatchObject({
      answeredId: sent.json().message.id,
      kind: 'conversation',
      updateId: null,
    });
    expect(link?.threadId).toBeTruthy();
  });
});

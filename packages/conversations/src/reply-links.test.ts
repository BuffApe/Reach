// @vitest-environment node
// What a reply answered (C-023): `conversations.link_reply` keeps the email it answered, the update that email was a
// copy of (asked of `flows` by key; a stand-in here) and what it was taken as. `list_replies` lists an update's replies
// and a conversation says which update it answers. Without `flows` a reply links to the message alone.
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { notify } from '@buffcore/modules/notifications';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle, notFound } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ReplyLinkEntity } from './entity.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

vi.mock('@buffcore/modules/notifications', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/notifications')>()),
  notify: vi.fn(),
}));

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
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const WATCHER = '01928c6e-0000-7000-8000-0000000000a9';
const UPDATE = uuidv7();
const LINE = uuidv7();
const SUBJECT = 'The CSV export is live';
/** The emails the stand-in `flows` says were copies of the update. */
const copies = new Set<string>();
const betaFeedback = new Set<string>();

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
        ...(betaFeedback.has(query.messageId) ? { betaFeedback: true } : {}),
      }),
    ),
  ],
});

/** The emails Reach sent, and the messages another workspace holds, as the stand-in `channels` knows them. */
const emails = new Set<string>();
const foreign = new Set<string>();

const channels = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the messages: it says which are this workspace’s own, and which way.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.get_message'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/messages/:id',
        params: z.object({ id: zId }),
        response: z.unknown(),
        name: 'get_message',
        description: 'A test stand-in: another workspace’s messages are 404.',
        closedBecause: 'A test stand-in',
      }),
      async ({ params }) => {
        if (foreign.has(params.id)) throw notFound();
        const direction = emails.has(params.id) || copies.has(params.id) ? 'out' : 'in';
        return { message: { id: params.id, lineId: LINE, direction } };
      },
    ),
  ],
});

describe('what a reply answered', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), channels, flows, extension],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: WATCHER, role: 'watcher' },
    ]);
  }, 60_000);
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST', url: string, payload?: object, who: object = member) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const base = '/v1/ext/conversations';
  /** A message that came in, as `channels` hands it over: its own ID is the item's reference. */
  const arrive = async (peer: string, messageId = uuidv7()) => {
    const opened = await call('POST', `${base}/open`, {
      lineId: LINE,
      peer,
      body: 'Does the export keep my tags?',
      reference: messageId,
    });
    expect(opened.statusCode, opened.body).toBe(200);
    return { messageId, threadId: opened.json().thread.id as string };
  };
  const link = (over: { answers?: string; [field: string]: unknown }) => {
    const answers = over.answers ?? uuidv7();
    emails.add(answers);
    return call('POST', `${base}/link_reply`, {
      messageId: uuidv7(),
      peer: 'Priya@Example.com',
      kind: 'conversation',
      words: 'Does the export keep my tags?',
      ...over,
      answers,
    });
  };
  const replies = async () =>
    (await call('GET', `${base}/replies?updateId=${UPDATE}`)).json().replies as {
      id: string;
      peer: string;
      kind: string;
      words: string;
      threadId: string | null;
    }[];

  it('links a reply that became a conversation to the update its email was a copy of', async () => {
    const answered = uuidv7();
    copies.add(answered);
    const { messageId, threadId } = await arrive('priya@example.com');
    const made = await link({ messageId, answers: answered, at: '2026-11-19T15:40:00.000Z' });
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json()).toMatchObject({
      added: true,
      reply: {
        peer: 'priya@example.com',
        kind: 'conversation',
        words: 'Does the export keep my tags?',
        threadId,
        at: '2026-11-19T15:40:00.000Z',
        name: null,
      },
    });
    const listed = await replies();
    expect(listed.map((one) => one.id)).toEqual([made.json().reply.id]);

    // The conversation says what it answers, by name.
    const thread = await call('GET', `${base}/threads/${threadId}`);
    expect(thread.json().answers).toEqual({ updateId: UPDATE, subject: SUBJECT });
    const seriesReplies = await call('GET', `${base}/playbook-replies?ids=${answered},${uuidv7()}`);
    expect(seriesReplies.json()).toEqual({
      replies: [{ answeredId: answered, threadId, at: '2026-11-19T15:40:00.000Z' }],
    });
  });

  it('remembers an unsubscribe or a stop with no conversation, and the same message twice adds nothing', async () => {
    const answered = uuidv7();
    copies.add(answered);
    const messageId = uuidv7();
    const first = await link({
      messageId,
      answers: answered,
      peer: 'jon@example.com',
      kind: 'unsubscribe',
      words: 'Please unsubscribe me.',
      at: '2026-11-19T16:05:00.000Z',
    });
    expect(first.json()).toMatchObject({
      added: true,
      reply: { kind: 'unsubscribe', threadId: null, words: 'Please unsubscribe me.' },
    });
    const again = await link({ messageId, answers: answered, kind: 'stop' });
    expect(again.json()).toMatchObject({ added: false, reply: { id: first.json().reply.id } });
    expect(again.json().reply.kind).toBe('unsubscribe');
    // Oldest first.
    expect((await replies()).map((one) => one.kind)).toEqual(['conversation', 'unsubscribe']);
  });

  it('links to the message alone when the email was no update’s, so it is in no update’s list', async () => {
    const { messageId, threadId } = await arrive('lee@example.com');
    const made = await link({ messageId, answers: uuidv7(), peer: 'lee@example.com' });
    expect(made.json().added).toBe(true);
    const row = await t.app.orm.em.fork().findOneOrFail(ReplyLinkEntity, { messageId });
    expect(row.updateId).toBeNull();
    expect((await replies()).some((one) => one.peer === 'lee@example.com')).toBe(false);
    expect((await call('GET', `${base}/threads/${threadId}`)).json().answers).toBeNull();
  });

  it('says nothing of an update flows no longer knows, and keeps the person who wrote it', async () => {
    const answered = uuidv7();
    copies.add(answered);
    const { messageId, threadId } = await arrive('ana@example.com');
    const personId = uuidv7();
    const made = await link({ messageId, answers: answered, peer: 'ana@example.com', personId });
    // No `contacts` here to name them: the reply carries the person's ID and no name.
    expect(made.json().reply).toMatchObject({ personId, name: null });
    copies.delete(answered);
    expect((await call('GET', `${base}/threads/${threadId}`)).json().answers).toBeNull();
  });

  it('keeps nothing of another workspace’s: its message or its email answers 404 and no link is made', async () => {
    const mine = uuidv7();
    const theirs = uuidv7();
    foreign.add(theirs);
    const before = await t.app.orm.em.fork().count(ReplyLinkEntity, {});
    // Another workspace's message that came in, or another's email being answered.
    const message = await link({ messageId: theirs });
    expect(message.statusCode, message.body).toBe(404);
    const email = await link({ answers: theirs });
    expect(email.statusCode, email.body).toBe(404);
    // Ours, but not what is said: a message that came in is not an email sent, and the other way round.
    const swapped = await call('POST', `${base}/link_reply`, {
      messageId: mine,
      answers: mine,
      peer: 'a@example.com',
      kind: 'stop',
    });
    expect(swapped.statusCode, swapped.body).toBe(404);
    emails.add(mine);
    const back = await call('POST', `${base}/link_reply`, {
      messageId: mine,
      answers: uuidv7(),
      peer: 'a@example.com',
      kind: 'stop',
    });
    expect(back.statusCode, back.body).toBe(404);
    expect(await t.app.orm.em.fork().count(ReplyLinkEntity, {})).toBe(before);
  });

  it('tells the Owner once when a beta feedback email gets a conversation reply', async () => {
    const answers = uuidv7();
    emails.add(answers);
    betaFeedback.add(answers);
    const peer = 'beta-feedback@example.com';
    const { messageId, threadId } = await arrive(peer);
    vi.mocked(notify).mockClear();
    const body = { messageId, answers, peer, kind: 'conversation', words: 'My feedback.' };
    const first = await call('POST', `${base}/link_reply`, body);
    expect(first.statusCode, first.body).toBe(200);
    expect(first.json().added).toBe(true);
    const repeat = await call('POST', `${base}/link_reply`, body);
    expect(repeat.json().added).toBe(false);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(
      expect.anything(),
      'conversations.alert.milestone',
      [{ kind: 'member', id: member.id }],
      { link: `/inbox/${threadId}` },
    );
  });

  it('lets a Watcher list an update’s replies, and refuses them the link', async () => {
    const watcher = await call(
      'POST',
      `${base}/link_reply`,
      { messageId: uuidv7(), answers: uuidv7(), peer: 'a@example.com', kind: 'stop' },
      { ...member, id: WATCHER },
    );
    expect(watcher.statusCode).toBe(403);
    const read = await call('GET', `${base}/replies?updateId=${UPDATE}`, undefined, {
      ...member,
      id: WATCHER,
    });
    expect(read.statusCode).toBe(200);
  });

  it('refuses a kind it does not know', async () => {
    const res = await link({ kind: 'maybe-unsubscribe' });
    expect(res.statusCode).toBe(400);
  });
});

describe('what a reply answered, with no flows', () => {
  const alone = defineProduct({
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
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product: alone,
      modules: [...buffcoreModules(alone), channels, extension],
    });
  }, 60_000);
  afterAll(async () => t?.close());

  it('links to the message alone: no update to name, and the thread answers none', async () => {
    const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
      t.server.inject({ method, url, headers: actAs(member), ...(payload ? { payload } : {}) });
    const messageId = uuidv7();
    const answers = uuidv7();
    emails.add(answers);
    const opened = await call('POST', '/v1/ext/conversations/open', {
      lineId: LINE,
      peer: 'kim@example.com',
      body: 'Thanks',
      reference: messageId,
    });
    const linked = await call('POST', '/v1/ext/conversations/link_reply', {
      messageId,
      answers,
      peer: 'kim@example.com',
      kind: 'conversation',
      words: 'Thanks',
    });
    expect(linked.json()).toMatchObject({
      added: true,
      reply: { threadId: opened.json().thread.id },
    });
    const row = await t.app.orm.em.fork().findOneOrFail(ReplyLinkEntity, { messageId });
    expect(row.updateId).toBeNull();
    const thread = await call('GET', `/v1/ext/conversations/threads/${opened.json().thread.id}`);
    expect(thread.json().answers).toBeNull();
  });
});

describe('what a reply answered, with no channels to say whose it is', () => {
  const alone = defineProduct({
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
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product: alone,
      modules: [...buffcoreModules(alone), extension],
    });
  }, 60_000);
  afterAll(async () => t?.close());

  it('refuses with 404: nothing is known to be the workspace’s own, so nothing is kept', async () => {
    const res = await t.server.inject({
      method: 'POST',
      url: '/v1/ext/conversations/link_reply',
      headers: actAs(member),
      payload: { messageId: uuidv7(), answers: uuidv7(), peer: 'kim@example.com', kind: 'stop' },
    });
    expect(res.statusCode, res.body).toBe(404);
    expect(await t.app.orm.em.fork().count(ReplyLinkEntity, {})).toBe(0);
  });
});

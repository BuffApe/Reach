// @vitest-environment node
// Notes, mentions and who's replying (C-114), against a real `channels` and BuffCore's push: a note
// that names a teammate puts the conversation in their For me and buzzes their phone without a word
// of it, a note never goes to the other party, and a teammate's reply a moment ago is said when the
// conversation is read. Made-up people and a fake push service.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { fakePushes } from '@buffcore/modules/push';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import channels from '../../channels/src/server.ts';
import { ItemEntity, NoteEntity } from './entity.ts';
import { exportConversations } from './privacy.ts';
import { repliedLately } from './replied.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'push'],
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
const SAM = '01928c6e-0000-7000-8000-0000000000c1';
const ANA = '01928c6e-0000-7000-8000-0000000000c2';
const WES = '01928c6e-0000-7000-8000-0000000000c3';
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';
const SECRET = 'Dana wants the refund, call her before Friday';

describe('notes, mentions and who is replying', () => {
  let t: TestApp;
  let line: string;
  let arrivals = 0;

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), channels, extension],
      settings: { channels: { footer: null } },
    });
    await seedMembers(t, [
      { userId: OWNER, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: ANA, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
    const domain = (
      await call('POST', '/v1/ext/channels/domains', member, { name: 'shop.example' })
    ).json().domain.id as string;
    await call('POST', `/v1/ext/channels/domains/${domain}/check`, member, {});
    const made = await call('POST', `/v1/ext/channels/domains/${domain}/addresses`, member, {
      name: 'hello',
      purpose: 'founder',
      own: false,
    });
    line = made.json().line.id;
    for (const [who, token] of [
      [member, 'token-owner-0002'],
      [as(SAM), 'token-sam-0002'],
      [as(ANA), 'token-ana-0002'],
    ] as const) {
      await call('POST', '/v1/push/tokens', who, { kind: 'fcm', token });
    }
  });
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST' | 'PUT', url: string, who: object, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  /** A conversation with someone new, nobody holding it; their mail came in an hour ago. */
  const arrive = async () =>
    (
      await call('POST', `${base}/open`, member, {
        lineId: line,
        peer: `dana${++arrivals}@example.com`,
        body: 'Where is my refund?',
        reference: `note-ref-${arrivals}`,
        at: new Date(Date.now() - 60 * 60_000).toISOString(),
      })
    ).json().thread.id as string;
  const note = (id: string, text: string, mentions: string[] = [], who: object = member) =>
    call('POST', `${base}/threads/${id}/notes`, who, { text, mentions });
  const mine = async (who: object) =>
    (await call('GET', `${base}/threads?view=mine&limit=100`, who)).json().items as {
      id: string;
      mention: { by: string; words: string } | null;
    }[];
  const read = async (id: string, who: object = member) =>
    (await call('GET', `${base}/threads/${id}`, who)).json();
  /** The pushes sent since last asked, after the worker has run. */
  const pushes = async () => {
    await drainJobs(t.app);
    const sent = fakePushes(t.app).map((push) => push);
    fakePushes(t.app).length = 0;
    return sent;
  };
  /** The team's email on a conversation, written `agoMs` ago. */
  const wrote = async (threadId: string, by: string | null, agoMs: number, direction = 'out') => {
    const em = t.app.orm.em.fork();
    em.create(ItemEntity, {
      accountId: MINIMAL.account.id,
      threadId,
      kind: 'message',
      direction: direction as 'in' | 'out',
      body: 'Sorted: your refund is on its way.',
      reference: null,
      authorId: by,
      at: new Date(Date.now() - agoMs),
    });
    await em.flush();
  };

  it('puts the conversation in the teammate’s For me, with the note’s first line and who wrote it', async () => {
    const id = await arrive();
    expect((await mine(as(SAM))).map((x) => x.id)).not.toContain(id);
    await pushes();
    const made = await note(id, `@Sam ${SECRET}\nHer card was charged twice.`, [SAM]);
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json().note).toMatchObject({ authorId: OWNER, mentions: [SAM] });

    const row = (await mine(as(SAM))).find((x) => x.id === id);
    expect(row?.mention).toMatchObject({ by: OWNER, words: `@Sam ${SECRET}` });
    // The author, who wrote it, is not told it is theirs to see; Ana was not named.
    expect((await mine(member)).map((x) => x.id)).not.toContain(id);
    expect((await mine(as(ANA))).map((x) => x.id)).not.toContain(id);
    // Beside the mail, everyone on the team reads it in the thread, as a note.
    const items = (await read(id, as(ANA))).items.filter(
      (i: { kind: string }) => i.kind === 'note',
    );
    expect(items.map((i: { body: string }) => i.body)).toEqual([
      `@Sam ${SECRET}\nHer card was charged twice.`,
    ]);
  });

  it('buzzes only the teammate named, and the push never carries the note’s words', async () => {
    const id = await arrive();
    await pushes();
    await note(id, `@Sam ${SECRET}`, [SAM]);
    const sent = await pushes();
    expect(sent).toHaveLength(1);
    const [push] = sent;
    expect(push?.to).toEqual({ kind: 'member', id: SAM });
    expect(push?.title).toBe('You were mentioned');
    expect(push?.link).toBe(`/inbox/${id}`);
    const everything = JSON.stringify(push);
    for (const word of ['refund', 'Dana', 'Friday', 'dana']) expect(everything).not.toContain(word);
    // A note that names nobody buzzes nobody.
    await note(id, 'Nothing for anyone');
    expect(await pushes()).toEqual([]);
  });

  it('names a teammate once, never the author, and honors the kind they turned off', async () => {
    const id = await arrive();
    await pushes();
    const made = await note(id, '@Sam @Sam and me', [SAM, SAM, OWNER]);
    expect(made.json().note.mentions).toEqual([SAM]);
    expect(await pushes()).toHaveLength(1);

    await call('PUT', `${base}/alert-settings`, as(SAM), { kinds: [{ id: 'mention', on: false }] });
    await note(id, '@Sam again', [SAM]);
    expect(await pushes()).toEqual([]);
    // Turned off, it is still in his For me: only the buzz is his to choose.
    expect((await mine(as(SAM))).map((x) => x.id)).toContain(id);
    await call('PUT', `${base}/alert-settings`, as(SAM), { kinds: [{ id: 'mention', on: true }] });
  });

  it('reaches only the team: a watcher, a stranger or a made-up ID is refused and nothing is kept', async () => {
    const id = await arrive();
    const before = await t.app.orm.em.fork().count(NoteEntity, { threadId: id });
    for (const who of [WES, uuidv7()]) {
      const refused = await note(id, '@someone', [SAM, who]);
      expect(refused.statusCode).toBe(400);
      expect(refused.json().messageKey).toBe('conversations.errors.mention');
    }
    expect(await t.app.orm.em.fork().count(NoteEntity, { threadId: id })).toBe(before);
    expect(await pushes()).toEqual([]);
  });

  it('lets a watcher add a note that names a teammate, which is theirs to see', async () => {
    const id = await arrive();
    const made = await note(id, `@Sam ${SECRET}`, [SAM], as(WES));
    expect(made.statusCode, made.body).toBe(200);
    expect((await mine(as(SAM))).find((x) => x.id === id)?.mention?.by).toBe(WES);
  });

  it('says nothing more of a mention when they hold the conversation, and holds it in For me', async () => {
    const id = await arrive();
    await call('POST', `${base}/threads/${id}/take`, as(SAM), {});
    await note(id, '@Sam this one is yours', [SAM]);
    const row = (await mine(as(SAM))).find((x) => x.id === id);
    expect(row).toBeDefined();
    expect(row?.mention).toBeNull();
  });

  it('keeps a snoozed or finished conversation out of For me until it wakes', async () => {
    const id = await arrive();
    await note(id, '@Sam when you can', [SAM]);
    await call('POST', `${base}/threads/${id}/take`, member, {});
    const done = await t.server.inject({
      method: 'PATCH',
      url: `${base}/threads/${id}`,
      headers: actAs(member as never),
      payload: { status: 'done' },
    });
    expect(done.statusCode, done.body).toBe(200);
    expect((await mine(as(SAM))).map((x) => x.id)).not.toContain(id);
  });

  it('shows the newest note that names them, from someone else', async () => {
    const id = await arrive();
    await note(id, 'First: @Sam', [SAM]);
    await note(id, 'Second: @Sam and the rest', [SAM], as(ANA));
    await note(id, 'His own note, naming nobody', [], as(SAM));
    const row = (await mine(as(SAM))).find((x) => x.id === id);
    expect(row?.mention).toMatchObject({ by: ANA, words: 'Second: @Sam and the rest' });
  });

  it('says a teammate replied a moment ago, to everyone else, until something follows it', async () => {
    const id = await arrive();
    expect((await read(id)).replied).toBeNull();
    await wrote(id, SAM, 60_000);
    const seen = (await read(id)).replied;
    expect(seen).toMatchObject({ memberId: SAM });
    expect(Number.isNaN(Date.parse(seen.at))).toBe(false);
    // Sam wrote it, so he is not asked about his own reply; a note after it changes nothing.
    expect((await read(id, as(SAM))).replied).toBeNull();
    await note(id, 'Thanks for that', [], as(ANA));
    expect((await read(id, as(ANA))).replied).toMatchObject({ memberId: SAM });
    // What the other party writes next is not answered yet: no one has replied to it.
    await wrote(id, null, 1_000, 'in');
    expect((await read(id)).replied).toBeNull();
  });

  it('asks nothing of a reply that is old, or one with no author', async () => {
    const old = await arrive();
    await wrote(old, SAM, 11 * 60_000);
    expect((await read(old)).replied).toBeNull();
    const nameless = await arrive();
    await wrote(nameless, null, 1_000);
    expect((await read(nameless)).replied).toBeNull();
  });

  it('says who is replying in the row too, not for the one writing, and not for a later send', async () => {
    const id = await arrive();
    const draft = uuidv7();
    const put = (body: object, who: object) =>
      t.server.inject({
        method: 'PUT',
        url: `${base}/drafts/${draft}`,
        headers: actAs(who as never),
        payload: { threadId: id, ...body },
      });
    const listed = async (who: object) =>
      (await call('GET', `${base}/threads?view=all&limit=100`, who))
        .json()
        .items.find((x: { id: string }) => x.id === id).replying;
    expect((await put({ body: 'Working on it' }, as(SAM))).statusCode).toBe(200);
    expect(await listed(member)).toEqual([SAM]);
    expect(await listed(as(SAM))).toEqual([]);
    expect((await read(id)).replying).toEqual([SAM]);
    await put({ body: 'Later', sendAt: '2030-01-01T09:00:00.000Z' }, as(SAM));
    expect(await listed(member)).toEqual([]);
  });

  it('works out who replied from the timeline alone', () => {
    const caller = { accountId: MINIMAL.account.id, userId: OWNER, role: 'owner' as const };
    const now = Date.parse('2026-11-21T10:00:00Z');
    const line = (at: string, extra: object = {}) => ({
      kind: 'message',
      direction: 'out',
      authorId: SAM,
      at,
      ...extra,
    });
    expect(repliedLately([line('2026-11-21T09:59:00Z')], caller, now)).toEqual({
      memberId: SAM,
      at: '2026-11-21T09:59:00Z',
    });
    expect(repliedLately([line('2026-11-21T09:50:00Z')], caller, now)).toEqual({
      memberId: SAM,
      at: '2026-11-21T09:50:00Z',
    });
    expect(repliedLately([line('2026-11-21T09:49:59Z')], caller, now)).toBeNull();
    expect(repliedLately([], caller, now)).toBeNull();
    expect(
      repliedLately([line('2026-11-21T09:59:00Z', { authorId: OWNER })], caller, now),
    ).toBeNull();
    expect(repliedLately([line('2026-11-21T09:59:00Z', { kind: 'note' })], caller, now)).toBeNull();
  });

  it('keeps who a note names in the account’s export', async () => {
    const id = await arrive();
    await note(id, '@Sam export me', [SAM]);
    const exported = await exportConversations(t.app.ctx(), {
      accountId: MINIMAL.account.id,
      userIds: [OWNER],
      subjects: {},
    });
    const notes = exported.json['conversations/notes.json'];
    expect(notes.find((n) => n.text === '@Sam export me')).toMatchObject({
      authorId: OWNER,
      mentions: [SAM],
    });
  });
});

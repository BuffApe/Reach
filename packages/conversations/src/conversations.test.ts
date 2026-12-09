// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { migrateUp, revertModule, uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, offered } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { LineEntity } from '../../channels/src/entity.ts';
import channels from '../../channels/src/server.ts';
import { HolderEntity, ItemEntity, NoteEntity, ReplyLinkEntity, ThreadEntity } from './entity.ts';
import { deleteConversations, exportConversations } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

// This package tests its own small product, independent of the sample product's settings.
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
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const PERSON = '01928c6e-0000-7000-8000-0000000000b1';
const OTHER_ACCOUNT = '01928c6e-0000-7000-8000-00000000ffff';

/** The workspace as BuffCore holds it: an owner, two teammates and a watcher. */
const people = [
  { userId: OWNER, role: 'owner' },
  { userId: SAM, role: 'teammate' },
  { userId: ANA, role: 'teammate' },
  { userId: WES, role: 'watcher' },
];

const as = (id: string) => ({ ...member, id });

/** A moment on a fixed day, so a timeline's order never depends on the clock. */
const at = (second: number) => new Date(Date.UTC(2026, 0, 1, 9, 0, second)).toISOString();

describe('conversations', () => {
  let t: TestApp;
  let lineId: string;

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), channels, extension],
    });
    await seedMembers(t, people);
  });
  afterAll(async () => t?.close());

  const call = (
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    who: object | null = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: who ? actAs(who as never) : {},
      ...(payload ? { payload } : {}),
    });
  const base = '/v1/ext/conversations';
  const open = (body: object = {}, who: object | null = member) =>
    call('POST', `${base}/open`, who, { lineId, peer: 'sam@example.com', body: 'Hello', ...body });
  const take = (id: string, who: object = member) =>
    call('POST', `${base}/threads/${id}/take`, who, {});
  const assign = (id: string, memberId: string | null, who: object = member) =>
    call('POST', `${base}/threads/${id}/assign`, who, { memberId });
  const patch = (id: string, body: object, who: object = member) =>
    call('PATCH', `${base}/threads/${id}`, who, body);
  const read = (id: string, who: object = member) => call('GET', `${base}/threads/${id}`, who);
  const views = async (view: string, who: object = member) =>
    (await call('GET', `${base}/threads?view=${view}&limit=100`, who))
      .json()
      .items.map((thread: { id: string }) => thread.id);

  it('round-trips its migrations: up, down, up', async () => {
    const set = t.app.migrationSets().find(({ module }) => module === 'conversations');
    expect(set).toBeDefined();
    if (!set) throw new Error('Missing extension migration');
    const em = t.app.orm.em.fork();
    const down = await revertModule(em, set);
    expect(down.length).toBeGreaterThan(0);
    for (const table of [
      'conversations_thread',
      'conversations_item',
      'conversations_holder',
      'conversations_note',
      'conversations_alert_preference',
      'conversations_reply_link',
      'conversations_ai_decision',
      'conversations_ai_draft',
      'conversations_ai_suggestion',
      'conversations_sent_view',
    ]) {
      expect(await em.execute('select to_regclass(?) as name', [table])).toEqual([{ name: null }]);
    }
    expect(await migrateUp(em, [set])).toEqual(down.reverse());
  });

  it('offers its actions by key, asks only for what a row and a reply need, and calls no host', () => {
    const keys = [
      'conversations.open',
      'conversations.assign',
      'conversations.take',
      'conversations.list',
      'conversations.note',
      'conversations.search',
      'conversations.alert',
      // Reach's team paused a workspace's sending (C-130): `flows` tells its owner by push.
      'conversations.alert_paused_by_reach',
      'conversations.link_reply',
      'conversations.list_replies',
      'conversations.playbook_replies',
    ];
    expect(extension.extension?.offers).toEqual(keys);
    for (const key of keys) expect(offered(t.app, key)).toBe(true);
    expect(extension.extension?.uses).toEqual([
      'channels.list_lines',
      'channels.send',
      'contacts.find',
      'contacts.upsert',
      'contacts.mark_not_spam',
      'flows.gate_check',
      'flows.gate_settle',
      'channels.get_message',
      'flows.find_update',
      // What the AI reads and does with it (C-022): the brain, a kept answer, a kind for a new person.
      'knowledge.list',
      'knowledge.recall',
      'knowledge.remember',
      'knowledge.ai_state',
      'knowledge.ai_dials',
      'contacts.suggest_kind',
      'reach.carry_ai_cost',
    ]);
    expect(extension.extension?.hosts).toEqual([]);
  });

  it('starts a conversation from a message, unheld, on the line the channel names', async () => {
    const added = await call('POST', '/v1/ext/channels/lines', member, {
      kind: 'email',
      address: 'hello@shop.example',
      purpose: 'support',
    });
    lineId = added.json().line.id;
    const opened = await open({
      peer: ' Sam@Example.com ',
      reference: 'm-1',
      personId: PERSON,
      at: at(1),
    });
    expect(opened.statusCode, opened.body).toBe(200);
    const { thread, item, added: isNew } = opened.json();
    expect(isNew).toBe(true);
    expect(thread).toMatchObject({
      lineId,
      lineAddress: 'hello@shop.example',
      peer: 'sam@example.com',
      personId: PERSON,
      status: 'open',
      snoozedUntil: null,
      holder: null,
    });
    expect(item).toMatchObject({
      kind: 'message',
      direction: 'in',
      body: 'Hello',
      reference: 'm-1',
      hidden: false,
      authorId: null,
    });
    expect(await views('unassigned')).toEqual([thread.id]);
    expect(await views('mine')).toEqual([]);
  });

  it('adds to the same conversation by line and address, and asking twice adds nothing', async () => {
    const [first] = await views('all');
    const again = await open({ reference: 'm-1', body: 'Changed' });
    expect(again.json()).toMatchObject({ added: false, item: { body: 'Hello' } });
    const more = await open({
      peer: 'SAM@example.com',
      reference: 'm-2',
      body: 'Still there?',
      at: at(2),
    });
    expect(more.json()).toMatchObject({ added: true, thread: { id: first } });
    expect((await views('all')).length).toBe(1);
    const timeline = (await read(first)).json().items;
    expect(timeline.map((i: { body: string }) => i.body)).toEqual(['Hello', 'Still there?']);
    // Another address on the same line is another conversation.
    const other = await open({ peer: 'ana@example.com', direction: 'out', body: 'Welcome' });
    expect(other.json().thread.id).not.toBe(first);
  });

  it('keeps one holder: the first to pick it up, a teammate cannot take it, the owner can', async () => {
    const [id] = await views('unassigned');
    const taken = await take(id, as(SAM));
    expect(taken.statusCode, taken.body).toBe(200);
    expect(taken.json().thread.holder).toMatchObject({ memberId: SAM });
    expect(await views('mine', as(SAM))).toEqual([id]);
    // The same person again changes nothing.
    expect((await take(id, as(SAM))).json().thread.holder.memberId).toBe(SAM);
    const refused = await take(id, as(ANA));
    expect(refused.statusCode).toBe(403);
    expect(refused.json().messageKey).toBe('conversations.errors.held');
    const back = await take(id, member);
    expect(back.json().thread.holder.memberId).toBe(OWNER);
    expect(await views('mine', as(SAM))).toEqual([]);
    expect(await views('unassigned')).not.toContain(id);
  });

  it('lets only one of two people who pick up the same conversation hold it', async () => {
    const fresh = (await open({ peer: 'race@example.com' })).json().thread.id;
    const answers = await Promise.all([take(fresh, as(SAM)), take(fresh, as(ANA))]);
    const codes = answers.map((a) => a.statusCode).sort();
    expect(codes[0]).toBe(200);
    expect([403, 409]).toContain(codes[1]);
    expect(await t.app.orm.em.fork().count(HolderEntity, { threadId: fresh })).toBe(1);
  });

  it('refuses a pick-up when someone else picked it up between its look and its claim', async () => {
    const fresh = (await open({ peer: 'between@example.com' })).json().thread.id;
    // Ana looks and sees nobody; Sam picks it up before Ana claims it.
    const proto = Object.getPrototypeOf(t.app.orm.em);
    const real = proto.findOne;
    let once = true;
    const spy = vi.spyOn(proto, 'findOne').mockImplementation(async function (
      this: unknown,
      ...args: unknown[]
    ) {
      const [entity, where] = args as [unknown, { threadId?: string }];
      if (once && entity === HolderEntity && where?.threadId === fresh) {
        once = false;
        expect((await take(fresh, as(SAM))).statusCode).toBe(200);
        return null;
      }
      return real.apply(this, args);
    });
    try {
      const late = await take(fresh, as(ANA));
      expect(late.statusCode).toBe(409);
      expect(late.json().messageKey).toBe('conversations.errors.held');
    } finally {
      spy.mockRestore();
    }
    const holders = await t.app.orm.em.fork().find(HolderEntity, { threadId: fresh });
    expect(holders.map((row) => row.memberId)).toEqual([SAM]);
  });

  it('hands over only from its holder or by the owner, and only to someone who answers', async () => {
    const id = (await open({ peer: 'hand@example.com' })).json().thread.id;
    // Nobody holds it: a teammate takes it, they do not hand it over.
    const notYet = await assign(id, ANA, as(SAM));
    expect(notYet.statusCode).toBe(403);
    expect(notYet.json().messageKey).toBe('conversations.errors.notYours');
    expect((await assign(id, SAM)).json().thread.holder.memberId).toBe(SAM);
    expect((await assign(id, ANA, as(SAM))).json().thread.holder.memberId).toBe(ANA);
    expect((await assign(id, SAM, as(SAM))).statusCode).toBe(403);
    expect((await assign(id, ANA, as(ANA))).json().thread.holder.memberId).toBe(ANA);
    const watcher = await assign(id, WES);
    expect(watcher.statusCode).toBe(400);
    expect(watcher.json().messageKey).toBe('conversations.errors.cannotHold');
    expect((await assign(id, uuidv7())).statusCode).toBe(400);
    expect((await assign(uuidv7(), SAM)).statusCode).toBe(404);
  });

  it('lets its holder or the owner let go of it, so nobody holds it and the next to pick it up does (Undo)', async () => {
    const id = (await open({ peer: 'letgo@example.com' })).json().thread.id;
    expect((await take(id, as(SAM))).statusCode).toBe(200);
    // Not its holder, not the owner: refused, and it stays Sam's.
    const refused = await assign(id, null, as(ANA));
    expect(refused.statusCode).toBe(403);
    expect(refused.json().messageKey).toBe('conversations.errors.notYours');
    const freed = await assign(id, null, as(SAM));
    expect(freed.statusCode, freed.body).toBe(200);
    expect(freed.json().thread.holder).toBeNull();
    expect(await views('unassigned')).toContain(id);
    // Letting go of what nobody holds changes nothing; the owner may too, and a watcher never.
    expect((await assign(id, null)).json().thread.holder).toBeNull();
    expect((await assign(id, null, as(WES))).statusCode).toBe(403);
    expect((await take(id, as(ANA))).json().thread.holder.memberId).toBe(ANA);
    expect((await assign(id, null)).json().thread.holder).toBeNull();
  });

  it('keeps a watcher to reading and private notes (Q9)', async () => {
    const id = (await views('all'))[0];
    const watcher = as(WES);
    for (const denied of [
      await open({}, watcher),
      await take(id, watcher),
      await assign(id, WES, watcher),
      await patch(id, { status: 'done' }, watcher),
    ]) {
      expect(denied.statusCode).toBe(403);
      expect(denied.json().messageKey).toBe('conversations.errors.watcher');
    }
    expect((await read(id, watcher)).statusCode).toBe(200);
    expect((await call('GET', `${base}/threads`, watcher)).statusCode).toBe(200);
    expect((await call('GET', `${base}/search?q=hello`, watcher)).statusCode).toBe(200);
    const noted = await call('POST', `${base}/threads/${id}/notes`, watcher, {
      text: ' Call her ',
    });
    expect(noted.statusCode, noted.body).toBe(200);
    expect(noted.json().note).toMatchObject({ authorId: WES, text: 'Call her' });
  });

  it('shows private notes on the timeline with their author, to every member', async () => {
    const id = (await views('all'))[0];
    await call('POST', `${base}/threads/${id}/notes`, as(SAM), { text: 'Prefers email' });
    for (const who of [member, as(SAM), as(WES)]) {
      const notes = (await read(id, who))
        .json()
        .items.filter((i: { kind: string }) => i.kind === 'note');
      expect(notes.map((n: { body: string }) => n.body)).toEqual(['Call her', 'Prefers email']);
      expect(notes[1]).toMatchObject({ authorId: SAM, direction: 'out', hidden: false });
    }
    const missing = await call('POST', `${base}/threads/${uuidv7()}/notes`, member, { text: 'x' });
    expect(missing.statusCode).toBe(404);
    expect(
      (await call('POST', `${base}/threads/${id}/notes`, member, { text: '  ' })).statusCode,
    ).toBe(400);
  });

  it('snoozes, wakes and finishes a conversation, for its holder or the owner', async () => {
    const id = (await open({ peer: 'snooze@example.com' })).json().thread.id;
    await take(id, as(SAM));
    const later = new Date(Date.now() + 3_600_000).toISOString();
    const snoozed = await patch(id, { snoozedUntil: later }, as(SAM));
    expect(snoozed.statusCode, snoozed.body).toBe(200);
    expect(snoozed.json().thread.snoozedUntil).toBe(later);
    // Out of Mine while it sleeps, but still in All.
    expect(await views('mine', as(SAM))).not.toContain(id);
    expect(await views('all')).toContain(id);
    // A new message from them wakes it.
    await open({ peer: 'snooze@example.com', body: 'Hello?' });
    expect(await views('mine', as(SAM))).toContain(id);
    expect((await read(id)).json().thread.snoozedUntil).toBeNull();

    await patch(id, { snoozedUntil: later }, as(SAM));
    const woken = await patch(id, { snoozedUntil: null }, as(SAM));
    expect(woken.json().thread.snoozedUntil).toBeNull();
    const past = await patch(
      id,
      { snoozedUntil: new Date(Date.now() - 1000).toISOString() },
      as(SAM),
    );
    expect(past.json().messageKey).toBe('conversations.errors.snoozePast');
    expect((await patch(id, {}, as(SAM))).json().messageKey).toBe(
      'conversations.errors.nothingToChange',
    );
    const notYours = await patch(id, { status: 'done' }, as(ANA));
    expect(notYours.json().messageKey).toBe('conversations.errors.notYours');

    // Done leaves Mine, stays in All, and a message from them reopens it; what we send does not.
    expect((await patch(id, { status: 'done' }, as(SAM))).json().thread.status).toBe('done');
    expect(await views('mine', as(SAM))).not.toContain(id);
    expect(await views('all')).toContain(id);
    await open({ peer: 'snooze@example.com', direction: 'out', body: 'Anything else?' });
    expect((await read(id)).json().thread.status).toBe('done');
    await open({ peer: 'snooze@example.com', body: 'Yes, one more thing' });
    expect((await read(id)).json().thread.status).toBe('open');
  });

  it("shows a call and a voicemail's words only to the owner and the holder (Q9)", async () => {
    const id = (
      await open({
        peer: 'calls@example.com',
        kind: 'call',
        reference: 'c-1',
        body: 'Ring ring',
        at: at(1),
      })
    ).json().thread.id;
    await open({
      peer: 'calls@example.com',
      kind: 'voicemail',
      reference: 'v-1',
      body: 'Please ring me back',
      at: at(2),
    });
    await open({ peer: 'calls@example.com', body: 'Or write to me', at: at(3) });
    await take(id, as(SAM));
    const wording = (who: object) =>
      read(id, who).then((r) =>
        r
          .json()
          .items.map((i: { hidden: boolean; body: string; reference: string | null }) => [
            i.hidden,
            i.body,
            i.reference,
          ]),
      );
    const all = [
      [false, 'Ring ring', 'c-1'],
      [false, 'Please ring me back', 'v-1'],
      [false, 'Or write to me', null],
    ];
    const hidden = [
      [true, '', null],
      [true, '', null],
      [false, 'Or write to me', null],
    ];
    expect(await wording(member)).toEqual(all);
    expect(await wording(as(SAM))).toEqual(all);
    expect(await wording(as(ANA))).toEqual(hidden);
    expect(await wording(as(WES))).toEqual(hidden);
    // What a person may not read is not found either.
    const found = async (who: object) =>
      (await call('GET', `${base}/search?q=ring`, who))
        .json()
        .items.map((i: { body: string }) => i.body);
    expect(await found(member)).toEqual(['Please ring me back', 'Ring ring']);
    expect(await found(as(SAM))).toEqual(['Please ring me back', 'Ring ring']);
    expect(await found(as(ANA))).toEqual([]);
  });

  it('searches the words of items a page at a time, matching them literally', async () => {
    await open({ peer: 'find@example.com', body: 'It costs 100% more', reference: 'f-1' });
    await open({ peer: 'find@example.com', body: 'It costs 1000 more', reference: 'f-2' });
    const found = await call('GET', `${base}/search?q=100%25`);
    expect(found.json().items.map((i: { body: string }) => i.body)).toEqual(['It costs 100% more']);
    const first = (await call('GET', `${base}/search?q=hello&limit=1`)).json();
    expect(first.items).toHaveLength(1);
    expect(first.nextCursor).not.toBeNull();
    const second = (
      await call('GET', `${base}/search?q=hello&limit=1&cursor=${first.nextCursor}`)
    ).json();
    expect(second.items[0].id).not.toBe(first.items[0].id);
    expect((await call('GET', `${base}/search?q=`)).statusCode).toBe(400);
  });

  it('lists a page at a time, and keeps each workspace to its own', async () => {
    const first = (await call('GET', `${base}/threads?view=all&limit=2`)).json();
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).not.toBeNull();
    const second = (
      await call('GET', `${base}/threads?view=all&limit=2&cursor=${first.nextCursor}`)
    ).json();
    expect(second.items[0].id).not.toBe(first.items[0].id);

    const em = t.app.orm.em.fork();
    const elsewhere = em.create(ThreadEntity, {
      accountId: OTHER_ACCOUNT,
      lineId: uuidv7(),
      peer: 'x@y.example',
      personId: null,
      status: 'open',
      snoozedUntil: null,
      createdAt: new Date(),
    });
    await em.flush();
    expect(await views('all')).not.toContain(elsewhere.id);
    expect((await read(elsewhere.id)).statusCode).toBe(404);
    expect((await take(elsewhere.id)).statusCode).toBe(404);
    expect((await patch(elsewhere.id, { status: 'done' })).statusCode).toBe(404);
  });

  it("opens a conversation only on one of the workspace's own lines (C-100)", async () => {
    // A line of another workspace, and one that is nobody's.
    const em = t.app.orm.em.fork();
    const theirs = em.create(LineEntity, {
      accountId: OTHER_ACCOUNT,
      kind: 'email',
      address: 'hello@elsewhere.example',
      capabilities: 'texts',
      purpose: 'support',
      ownerId: null,
      hours: null,
      privateCodes: false,
      status: 'active',
      createdAt: new Date(),
    });
    await em.flush();
    const before = await views('all');
    for (const other of [theirs.id, uuidv7()]) {
      const refused = await open({
        lineId: other,
        peer: 'sam@example.com',
        reference: `c100-${other}`,
      });
      expect(refused.statusCode, refused.body).toBe(404);
    }
    // Nothing was started, and nothing was added to a conversation already there.
    expect(await views('all')).toEqual(before);
    const left = t.app.orm.em.fork();
    expect(await left.count(ItemEntity, { reference: { $like: 'c100-%' } })).toBe(0);
    // The workspace's own line still opens one.
    expect((await open({ peer: 'sam@example.com', reference: 'c100-own' })).statusCode).toBe(200);
  });

  it('refuses a caller who is not signed in, an operator, a machine, and a member the host does not list', async () => {
    expect((await call('GET', `${base}/threads`, null)).statusCode).toBe(401);
    expect((await call('GET', `${base}/threads`, owner)).statusCode).toBe(403);
    const machine = {
      kind: 'client',
      via: 'api-key',
      id: member.id,
      accountIds: member.accountIds,
    };
    expect((await call('GET', `${base}/threads`, machine)).statusCode).toBe(403);
    expect((await call('GET', `${base}/threads`, as(uuidv7()))).statusCode).toBe(403);
  });

  it('exports and deletes only the requested account through its privacy handlers', async () => {
    const em = t.app.orm.em.fork();
    const thread = em.create(ThreadEntity, {
      accountId: OTHER_ACCOUNT,
      lineId: uuidv7(),
      peer: 'other@y.example',
      personId: null,
      status: 'open',
      snoozedUntil: null,
      createdAt: new Date(),
    });
    em.create(ItemEntity, {
      accountId: OTHER_ACCOUNT,
      threadId: thread.id,
      kind: 'message',
      direction: 'in',
      body: 'Not yours',
      reference: null,
      at: new Date(),
    });
    em.create(HolderEntity, {
      accountId: OTHER_ACCOUNT,
      threadId: thread.id,
      memberId: uuidv7(),
      since: new Date(),
    });
    em.create(NoteEntity, {
      accountId: OTHER_ACCOUNT,
      threadId: thread.id,
      authorId: uuidv7(),
      text: 'Not yours either',
      mentions: [],
      createdAt: new Date(),
    });
    em.create(ReplyLinkEntity, {
      accountId: OTHER_ACCOUNT,
      messageId: uuidv7(),
      answeredId: uuidv7(),
      peer: 'not-yours@example.com',
      updateId: null,
      threadId: thread.id,
      personId: null,
      kind: 'conversation',
      words: 'Not yours either',
      at: new Date(),
    });
    em.create(ReplyLinkEntity, {
      accountId: MINIMAL.account.id,
      messageId: uuidv7(),
      answeredId: uuidv7(),
      peer: 'jon@example.com',
      updateId: null,
      threadId: null,
      personId: null,
      kind: 'unsubscribe',
      words: 'Please unsubscribe me.',
      at: new Date(),
    });
    await em.flush();

    const people = { accountId: MINIMAL.account.id, userIds: [OWNER], subjects: {} };
    const exported = await exportConversations(t.app.ctx(), people);
    for (const file of ['threads', 'items', 'holders', 'notes', 'reply-links'] as const) {
      expect(exported.json[`conversations/${file}.json`].length).toBeGreaterThan(0);
    }
    expect(JSON.stringify(exported)).not.toContain('Not yours');

    await deleteConversations(t.app.ctx(), { ...people, anonymousId: 'anon' });
    const after = await exportConversations(t.app.ctx(), people);
    expect(Object.values(after.json).every((rows) => rows.length === 0)).toBe(true);
    const left = t.app.orm.em.fork();
    // The other workspace keeps everything: this test's rows, and the thread an earlier test made there.
    expect(await left.count(ThreadEntity, { id: thread.id })).toBe(1);
    expect(await left.count(ItemEntity, { threadId: thread.id })).toBe(1);
    expect(await left.count(HolderEntity, { threadId: thread.id })).toBe(1);
    expect(await left.count(NoteEntity, { threadId: thread.id })).toBe(1);
    expect(await left.count(ReplyLinkEntity, { accountId: OTHER_ACCOUNT })).toBe(1);
    expect(await left.count(ReplyLinkEntity, { accountId: MINIMAL.account.id })).toBe(0);
    expect(await left.count(ThreadEntity, { accountId: OTHER_ACCOUNT })).toBe(2);
    expect(await left.count(ThreadEntity, { accountId: MINIMAL.account.id })).toBe(0);
  });

  it('flags a conversation whose other party asked not to be contacted, until they say otherwise (C-074)', async () => {
    const flagged = async (peer: string) =>
      (await t.app.orm.em.fork().findOneOrFail(ThreadEntity, { peer })).noContact;
    const first = await open({ peer: 'asked@example.com', noContact: true, reference: 'nc-1' });
    expect(first.statusCode, first.body).toBe(200);
    expect(await flagged('asked@example.com')).toBe(true);
    // The read shape does not change: the flag is for the inbox to read later.
    expect(Object.keys(first.json().thread)).not.toContain('noContact');
    // What we send does not change it; their next message does.
    await open({ peer: 'asked@example.com', direction: 'out', reference: 'nc-2' });
    expect(await flagged('asked@example.com')).toBe(true);
    await open({ peer: 'asked@example.com', noContact: false, reference: 'nc-3' });
    expect(await flagged('asked@example.com')).toBe(false);
    // A message that says nothing about it leaves it as it was; what we start is never flagged.
    await open({ peer: 'asked@example.com', noContact: true, reference: 'nc-4' });
    await open({ peer: 'asked@example.com', reference: 'nc-5' });
    expect(await flagged('asked@example.com')).toBe(true);
    await open({ peer: 'plain@example.com', direction: 'out', noContact: true, reference: 'nc-6' });
    expect(await flagged('plain@example.com')).toBe(false);
  });
});

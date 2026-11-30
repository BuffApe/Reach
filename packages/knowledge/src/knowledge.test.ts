// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { route } from '@buffcore/contracts';
import { migrateUp, revertModule } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle, offered } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AnswerEntity, DocumentEntity, MemoryEntity } from './entity.ts';
import { deleteKnowledge, exportKnowledge } from './privacy.ts';
import extension from './server.ts';

const OTHER_ACCOUNT = '01928c6e-0000-7000-8000-00000000ffff';
const ANA = '01928c6e-0000-7000-8000-0000000000a1';
const LEO = '01928c6e-0000-7000-8000-0000000000a2';
const UNKNOWN = '01928c6e-0000-7000-8000-0000000000a3';

const grants = {
  knowledge: { package: 'knowledge-extension', reads: ['content', 'contact'], hosts: [] },
  contacts: { package: 'contacts-extension', reads: [], hosts: [] },
};
const productOf = (extensions: Record<string, (typeof grants)[keyof typeof grants]>) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions,
  });

/** What the stand-in `contacts` answers to `contacts.find`, by id; a test sets it. */
const known = new Map<string, unknown>([
  [ANA, { name: 'Ana Pérez' }],
  [LEO, { everyone: 'yes' }],
]);
const find = route({
  method: 'GET',
  path: '/v1/ext/contacts/find',
  query: z.object({ id: z.string() }),
  response: z.record(z.string(), z.unknown()),
  name: 'find',
  description:
    'Stand-in for the contacts package in this test: answers the name of a person by id, which the test sets.',
  closedBecause: 'A stand-in for a package this change does not build',
});
const contacts = defineExtension({
  key: 'contacts',
  description: 'A stand-in for the contacts package, which a later change builds.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['contacts.find'],
  routes: [
    handle(
      find,
      async ({ query }) =>
        (known.get(query.id) as Record<string, unknown> | undefined) ?? { name: null },
    ),
  ],
});

const caller =
  (t: TestApp) =>
  (method: 'GET' | 'POST' | 'PATCH', url: string, as: object | null = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: as ? actAs(as as never) : {},
      ...(payload ? { payload } : {}),
    });

const document = (extra: object = {}) => ({
  type: 'document',
  kind: 'policy',
  title: 'Refunds',
  text: 'Annual plans can be refunded within thirty days of the purchase.',
  source: 'https://lumen.example/refunds',
  ...extra,
});
const memory = (extra: object = {}) => ({
  type: 'memory',
  subjectId: ANA,
  text: 'Prefers short replies and writes in Spanish.',
  source: 'thread:t-1',
  ...extra,
});
const answer = (extra: object = {}) => ({
  type: 'answer',
  question: 'Do you ship to Canada?',
  reply: 'Yes, we ship to Canada in about a week.',
  sourceThread: 'thread:t-2',
  ...extra,
});

describe('knowledge, beside contacts', () => {
  let t: TestApp;
  let call: ReturnType<typeof caller>;
  const remember = (body: object, as: object | null = member) =>
    call('POST', '/v1/ext/knowledge/items', as, body);
  const recall = (question: string, extra = '') =>
    call('GET', `/v1/ext/knowledge/recall?question=${encodeURIComponent(question)}${extra}`);

  beforeAll(async () => {
    const product = productOf(grants);
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, extension],
    });
    call = caller(t);
  });
  afterAll(() => t?.close());

  it('round-trips its migrations: up, down, up', async () => {
    const set = t.app.migrationSets().find(({ module }) => module === 'knowledge');
    expect(set).toBeDefined();
    if (!set) throw new Error('Missing extension migration');
    const em = t.app.orm.em.fork();
    const down = await revertModule(em, set);
    expect(down.length).toBeGreaterThan(0);
    for (const table of [
      'knowledge_document',
      'knowledge_memory',
      'knowledge_answer',
      'knowledge_ai_action',
    ]) {
      expect(await em.execute('select to_regclass(?) as name', [table])).toEqual([{ name: null }]);
    }
    expect(await migrateUp(em, [set])).toEqual(down.reverse());
  });

  it('offers its five actions and the AI’s state by key, calls no host and asks contacts only for a name', () => {
    const keys = [
      'knowledge.remember',
      'knowledge.recall',
      'knowledge.list',
      'knowledge.update',
      'knowledge.forget',
      'knowledge.ai_state',
      'knowledge.ai_dials',
    ];
    expect(extension.extension?.offers).toEqual(keys);
    for (const key of keys) expect(offered(t.app, key)).toBe(true);
    expect(extension.extension?.hosts).toEqual([]);
    expect(extension.extension?.uses).toEqual(['contacts.find']);
  });

  it('remembers a document, a memory and an answer, each with where it came from', async () => {
    const doc = await remember(document());
    expect(doc.statusCode, doc.body).toBe(200);
    expect(doc.json()).toMatchObject({
      status: 'kept',
      reason: null,
      item: {
        type: 'document',
        kind: 'policy',
        title: 'Refunds',
        source: 'https://lumen.example/refunds',
      },
    });
    const mem = await remember(memory());
    expect(mem.json().item).toMatchObject({
      type: 'memory',
      subject: { id: ANA, name: null },
      source: 'thread:t-1',
      edited: false,
    });
    const reply = await remember(answer());
    expect(reply.json().item).toMatchObject({
      type: 'answer',
      title: 'Do you ship to Canada?',
      text: 'Yes, we ship to Canada in about a week.',
      source: 'thread:t-2',
    });
    expect(
      (await remember(memory({ text: 'Likes mornings.', edited: true }))).json().item.edited,
    ).toBe(true);
  });

  it('refuses a body that is not one of the three, or has nothing in it', async () => {
    expect((await remember({ type: 'note', text: 'x' })).statusCode).toBe(400);
    expect((await remember(document({ title: '  ' }))).statusCode).toBe(400);
    expect((await remember(memory({ subjectId: 'not-an-id' }))).statusCode).toBe(400);
  });

  it('recalls the best matches with their sources, and only a named person’s memories', async () => {
    await remember(
      document({
        kind: 'price',
        title: 'Pricing',
        text: 'The team plan is nineteen dollars a month.',
        source: 'https://lumen.example/pricing',
      }),
    );
    await remember(
      memory({ subjectId: LEO, text: 'Asked about the team plan twice.', source: 'thread:t-9' }),
    );

    const refunds = (await recall('Can I get a refund on my annual plan?')).json().items;
    expect(refunds[0]).toMatchObject({
      type: 'document',
      title: 'Refunds',
      source: 'https://lumen.example/refunds',
    });
    expect(refunds[0].score).toBeGreaterThan(0);

    // A question with no person gets no memories; with one, only that person's.
    const typesOf = (items: { type: string }[]) => items.map((i) => i.type);
    const team = (await recall('team plan')).json().items;
    expect(team[0]).toMatchObject({ type: 'document', title: 'Pricing' });
    expect(typesOf(team)).not.toContain('memory');
    const forLeo = (await recall('team plan', `&subjectId=${LEO}`)).json().items;
    expect(forLeo.find((i: { type: string }) => i.type === 'memory')).toMatchObject({
      subject: { id: LEO },
      source: 'thread:t-9',
    });
    const forAna = (await recall('team plan', `&subjectId=${ANA}`)).json().items;
    expect(typesOf(forAna)).not.toContain('memory');

    // An approved answer is found by its question or its reply, in any language the words are in.
    const shipping = (await recall('envían a Canada?')).json().items;
    expect(shipping[0]).toMatchObject({ type: 'answer', source: 'thread:t-2' });
    expect((await recall('refund', '&limit=1')).json().items).toHaveLength(1);
  });

  it('finds nothing for a question of only common words, or words nobody wrote', async () => {
    expect((await recall('What is the?')).json().items).toEqual([]);
    expect((await recall('zeppelin')).json().items).toEqual([]);
  });

  it('keeps one account’s knowledge from another’s', async () => {
    const em = t.app.orm.em.fork();
    em.create(DocumentEntity, {
      accountId: OTHER_ACCOUNT,
      kind: 'policy',
      title: 'Zeppelin rules',
      text: 'Zeppelins board at dawn.',
      source: 'typed in',
      createdAt: new Date(),
    });
    await em.flush();
    expect((await recall('zeppelin')).json().items).toEqual([]);
    const listed = (await call('GET', '/v1/ext/knowledge/items?type=document&limit=100')).json()
      .items;
    expect(JSON.stringify(listed)).not.toContain('Zeppelin');
  });

  it('shows a person’s name when contacts gives one, and none when it does not', async () => {
    const forAna = (await recall('short replies Spanish', `&subjectId=${ANA}`)).json().items;
    expect(forAna[0].subject).toEqual({ id: ANA, name: 'Ana Pérez' });
    // Contacts answers something it does not understand for Leo, and does not know this one.
    const mems = (await call('GET', '/v1/ext/knowledge/items?type=memory&limit=100')).json().items;
    const names = Object.fromEntries(
      mems.map((m: { subject: { id: string; name: string | null } }) => [
        m.subject.id,
        m.subject.name,
      ]),
    );
    expect(names).toEqual({ [ANA]: 'Ana Pérez', [LEO]: null });
  });

  it('refuses a memory holding what no memory may hold, and keeps nothing of it', async () => {
    const before = await t.app.orm.em.fork().count(MemoryEntity, {});
    const cases: [string, string][] = [
      ['Pays with 4242 4242 4242 4242', 'card'],
      ['Her social is 123-45-6789', 'id_number'],
      ['Her password is hunter2hunter2', 'secret'],
      ['Su contraseña es azul1234', 'secret'],
      ['Takes medication for diabetes', 'health'],
    ];
    for (const [text, reason] of cases) {
      const refused = await remember(memory({ text }));
      expect(refused.statusCode, text).toBe(200);
      expect(refused.json(), text).toEqual({ status: 'refused', reason, item: null });
    }
    expect(await t.app.orm.em.fork().count(MemoryEntity, {})).toBe(before);
    // A long number that is not a card, an order number and a phone are fine.
    for (const text of ['Order 1234 5678 9012 3456 shipped', 'Call her on 555 0100 after five']) {
      expect((await remember(memory({ text }))).json().status, text).toBe('kept');
    }
  });

  it('lists one type at a time, newest first, a page at a time', async () => {
    const first = await call('GET', '/v1/ext/knowledge/items?type=document&limit=1');
    expect(first.statusCode, first.body).toBe(200);
    expect(first.json().items).toHaveLength(1);
    expect(first.json().items[0].title).toBe('Pricing');
    const second = await call(
      'GET',
      `/v1/ext/knowledge/items?type=document&limit=1&cursor=${first.json().nextCursor}`,
    );
    expect(second.json().items[0].title).toBe('Refunds');
    const answers = await call('GET', '/v1/ext/knowledge/items?type=answer');
    expect(answers.json().items).toHaveLength(1);
    const hers = await call('GET', `/v1/ext/knowledge/items?type=memory&subjectId=${LEO}`);
    expect(hers.json().items.map((i: { subject: { id: string } }) => i.subject.id)).toEqual([LEO]);
    expect((await call('GET', '/v1/ext/knowledge/items?type=other')).statusCode).toBe(400);
  });

  it('keeps a file and a fact as documents, and changes the words of one in place', async () => {
    const file = (
      await remember(
        document({ kind: 'file', title: 'Plans', text: 'Three plans.', source: 'file:plans.txt' }),
      )
    ).json().item;
    const fact = (
      await remember(
        document({
          kind: 'fact',
          title: 'Holidays',
          text: 'We are closed on public holidays.',
          source: 'sentence',
        }),
      )
    ).json().item;
    expect(file).toMatchObject({ type: 'document', kind: 'file', source: 'file:plans.txt' });
    expect(fact).toMatchObject({ type: 'document', kind: 'fact', source: 'sentence' });

    const changed = await call('PATCH', `/v1/ext/knowledge/items/${fact.id}`, member, {
      text: 'We are closed on public holidays and Sundays.',
    });
    expect(changed.statusCode, changed.body).toBe(200);
    // Only its words change: its title, its source and when it was first kept stay.
    expect(changed.json().item).toEqual({
      ...fact,
      text: 'We are closed on public holidays and Sundays.',
    });
    expect((await recall('Sundays')).json().items[0]).toMatchObject({ id: fact.id });
    expect(await t.app.orm.em.fork().count(DocumentEntity, { id: fact.id, kind: 'fact' })).toBe(1);

    // Nothing to change: no such document, one of another account, a memory, or no words.
    const patch = (id: string, body: object, as: object | null = member) =>
      call('PATCH', `/v1/ext/knowledge/items/${id}`, as, body);
    expect((await patch(UNKNOWN, { text: 'x' })).statusCode).toBe(404);
    const mem = (await remember(memory())).json().item;
    expect((await patch(mem.id, { text: 'Changed.' })).statusCode).toBe(404);
    const em = t.app.orm.em.fork();
    const theirs = em.create(DocumentEntity, {
      accountId: OTHER_ACCOUNT,
      kind: 'fact',
      title: 'Theirs',
      text: 'Theirs.',
      source: 'sentence',
      createdAt: new Date(),
    });
    await em.flush();
    expect((await patch(theirs.id, { text: 'Mine now.' })).statusCode).toBe(404);
    expect((await patch(fact.id, { text: '  ' })).statusCode).toBe(400);
    // The body is checked before who is asking, so the signed-out and operator cases send a good one.
    expect((await patch(fact.id, { text: 'Anyone.' }, null)).statusCode).toBe(401);
    expect((await patch(fact.id, { text: 'Owner.' }, owner)).statusCode).toBe(403);
  });

  it('forgets one thing by its id, for good', async () => {
    const kept = (
      await remember(answer({ question: 'Do you ship to Mars?', reply: 'Never.' }))
    ).json().item;
    const gone = await call('POST', '/v1/ext/knowledge/forget', member, { id: kept.id });
    expect(gone.json()).toEqual({ forgotten: 1 });
    const em = t.app.orm.em.fork();
    expect(await em.count(AnswerEntity, { id: kept.id })).toBe(0);
    expect(
      await em.execute("select count(*)::int as n from knowledge_answer where reply = 'Never.'"),
    ).toEqual([{ n: 0 }]);
    expect((await recall('Mars')).json().items).toEqual([]);
    expect(
      (await call('POST', '/v1/ext/knowledge/forget', member, { id: kept.id })).json(),
    ).toEqual({ forgotten: 0 });
  });

  it('forgets everything about one person, and nothing about anyone else', async () => {
    const gone = await call('POST', '/v1/ext/knowledge/forget', member, { subjectId: ANA });
    expect(gone.json().forgotten).toBeGreaterThanOrEqual(3);
    const em = t.app.orm.em.fork();
    expect(await em.count(MemoryEntity, { subjectId: ANA })).toBe(0);
    expect(await em.count(MemoryEntity, { subjectId: LEO })).toBeGreaterThan(0);
    expect(
      (await call('POST', '/v1/ext/knowledge/forget', member, { subjectId: UNKNOWN })).json(),
    ).toEqual({ forgotten: 0 });
  });

  it('forgets only what the caller’s account keeps', async () => {
    const em = t.app.orm.em.fork();
    const theirs = em.create(AnswerEntity, {
      accountId: OTHER_ACCOUNT,
      question: 'Theirs?',
      reply: 'Theirs.',
      sourceThread: 'thread:x',
      createdAt: new Date(),
    });
    await em.flush();
    expect(
      (await call('POST', '/v1/ext/knowledge/forget', member, { id: theirs.id })).json(),
    ).toEqual({ forgotten: 0 });
    expect(await t.app.orm.em.fork().count(AnswerEntity, { id: theirs.id })).toBe(1);
  });

  it('wants exactly one of an id or a person to forget', async () => {
    expect((await call('POST', '/v1/ext/knowledge/forget', member, {})).statusCode).toBe(400);
    expect(
      (await call('POST', '/v1/ext/knowledge/forget', member, { id: ANA, subjectId: ANA }))
        .statusCode,
    ).toBe(400);
  });

  it('refuses an operator, a caller who is not signed in, and a machine', async () => {
    expect((await call('GET', '/v1/ext/knowledge/items?type=document', owner)).statusCode).toBe(
      403,
    );
    expect((await recall('refund')).statusCode).toBe(200);
    expect((await call('GET', '/v1/ext/knowledge/items?type=document', null)).statusCode).toBe(401);
    const machine = {
      kind: 'client',
      via: 'api-key',
      id: member.id,
      accountIds: member.accountIds,
    };
    expect((await call('POST', '/v1/ext/knowledge/items', machine, document())).statusCode).toBe(
      403,
    );
    expect((await call('POST', '/v1/ext/knowledge/forget', machine, { id: ANA })).statusCode).toBe(
      403,
    );
    expect(
      (await call('PATCH', `/v1/ext/knowledge/items/${ANA}`, machine, { text: 'x' })).statusCode,
    ).toBe(403);
  });

  it('exports and deletes only the requested account through its privacy handlers', async () => {
    const em = t.app.orm.em.fork();
    em.create(MemoryEntity, {
      accountId: OTHER_ACCOUNT,
      subjectId: UNKNOWN,
      text: 'Not yours',
      source: 'thread:z',
      edited: false,
      createdAt: new Date(),
    });
    await em.flush();
    const people = { accountId: MINIMAL.account.id, userIds: [MINIMAL.member.id], subjects: {} };
    const exported = await exportKnowledge(t.app.ctx(), people);
    expect(exported.json['knowledge/documents.json'].length).toBeGreaterThan(0);
    expect(exported.json['knowledge/memories.json'].length).toBeGreaterThan(0);
    expect(exported.json['knowledge/answers.json'].length).toBeGreaterThan(0);
    expect(JSON.stringify(exported)).not.toContain('Not yours');

    await deleteKnowledge(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect((await exportKnowledge(t.app.ctx(), people)).json).toEqual({
      'knowledge/documents.json': [],
      'knowledge/memories.json': [],
      'knowledge/answers.json': [],
      'knowledge/ai-switch.json': [],
      'knowledge/ai-dials.json': [],
    });
    const left = await t.app.orm.em.fork().find(MemoryEntity, {});
    expect(left.map(({ accountId }) => accountId)).toEqual([OTHER_ACCOUNT]);
  });
});

describe('knowledge, alone', () => {
  let t: TestApp;
  beforeAll(async () => {
    const product = productOf({ knowledge: grants.knowledge });
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
  });
  afterAll(() => t?.close());

  it('works without contacts: a memory is recalled and listed with no name', async () => {
    const call = caller(t);
    const kept = await call('POST', '/v1/ext/knowledge/items', member, memory());
    expect(kept.statusCode, kept.body).toBe(200);
    const recalled = await call(
      'GET',
      `/v1/ext/knowledge/recall?question=${encodeURIComponent('short replies')}&subjectId=${ANA}`,
    );
    expect(recalled.json().items[0].subject).toEqual({ id: ANA, name: null });
    const listed = await call('GET', '/v1/ext/knowledge/items?type=memory');
    expect(listed.json().items[0].subject).toEqual({ id: ANA, name: null });
  });
});

// @vitest-environment node
// Writing to anyone, forwarding and keeping drafts (C-111), against a real `contacts`, `channels`
// and `flows`: a new email to people and addresses, each with their own copy through the gate as
// one-to-one mail, a stop that she decides on, a forward, the drafts kept as she types, and Sent.
// Made-up people only.
import { defineProduct } from '@buffcore/config';
import { route } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DomainEntity, LineEntity } from '../../channels/src/entity.ts';
import { TEAMMATE as CHANNELS } from '../../channels/src/rights.ts';
import channels from '../../channels/src/server.ts';
import contacts from '../../contacts/src/server.ts';
import { TEAMMATE as FLOWS } from '../../flows/src/rights.ts';
import flows from '../../flows/src/server.ts';
import { DraftEntity } from './draft-entity.ts';
import { rowIdOf } from './drafts.ts';
import { ItemEntity, ThreadEntity } from './entity.ts';
import { deleteConversations, exportConversations } from './privacy.ts';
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
  conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
};
const productOf = (keys: (keyof typeof grant)[]) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions: Object.fromEntries(keys.map((key) => [key, grant[key]])),
  });
const identity = {
  accountRoles: { teammate: [...TEAMMATE, ...CHANNELS, ...FLOWS], watcher: [...WATCHER] },
};

const ACCOUNT = member.accountIds?.[0] as string;
const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';
const MB = 1024 * 1024;
const to = (...addresses: string[]) => addresses.map((address) => ({ address }));

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
const caller =
  (t: () => TestApp) =>
  (method: Method, url: string, who: object = member, payload?: object) =>
    t().server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });

describe('writing to anyone (C-111)', () => {
  let t: TestApp;
  let hello: string;
  let sams: string;
  const call = caller(() => t);

  beforeAll(async () => {
    t = await createProductTestApp({
      product: productOf(['contacts', 'channels', 'flows', 'conversations']),
      modules: [
        ...buffcoreModules(productOf(['contacts', 'channels', 'flows', 'conversations']), {
          identity,
        }),
        contacts,
        channels,
        flows,
        extension,
      ],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
    // Until the domain is ready a line sends only to its owner (Q7): this one is ready.
    const em = t.app.orm.em.fork();
    em.create(DomainEntity, {
      id: uuidv7(),
      accountId: ACCOUNT,
      name: 'shop.example',
      status: 'ready',
      checkedAt: null,
      createdAt: new Date(),
    });
    const personal = em.create(LineEntity, {
      accountId: ACCOUNT,
      kind: 'email',
      address: 'sam@shop.example',
      capabilities: 'texts',
      purpose: 'founder',
      ownerId: SAM,
      hours: null,
      privateCodes: false,
      status: 'active',
      personal: true,
      signAs: 'person',
      createdAt: new Date(),
    });
    await em.flush();
    sams = personal.id;
    hello = await line('hello@shop.example');
  });
  afterAll(async () => t?.close());

  async function line(address: string) {
    const made = await call('POST', '/v1/ext/channels/lines', member, {
      kind: 'email',
      address,
      purpose: 'support',
    });
    return made.json().line.id as string;
  }
  async function person(name: string, email: string, stopped = false) {
    const made = await call('POST', '/v1/ext/contacts/people', member, { name, email });
    const id = made.json().person.id as string;
    if (stopped) {
      await call('POST', `/v1/ext/contacts/people/${id}/consent`, member, {
        channel: 'email',
        state: 'stopped',
        source: 'owner',
      });
    }
    return id;
  }
  const write = (payload: object, who: object = member) =>
    call('POST', `${base}/write`, who, { lineId: hello, ...payload });
  const messages = async () =>
    (await call('GET', `/v1/ext/channels/messages?lineId=${hello}&limit=100`)).json().items as {
      peer: string;
      body: string;
    }[];
  const sent = async (query = 'limit=100') =>
    (await call('GET', `${base}/sent?${query}`)).json() as {
      items: { subject: string | null; authorId: string; lineAddress: string | null }[];
      nextCursor: string | null;
    };
  const thread = async (id: string) => (await call('GET', `${base}/threads/${id}`)).json();

  it('has nothing in Sent before anyone wrote', async () => {
    expect(await sent()).toEqual({ items: [], nextCursor: null });
  });

  it('sends a new email to people and an address she typed, each with their own copy', async () => {
    const investor = await person('Dana Whitfield', 'dana@harbor.example');
    await person('Sam Quill', 'sam.quill@example.com');
    const went = await write({
      subject: 'Our update',
      body: 'Here is where we are.',
      to: [
        { address: 'dana@harbor.example', personId: investor },
        { address: 'new.face@example.com' },
      ],
      cc: to('sam.quill@example.com'),
      bcc: to('quiet@example.com'),
    });
    expect(went.statusCode, went.body).toBe(200);
    expect(went.json()).toMatchObject({ sent: true, asking: [], left: [] });
    expect(went.json().threadIds).toHaveLength(2);

    // Each of the four got a copy through channels, on the line.
    expect((await messages()).map((m) => m.peer).sort()).toEqual([
      'dana@harbor.example',
      'new.face@example.com',
      'quiet@example.com',
      'sam.quill@example.com',
    ]);
    // A new address is a person now.
    const found = (await call('GET', '/v1/ext/contacts/find?email=new.face@example.com')).json();
    expect(found.id).toEqual(expect.any(String));

    // Each person in To has the conversation, held by who wrote it; Cc is said, Bcc never.
    const threads = await Promise.all(went.json().threadIds.map(thread));
    for (const { thread: one, items } of threads) {
      expect(one).toMatchObject({ lineId: hello, holder: { memberId: member.id } });
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        direction: 'out',
        subject: 'Our update',
        body: 'Here is where we are.',
        authorId: member.id,
        cc: ['sam.quill@example.com'],
      });
    }
    expect(JSON.stringify(threads)).not.toContain('quiet@example.com');
    expect(threads.map((one) => one.thread.peer).sort()).toEqual([
      'dana@harbor.example',
      'new.face@example.com',
    ]);

    // Sent lists it, with who sent it.
    const listed = (await sent()).items;
    expect(listed.filter((x) => x.subject === 'Our update')).toHaveLength(2);
    expect(listed[0]).toMatchObject({ authorId: member.id, lineAddress: 'hello@shop.example' });
  });

  it('lists a reply in Sent too, and a page at a time', async () => {
    const opened = await call('POST', `${base}/open`, member, {
      lineId: hello,
      peer: 'reply.to@example.com',
      body: 'A question',
      personId: await person('Reply To', 'reply.to@example.com'),
    });
    const answered = await call(
      'POST',
      `${base}/threads/${opened.json().thread.id}/reply`,
      member,
      {
        text: 'An answer',
      },
    );
    expect(answered.json().sent).toBe(true);
    const all = await sent();
    expect(all.items[0]).toMatchObject({ subject: null, authorId: member.id });
    const first = await sent('limit=2');
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toEqual(expect.any(String));
    const next = await sent(`limit=2&cursor=${first.nextCursor}`);
    expect(next.items[0]).not.toEqual(first.items[0]);
  });

  it('sends to someone once, however many times they are named', async () => {
    const before = (await messages()).length;
    const once = await write({
      subject: 'Once',
      body: 'Just once.',
      to: to('Once@Example.com', 'once@example.com'),
      cc: to('once@example.com'),
    });
    expect(once.json()).toMatchObject({ sent: true });
    expect((await messages()).length).toBe(before + 1);
  });

  it('joins the conversation that is there, and gives it the person it was missing', async () => {
    const opened = await call('POST', `${base}/open`, member, {
      lineId: hello,
      peer: 'unknown@example.com',
      body: 'Who is this?',
    });
    expect(opened.json().thread.personId).toBeNull();
    const went = await write({ body: 'It is us.', to: to('unknown@example.com') });
    expect(went.json().threadIds).toEqual([opened.json().thread.id]);
    const joined = await thread(opened.json().thread.id);
    expect(joined.thread.personId).toEqual(expect.any(String));
    expect(joined.items.map((x: { body: string }) => x.body)).toEqual([
      'Who is this?',
      'It is us.',
    ]);
    // An email with no subject keeps none.
    expect(joined.items[1].subject).toBeNull();
  });

  it('asks first when someone asked to stop email, and goes on only when she says to', async () => {
    await person('Pat Stop', 'pat.stop@example.com', true);
    const before = (await messages()).length;
    const asked = await write({
      subject: 'Hi',
      body: 'Hello Pat.',
      to: to('pat.stop@example.com'),
    });
    expect(asked.statusCode, asked.body).toBe(200);
    expect(asked.json()).toMatchObject({
      sent: false,
      why: null,
      asking: ['pat.stop@example.com'],
      threadIds: [],
    });
    expect((await messages()).length).toBe(before);

    // She decides: one-to-one mail may still go to them.
    const went = await write({
      subject: 'Hi',
      body: 'Hello Pat.',
      to: to('pat.stop@example.com'),
      stopOk: true,
    });
    expect(went.json()).toMatchObject({ sent: true, asking: [] });
    expect((await messages()).length).toBe(before + 1);
  });

  it('forwards: files kept by name, kind and size, and a conversation linked to the first', async () => {
    const first = await write({
      subject: 'Contract',
      body: 'The contract.',
      to: to('wen@vendor.example'),
    });
    const original = first.json().threadIds[0] as string;
    const files = [
      'Contract.PDF',
      'logo.png',
      'numbers.xlsx',
      'demo.mov',
      'notes.txt',
      'readme',
    ].map((name, index) => ({ id: `f${index}`, name, bytes: MB }));
    const forwarded = await write({
      subject: 'Fwd: Contract',
      body: 'For you.',
      to: to('legal@example.com'),
      forwardOf: original,
      files,
    });
    expect(forwarded.statusCode, forwarded.body).toBe(200);
    const one = await thread(forwarded.json().threadIds[0]);
    expect(one.thread.forwardedFrom).toBe(original);
    expect(one.items[0].mail.forwarded).toBe(true);
    // The mail it sends on goes with it, under a line that says so, and is folded in the thread.
    expect(one.items[0].mail.quoted).toBe('The contract.');
    expect(one.items[0].body).toBe('For you.');
    const copy = (await messages()).find((m) => m.peer === 'legal@example.com');
    expect(copy?.body).toBe('For you.\n\n---------- Forwarded message ----------\nThe contract.');
    expect(one.items[0].mail.files.map((f: { kind: string }) => f.kind)).toEqual([
      'pdf',
      'image',
      'sheet',
      'video',
      'file',
      'file',
    ]);
    // The first conversation is not changed; files with no forward are kept the same way.
    expect((await thread(original)).thread.forwardedFrom).toBeNull();
    const plain = await write({
      body: 'Attached.',
      to: to('legal@example.com'),
      files: [{ id: 'f1', name: 'a.pdf', bytes: 1 }],
    });
    const attached = await thread(plain.json().threadIds[0]);
    expect(attached.items.at(-1).mail).toEqual({
      blocks: [],
      files: [{ id: 'f1', name: 'a.pdf', kind: 'pdf', bytes: 1 }],
    });
  });

  it('refuses what cannot go: no one in To, no words, a bad address, files too big, another line', async () => {
    const messageKey = async (payload: object) => {
      const refused = await write(payload);
      expect(refused.statusCode, refused.body).toBeGreaterThanOrEqual(400);
      return refused.json().messageKey;
    };
    expect(await messageKey({ body: 'Hi', to: [] })).toBe('conversations.errors.noRecipient');
    expect(await messageKey({ body: '  ', to: to('a@example.com') })).toBe(
      'conversations.errors.noWords',
    );
    expect(await messageKey({ body: 'Hi', to: to('not-an-address') })).toBe(
      'conversations.errors.address',
    );
    expect(
      await messageKey({
        body: 'Hi',
        to: to('a@example.com'),
        files: [
          { id: 'f1', name: 'a.mov', bytes: 20 * MB },
          { id: 'f2', name: 'b.mov', bytes: 6 * MB },
        ],
      }),
    ).toBe('conversations.errors.filesTooBig');
    const stray = uuidv7();
    expect((await write({ body: 'Hi', to: to('a@example.com'), lineId: stray })).statusCode).toBe(
      404,
    );
    expect((await write({ body: 'Hi', to: to('a@example.com'), threadId: stray })).statusCode).toBe(
      404,
    );
    expect((await write({ body: 'Hi', to: to('a@example.com') }, as(WES))).statusCode).toBe(403);
    expect(await t.app.orm.em.fork().count(ItemEntity, { body: 'Hi' })).toBe(0);
  });

  it("sends from someone's own address only as them: theirs is theirs, and the draft stays when it fails", async () => {
    const before = (await sent()).items.length;
    const draft = uuidv7();
    await call('PUT', `${base}/drafts/${draft}`, as(SAM), { lineId: hello, body: 'Keep me' });
    // Someone else's own address, with no yes: nothing goes, and the draft is still there.
    const refused = await write(
      {
        lineId: sams,
        subject: 'As Sam',
        body: 'Hi',
        to: to('someone@example.com'),
        draftId: draft,
      },
      member,
    );
    expect(refused.statusCode, refused.body).toBe(403);
    expect(refused.json().messageKey).toBe('channels.errors.sendAsNotAllowed');
    expect((await sent()).items.length).toBe(before);
    expect(await t.app.orm.em.fork().count(DraftEntity, { id: rowIdOf(ACCOUNT, draft) })).toBe(1);

    // On their own, it is theirs from the start: they hold the conversation.
    const own = await write(
      { lineId: sams, subject: 'From me', body: 'Hi', to: to('someone@example.com') },
      as(SAM),
    );
    expect(own.statusCode, own.body).toBe(200);
    expect((await thread(own.json().threadIds[0])).thread.holder.memberId).toBe(SAM);
  });

  describe('drafts', () => {
    const put = (id: string, payload: object, who: object = member) =>
      call('PUT', `${base}/drafts/${id}`, who, payload);
    const drafts = async (who: object = member) =>
      (await call('GET', `${base}/drafts?limit=50`, who)).json().items as {
        id: string;
        body: string;
        subject: string;
      }[];

    it('keeps one as she types, replaces it under the same ID, and lists only her own', async () => {
      const id = uuidv7();
      const saved = await put(id, {
        lineId: hello,
        to: to('dana@harbor.example'),
        subject: 'Dra',
        body: 'Hel',
        startedOn: 'phone',
      });
      expect(saved.statusCode, saved.body).toBe(200);
      // Kept under an ID made from the workspace and hers, never the one she sent (C-111).
      const kept = rowIdOf(ACCOUNT, id);
      expect(saved.json().draft).toMatchObject({
        id: kept,
        authorId: member.id,
        startedOn: 'phone',
      });
      expect(await t.app.orm.em.fork().count(DraftEntity, { id })).toBe(0);
      await put(id, {
        lineId: hello,
        to: to('dana@harbor.example'),
        subject: 'Draft',
        body: 'Hello',
        sendAt: '2030-01-01T09:00:00.000Z',
        remindAt: '2030-01-04T09:00:00.000Z',
      });
      const mine = (await drafts()).filter((d) => d.id === kept);
      expect(mine).toEqual([
        expect.objectContaining({
          subject: 'Draft',
          body: 'Hello',
          sendAt: '2030-01-01T09:00:00.000Z',
          remindAt: '2030-01-04T09:00:00.000Z',
        }),
      ]);
      // Opened again from Drafts, by the ID it is listed under: the same draft.
      expect((await put(kept, { body: 'Hello again' })).json().draft.id).toBe(kept);
      expect((await drafts()).filter((d) => d.id === kept)).toHaveLength(1);
      // Nobody else reads it, replaces it or throws it away.
      expect((await drafts(as(SAM))).some((d) => d.id === kept)).toBe(false);
      expect((await put(id, { body: 'Mine now' }, as(SAM))).statusCode).toBe(404);
      expect((await call('DELETE', `${base}/drafts/${id}`, as(SAM))).json()).toEqual({
        deleted: false,
      });
      expect((await call('DELETE', `${base}/drafts/${id}`)).json()).toEqual({ deleted: true });
      expect((await call('DELETE', `${base}/drafts/${id}`)).json()).toEqual({ deleted: false });
    });

    it('goes with the send, and says on the thread who is replying', async () => {
      const first = await write({ subject: 'Thread', body: 'Hi.', to: to('thread@example.com') });
      const threadId = first.json().threadIds[0] as string;
      const id = uuidv7();
      await put(id, { threadId, to: to('thread@example.com'), body: 'Working on it' }, as(SAM));
      expect((await thread(threadId)).replying).toEqual([SAM]);
      // Not what she is writing herself, and not what waits for a later time.
      expect((await call('GET', `${base}/threads/${threadId}`, as(SAM))).json().replying).toEqual(
        [],
      );
      await put(id, { threadId, body: 'Later', sendAt: '2030-01-01T09:00:00.000Z' }, as(SAM));
      expect((await thread(threadId)).replying).toEqual([]);

      const mine = uuidv7();
      await put(mine, { lineId: hello, to: to('thread@example.com'), body: 'Second' });
      const went = await write({
        draftId: mine,
        subject: 'Second',
        body: 'Second',
        to: to('thread@example.com'),
      });
      expect(went.json().sent).toBe(true);
      expect((await drafts()).some((d) => d.id === rowIdOf(ACCOUNT, mine))).toBe(false);
      // A draft that is not there (or is not hers) does not stop a send.
      const alone = await write({ draftId: uuidv7(), body: 'Third', to: to('thread@example.com') });
      expect(alone.json().sent).toBe(true);
    });

    it("never names another workspace's line or conversation", async () => {
      const stray = uuidv7();
      expect((await put(uuidv7(), { lineId: stray })).statusCode).toBe(404);
      expect((await put(uuidv7(), { threadId: stray })).statusCode).toBe(404);
      expect((await put(uuidv7(), { forwardOf: stray })).statusCode).toBe(404);
    });

    it('lists a page at a time, newest change first, and a watcher cannot keep one', async () => {
      for (const n of [1, 2, 3]) await put(uuidv7(), { body: `Page ${n}` });
      const one = (await call('GET', `${base}/drafts?limit=2`)).json();
      expect(one.items).toHaveLength(2);
      expect(one.nextCursor).toEqual(expect.any(String));
      const two = (await call('GET', `${base}/drafts?limit=2&cursor=${one.nextCursor}`)).json();
      expect(two.items[0].id).not.toBe(one.items[0].id);
      expect((await put(uuidv7(), { body: 'Hi' }, as(WES))).statusCode).toBe(403);
    });

    it('goes with the export and the deletion of its account', async () => {
      const people = { accountId: ACCOUNT, userIds: [member.id], subjects: {} };
      const exported = await exportConversations(t.app.ctx(), people);
      const rows = exported.json['conversations/drafts.json'];
      expect(rows.length).toBeGreaterThan(0);
      expect(
        rows.every((row: { authorId: string }) => [member.id, SAM].includes(row.authorId)),
      ).toBe(true);
      await deleteConversations(t.app.ctx(), { ...people, anonymousId: 'anon' });
      const left = t.app.orm.em.fork();
      expect(await left.count(DraftEntity, { accountId: ACCOUNT })).toBe(0);
      expect(await left.count(ThreadEntity, { accountId: ACCOUNT })).toBe(0);
    });
  });
});

describe('writing when the gate holds someone, and when a package is missing (C-111)', () => {
  /** What the stand-in gate says: the people it holds, what it was asked and what was settled. */
  const gate = {
    held: new Set<string>(),
    settled: [] as { ref: string; people: string[] }[],
  };
  const check = route({
    method: 'POST',
    path: '/v1/ext/flows/gate/check',
    body: z.unknown(),
    response: z.unknown(),
    name: 'gate_check',
    action: { risk: 'low' },
    description: 'A stand-in for the flows package: what the sending gate says of each person.',
    closedBecause: 'A test double',
  });
  const settle = route({
    method: 'POST',
    path: '/v1/ext/flows/gate/settle',
    body: z.unknown(),
    response: z.unknown(),
    name: 'gate_settle',
    action: { risk: 'low' },
    description: 'A stand-in for the flows package: what a held send took.',
    closedBecause: 'A test double',
  });
  const standIn = defineExtension({
    key: 'flows',
    description: 'A stand-in for the flows package, holding the people a test names.',
    requires: { buffcore: BUFFCORE_VERSION },
    reads: [],
    hosts: [],
    offers: ['flows.gate_check', 'flows.gate_settle'],
    routes: [
      handle(check, async ({ body }) => {
        const { people } = z.object({ people: z.array(z.string()) }).parse(body);
        return {
          send: people.filter((id) => !gate.held.has(id)).length,
          people: people.map((person) => ({
            person,
            result: gate.held.has(person) ? 'hold' : 'send',
            text: gate.held.has(person) ? 'Waiting for money.' : 'Fine.',
            checks: [],
          })),
        };
      }),
      handle(settle, async ({ body }) => {
        gate.settled.push(z.object({ ref: z.string(), people: z.array(z.string()) }).parse(body));
        return {};
      }),
    ],
  });

  async function appWith(keys: (keyof typeof grant)[], modules: object[]) {
    const wanted = productOf(keys);
    const app = await createProductTestApp({
      product: wanted,
      modules: [...buffcoreModules(wanted, { identity }), ...modules, extension] as never,
    });
    const call = caller(() => app);
    const made = await call('POST', '/v1/ext/channels/lines', member, {
      kind: 'email',
      address: 'owner@shop.example',
      purpose: 'support',
    });
    const lineId = made.json().line?.id ?? uuidv7();
    return {
      app,
      call,
      write: (to: string[], extra: object = {}) =>
        call('POST', `${base}/write`, member, {
          lineId,
          body: 'Hello',
          to: to.map((address) => ({ address })),
          ...extra,
        }),
    };
  }

  it('sends to the ones it lets through, says who it held, and settles only for those', async () => {
    const { app, call, write } = await appWith(
      ['contacts', 'channels', 'flows', 'conversations'],
      [contacts, channels, standIn],
    );
    try {
      const em = app.app.orm.em.fork();
      em.create(DomainEntity, {
        id: uuidv7(),
        accountId: ACCOUNT,
        name: 'shop.example',
        status: 'ready',
        checkedAt: null,
        createdAt: new Date(),
      });
      await em.flush();
      const held = (
        await call('POST', '/v1/ext/contacts/people', member, {
          name: 'Held',
          email: 'held@example.com',
        })
      ).json().person.id;
      gate.held.add(held);

      const partly = await write(['fine@example.com'], { cc: [{ address: 'held@example.com' }] });
      expect(partly.json()).toMatchObject({
        sent: true,
        left: [{ address: 'held@example.com', text: 'Waiting for money.' }],
      });
      const [settled] = gate.settled.slice(-1);
      expect(settled?.people).toHaveLength(1);
      expect(settled?.people).not.toContain(held);

      // Nobody in To gets through: nothing goes, the hold is given back, and she is told why.
      const none = await write(['held@example.com']);
      expect(none.json()).toMatchObject({ sent: false, why: 'Waiting for money.', threadIds: [] });
      expect(gate.settled.slice(-1)[0]?.people).toEqual([]);
    } finally {
      await app.close();
    }
  });

  it('says so, and sends nothing, with no email line, no people or no sending checks', async () => {
    const none = await appWith(['conversations'], []);
    try {
      const refused = await none.write(['a@example.com']);
      expect(refused.statusCode).toBe(409);
      expect(refused.json().messageKey).toBe('conversations.errors.noChannel');
    } finally {
      await none.app.close();
    }
    const noPeople = await appWith(['channels', 'conversations'], [channels]);
    try {
      const refused = await noPeople.write(['a@example.com']);
      expect(refused.statusCode).toBe(409);
      expect(refused.json().messageKey).toBe('conversations.errors.noPerson');
    } finally {
      await noPeople.app.close();
    }
    const noGate = await appWith(['contacts', 'channels', 'conversations'], [contacts, channels]);
    try {
      const refused = await noGate.write(['a@example.com']);
      expect(refused.statusCode).toBe(409);
      expect(refused.json().messageKey).toBe('conversations.errors.noGate');
    } finally {
      await noGate.app.close();
    }
  });
});

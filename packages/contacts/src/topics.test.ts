// @vitest-environment node
// Topics (C-059): the three she starts with, the ones she adds, and consent per person, channel and
// topic with where each answer came from. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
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
import { ConsentEntity, TopicEntity } from './entity.ts';
import migration from './migrations/0005-topics.ts';
import { deleteContacts, exportContacts } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const members = [
  { userId: member.id, role: 'owner' },
  { userId: SAM, role: 'teammate' },
  { userId: WES, role: 'watcher' },
];

type State = 'agreed' | 'not-agreed' | 'stopped' | 'unknown';
interface Row {
  key: string;
  name: string | null;
  about: string | null;
  starter: boolean;
  agreed: number;
  askable: number;
  from: 'import' | 'events' | 'answers' | 'none';
  at: string | null;
}
interface Detail {
  topic: Row;
  total: number;
  people: { id: string; name: string; source: string; evidence: string; at: string }[];
  ask: {
    people: number;
    skipped: number;
    named: { name: string; state: State; at: string | null }[];
  };
}
interface Grid {
  key: string;
  channels: { channel: string; state: State; source: string | null; evidence: string | null }[];
}

/** Made-up people: two say yes, one no, one asked to stop, one leaves it blank. */
const FILE = [
  'Email,Name,Newsletter',
  'priya.nair@example.com,Priya Nair,yes',
  'hana.okafor@example.com,Hana Okafor,yes',
  'tomas.rivera@example.com,Tomas Rivera,no',
  'lena.haugen@example.com,Lena Haugen,unsubscribed',
  'marcus.bell@example.com,Marcus Bell,',
].join('\n');

describe('topics', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, members);
  });
  afterAll(async () => t?.close());

  const base = '/v1/ext/contacts';
  const as = (id: string) => ({ ...member, id });
  const call = (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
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
  const list = async () =>
    (await call('GET', `${base}/topics`)).json() as { total: number; topics: Row[] };
  const row = async (key: string) => (await list()).topics.find((topic) => topic.key === key);
  const detail = async (key: string) => {
    const read = await call('GET', `${base}/topics/${key}`);
    expect(read.statusCode, read.body).toBe(200);
    return read.json() as Detail;
  };
  const addTopic = async (name: string, about?: string) => {
    const made = await call('POST', `${base}/topics`, member, {
      name,
      ...(about ? { about } : {}),
    });
    expect(made.statusCode, made.body).toBe(200);
    return (made.json() as { topic: { key: string } }).topic.key;
  };
  let n = 0;
  const add = async (name = `Person ${++n}`) => {
    const made = await call('POST', `${base}/people`, member, {
      name,
      email: `person${n}-${(name.split(' ')[0] ?? '').replace(/\W/g, '').toLowerCase()}@example.com`,
    });
    expect(made.statusCode, made.body).toBe(200);
    return (made.json() as { person: { id: string } }).person.id;
  };
  const say = (
    id: string,
    state: 'agreed' | 'not-agreed' | 'stopped',
    over: { channel?: 'email' | 'text'; topic?: string; evidence?: string; source?: string } = {},
    who: object = member,
  ) =>
    call('POST', `${base}/people/${id}/consent`, who, {
      channel: over.channel ?? 'email',
      state,
      source: over.source ?? 'owner',
      evidence: over.evidence ?? '',
      ...(over.topic ? { topic: over.topic } : {}),
    });
  const may = async (id: string, topic?: string, channel: 'email' | 'text' = 'email') =>
    (
      await call(
        'GET',
        `${base}/can-send?id=${id}&channel=${channel}${topic ? `&topic=${topic}` : ''}`,
      )
    ).json() as { allowed: boolean; state: State };
  const grid = async (id: string) =>
    ((await call('GET', `${base}/people/${id}`)).json() as { topics: Grid[] }).topics;
  const rows = (id: string) => t.app.orm.em.fork().count(ConsentEntity, { contactId: id });
  const bringIn = async (text: string, body: object = {}) => {
    const made = await call('POST', `${base}/imports`, member, { file: 'beta-users.csv', text });
    const { id } = (made.json() as { import: { id: string } }).import;
    expect((await call('POST', `${base}/imports/${id}/start`, member, body)).statusCode).toBe(200);
    await drainJobs(t.app);
  };
  const personByEmail = async (email: string) =>
    (
      (await call('GET', `${base}/find?email=${encodeURIComponent(email)}`)).json() as {
        id: string;
      }
    ).id;

  it('starts every business with Newsletter, Product updates and Offers, and nobody agreed', async () => {
    expect(await list()).toEqual({
      total: 0,
      topics: ['newsletter', 'updates', 'offers'].map((key) => ({
        key,
        name: null,
        about: null,
        starter: true,
        agreed: 0,
        askable: 0,
        from: 'none',
        at: null,
      })),
    });
  });

  it("brings a file's yes in for the newsletter and product updates only, and Offers ask first", async () => {
    await bringIn(FILE);
    const priya = await personByEmail('priya.nair@example.com');
    expect(await may(priya, 'newsletter')).toEqual({ allowed: true, state: 'agreed' });
    expect(await may(priya, 'updates')).toEqual({ allowed: true, state: 'agreed' });
    expect(await may(priya, 'offers')).toEqual({ allowed: false, state: 'unknown' });
    const [news, updates, offers] = (await list()).topics;
    expect([news?.agreed, updates?.agreed, offers?.agreed]).toEqual([2, 2, 0]);
    expect([news?.from, updates?.from, offers?.from]).toEqual(['import', 'import', 'none']);
    expect(news?.at).not.toBeNull();
    // Everyone who agreed to email but has not answered about Offers can be asked: Priya and Hana.
    expect([news?.askable, offers?.askable]).toEqual([0, 2]);
    // Where each answer came from: the file, by topic.
    expect(
      (await grid(priya)).map((x) => [x.key, x.channels[0]?.state, x.channels[0]?.source]),
    ).toEqual([
      ['newsletter', 'agreed', 'import'],
      ['updates', 'agreed', 'import'],
      ['offers', 'unknown', null],
    ]);
    expect((await grid(priya))[0]?.channels[0]?.evidence).toBe('beta-users.csv');
  });

  it('shows who agreed to a topic by name, with where each yes came from, and whom the ask skips and why', async () => {
    const news = await detail('newsletter');
    expect(news.people.map((x) => [x.name, x.source, x.evidence]).sort()).toEqual([
      ['Hana Okafor', 'import', 'beta-users.csv'],
      ['Priya Nair', 'import', 'beta-users.csv'],
    ]);
    const offers = await detail('offers');
    expect(offers.people).toEqual([]);
    expect(offers.total).toBe(5);
    // Priya and Hana can be asked; Tomas said no, Lena asked us to stop, Marcus has not answered.
    expect(offers.ask.people).toBe(2);
    expect(offers.ask.skipped).toBe(3);
    expect(offers.ask.named.map((x) => [x.name, x.state]).sort()).toEqual([
      ['Lena Haugen', 'stopped'],
      ['Marcus Bell', 'unknown'],
      ['Tomas Rivera', 'not-agreed'],
    ]);
    expect(offers.ask.named.find((x) => x.name === 'Lena Haugen')?.at).not.toBeNull();
    // Someone who already said yes to the newsletter is skipped by that ask, and told why.
    const again = await detail('newsletter');
    expect(again.ask.named.find((x) => x.name === 'Priya Nair')?.state).toBe('agreed');
  });

  it('covers every topic with a stop, and never lets a topic yes undo it', async () => {
    const lena = await personByEmail('lena.haugen@example.com');
    for (const topic of ['newsletter', 'updates', 'offers']) {
      expect(await may(lena, topic)).toEqual({ allowed: false, state: 'stopped' });
      expect(await may(lena, topic, 'text')).toEqual({ allowed: false, state: 'stopped' });
    }
    const before = await rows(lena);
    const refused = await say(lena, 'agreed', { topic: 'offers' });
    expect(refused.statusCode).toBe(409);
    expect(refused.json().messageKey).toBe('contacts.errors.stopped');
    expect(await rows(lena)).toBe(before);
    // Every cell of her grid reads as stopped, from the stop that said it.
    for (const topic of await grid(lena)) {
      expect(topic.channels.map((x) => x.state)).toEqual(['stopped', 'stopped']);
      expect(topic.channels[0]?.source).toBe('import');
    }
    // Tomas said no to email, so no topic stands.
    const tomas = await personByEmail('tomas.rivera@example.com');
    expect(await may(tomas, 'newsletter')).toEqual({ allowed: false, state: 'not-agreed' });
  });

  it('stops every topic and channel at once when someone stops from everything', async () => {
    const id = await add();
    await say(id, 'agreed');
    await say(id, 'agreed', { topic: 'offers' });
    expect(await may(id, 'offers')).toEqual({ allowed: true, state: 'agreed' });
    expect((await say(id, 'stopped', { channel: 'text' })).statusCode).toBe(200);
    expect(await may(id, 'offers')).toEqual({ allowed: false, state: 'stopped' });
    expect(await may(id, 'offers', 'text')).toEqual({ allowed: false, state: 'stopped' });
    expect(await may(id)).toEqual({ allowed: false, state: 'stopped' });
    // A stop is from everything: it is never about one topic.
    const topical = await say(id, 'stopped', { topic: 'offers' });
    expect(topical.statusCode).toBe(400);
    expect(topical.json().messageKey).toBe('contacts.errors.stopTopic');
  });

  it('keeps a topic answer as history with where it came from, and writes nothing for the same answer again', async () => {
    const id = await add();
    await say(id, 'agreed', { evidence: 'signup form' });
    expect(await may(id, 'offers')).toEqual({ allowed: false, state: 'unknown' });
    const said = await say(id, 'agreed', {
      topic: 'offers',
      source: 'reply',
      evidence: 'Yes link',
    });
    expect(said.statusCode, said.body).toBe(200);
    expect(await may(id, 'offers')).toEqual({ allowed: true, state: 'agreed' });
    // The channel's own answer and the other topics did not move.
    expect(await may(id)).toEqual({ allowed: true, state: 'agreed' });
    expect(await may(id, 'newsletter')).toEqual({ allowed: false, state: 'unknown' });
    const offers = (await grid(id)).find((x) => x.key === 'offers');
    expect(offers?.channels[0]).toMatchObject({
      state: 'agreed',
      source: 'reply',
      evidence: 'Yes link',
    });
    expect(await rows(id)).toBe(2);
    await say(id, 'agreed', { topic: 'offers', source: 'reply' });
    expect(await rows(id)).toBe(2);
    await say(id, 'not-agreed', { topic: 'offers', source: 'reply' });
    expect(await rows(id)).toBe(3);
    expect(await may(id, 'offers')).toEqual({ allowed: false, state: 'not-agreed' });
    // They can say yes to it again: the latest answer stands.
    await say(id, 'agreed', { topic: 'offers', source: 'reply' });
    expect(await may(id, 'offers')).toEqual({ allowed: true, state: 'agreed' });
  });

  it('counts a topic yes only while the person stands agreed to the channel itself', async () => {
    const id = await add();
    await say(id, 'agreed', { topic: 'offers' });
    expect(await may(id, 'offers')).toEqual({ allowed: false, state: 'unknown' });
    await say(id, 'agreed');
    expect(await may(id, 'offers')).toEqual({ allowed: true, state: 'agreed' });
    await say(id, 'not-agreed');
    expect(await may(id, 'offers')).toEqual({ allowed: false, state: 'not-agreed' });
    // By text, a topic is its own answer too.
    await say(id, 'agreed', { channel: 'text' });
    expect((await may(id, 'offers', 'text')).allowed).toBe(false);
    await say(id, 'agreed', { channel: 'text', topic: 'offers' });
    expect(await may(id, 'offers', 'text')).toEqual({ allowed: true, state: 'agreed' });
  });

  it('adds a topic nobody has agreed to, and a person can agree to some topics and not others', async () => {
    const key = await addTopic('Beta invites', 'First look at new features.');
    const added = await row(key);
    expect(added).toMatchObject({
      name: 'Beta invites',
      about: 'First look at new features.',
      starter: false,
      agreed: 0,
      from: 'none',
    });
    // Everyone who agreed to email can be asked about it, and nobody has agreed.
    expect(added?.askable).toBeGreaterThan(0);
    expect((await list()).topics.map((x) => x.key)).toEqual([
      'newsletter',
      'updates',
      'offers',
      key,
    ]);
    const priya = await personByEmail('priya.nair@example.com');
    expect(await may(priya, key)).toEqual({ allowed: false, state: 'unknown' });
    await say(priya, 'agreed', { topic: key, source: 'reply', evidence: 'Ask on Nov 20' });
    expect((await row(key))?.agreed).toBe(1);
    expect((await row(key))?.from).toBe('answers');
    expect((await detail(key)).people.map((x) => [x.name, x.source])).toEqual([
      ['Priya Nair', 'reply'],
    ]);
    // Agreed to the newsletter and this one, not to Offers.
    expect((await grid(priya)).map((x) => x.channels[0]?.state)).toEqual([
      'agreed',
      'agreed',
      'unknown',
      'agreed',
    ]);
    // Only people who agreed to the topic are chosen by `audience`, by email unless a channel is named.
    const chosen = (await call('GET', `${base}/people?limit=100&topic=${key}`)).json() as {
      items: { id: string }[];
      total: number;
    };
    expect(chosen.items.map((x) => x.id)).toEqual([priya]);
    expect(chosen.total).toBe(1);
    const noText = (await call('GET', `${base}/people?topic=${key}&channel=text`)).json() as {
      total: number;
    };
    expect(noText.total).toBe(0);
    const nothing = (await call('GET', `${base}/people?topic=nope`)).json() as { total: number };
    expect(nothing.total).toBe(0);
  });

  it('renames and describes a starter without removing it, and refuses a name another topic has', async () => {
    const changed = await call('PATCH', `${base}/topics/updates`, member, {
      name: 'What is new',
      about: 'Ships, in one line.',
    });
    expect(changed.statusCode, changed.body).toBe(200);
    expect(await row('updates')).toMatchObject({
      name: 'What is new',
      about: 'Ships, in one line.',
      starter: true,
    });
    // Who agreed did not change.
    expect((await row('updates'))?.agreed).toBe(2);
    expect(
      (await call('PATCH', `${base}/topics/offers`, member, { about: 'Deals.' })).statusCode,
    ).toBe(200);
    expect(await row('offers')).toMatchObject({ name: null, about: 'Deals.' });
    // An empty name on a starter keeps the one it came with.
    await call('PATCH', `${base}/topics/updates`, member, { name: '' });
    expect((await row('updates'))?.name).toBeNull();
    // Changing nothing writes nothing.
    const stored = await t.app.orm.em.fork().count(TopicEntity, {});
    await call('PATCH', `${base}/topics/offers`, member, { about: 'Deals.' });
    expect(await t.app.orm.em.fork().count(TopicEntity, {})).toBe(stored);
    const taken = await call('POST', `${base}/topics`, member, { name: ' beta INVITES ' });
    expect(taken.statusCode).toBe(409);
    expect(taken.json().messageKey).toBe('contacts.errors.topicTaken');
    const clash = await call('PATCH', `${base}/topics/newsletter`, member, {
      name: 'Beta invites',
    });
    expect(clash.statusCode).toBe(409);
    // A starter is never removed.
    const removed = await call('DELETE', `${base}/topics/newsletter`);
    expect(removed.statusCode).toBe(409);
    expect(removed.json().messageKey).toBe('contacts.errors.topicStarter');
  });

  it('removes a topic she added, keeps what people said, and brings it back as it was', async () => {
    const key = await addTopic('Launch week');
    const priya = await personByEmail('priya.nair@example.com');
    await say(priya, 'agreed', { topic: key, source: 'reply' });
    expect((await call('DELETE', `${base}/topics/${key}`)).statusCode).toBe(200);
    expect((await list()).topics.map((x) => x.key)).not.toContain(key);
    expect((await grid(priya)).map((x) => x.key)).not.toContain(key);
    // A removed topic is not one of hers: nothing is sent about it, and no answer is written for it.
    expect(await may(priya, key)).toEqual({ allowed: false, state: 'unknown' });
    expect((await say(priya, 'agreed', { topic: key })).json().messageKey).toBe(
      'contacts.errors.noTopic',
    );
    expect((await call('GET', `${base}/topics/${key}`)).statusCode).toBe(404);
    expect((await call('DELETE', `${base}/topics/${key}`)).statusCode).toBe(404);
    // Her name can be used by another while it is gone; then it cannot come back.
    await addTopic('Launch week');
    const refused = await call('POST', `${base}/topics/${key}/restore`, member, {});
    expect(refused.statusCode).toBe(409);
    const other = await call('GET', `${base}/topics`);
    const taken = (other.json() as { topics: Row[] }).topics.find((x) => x.name === 'Launch week');
    await call('DELETE', `${base}/topics/${taken?.key}`);
    const back = await call('POST', `${base}/topics/${key}/restore`, member, {});
    expect(back.statusCode, back.body).toBe(200);
    expect(await may(priya, key)).toEqual({ allowed: true, state: 'agreed' });
    expect((await call('POST', `${base}/topics/${key}/restore`, member, {})).statusCode).toBe(404);
  });

  it('needs a name for a topic she added, and a topic that exists', async () => {
    expect((await call('POST', `${base}/topics`, member, { name: '   ' })).statusCode).toBe(400);
    const key = await addTopic('Workshops');
    const blank = await call('PATCH', `${base}/topics/${key}`, member, { name: '' });
    expect(blank.statusCode).toBe(400);
    expect(blank.json().messageKey).toBe('contacts.errors.topicName');
    expect((await call('PATCH', `${base}/topics/nope`, member, { name: 'x' })).statusCode).toBe(
      404,
    );
    expect((await call('GET', `${base}/topics/nope`)).statusCode).toBe(404);
    expect((await row(key))?.name).toBe('Workshops');
  });

  it('lets a watcher read topics but not change them, and a stranger neither', async () => {
    expect((await call('GET', `${base}/topics`, as(WES))).statusCode).toBe(200);
    expect((await call('GET', `${base}/topics/offers`, as(WES))).statusCode).toBe(200);
    for (const [method, url, payload] of [
      ['POST', `${base}/topics`, { name: 'Nope' }],
      ['PATCH', `${base}/topics/offers`, { name: 'Nope' }],
      ['DELETE', `${base}/topics/offers`, undefined],
      ['POST', `${base}/topics/offers/restore`, {}],
    ] as const) {
      const refused = await call(method, url, as(WES), payload);
      expect(refused.statusCode, url).toBe(403);
      expect(refused.json().messageKey).toBe('contacts.errors.watcher');
    }
    const id = await add();
    expect((await say(id, 'agreed', { topic: 'offers' }, as(WES))).statusCode).toBe(403);
    expect(
      (await call('POST', `${base}/topics`, as(SAM), { name: 'Teammate topic' })).statusCode,
    ).toBe(200);
    const stranger = { ...member, id: '01928c6e-0000-7000-8000-0000000000ee' };
    expect((await call('GET', `${base}/topics`, stranger)).statusCode).toBe(403);
  });

  it("counts the owner's yes for the blanks of a file for the newsletter and updates too, and never over their own answer", async () => {
    await bringIn('Email,Name,Newsletter\nhugo.lambert@example.com,Hugo Lambert,', {
      answer: 'yes',
      where: 'Beta sign-up form',
    });
    const hugo = await personByEmail('hugo.lambert@example.com');
    expect(await may(hugo, 'newsletter')).toEqual({ allowed: true, state: 'agreed' });
    expect(await may(hugo, 'offers')).toEqual({ allowed: false, state: 'unknown' });
    const [first] = await grid(hugo);
    expect(first?.channels[0]).toMatchObject({ source: 'owner', evidence: 'Beta sign-up form' });
    // Someone who answered a topic themselves keeps it when a file says yes to email later.
    const mara = await add('Mara Quinn');
    await say(mara, 'not-agreed', { topic: 'newsletter', source: 'reply' });
    const events = await call('POST', `${base}/events/source`, member, { name: 'Lumen app' });
    const { key } = events.json() as { key: string };
    const sent = await t.server.inject({
      method: 'POST',
      url: `${base}/events`,
      payload: {
        key,
        name: 'signed_up',
        person: { email: `person${n}-mara@example.com`, name: 'Mara Quinn' },
        consent: { email: 'agreed' },
      },
    });
    expect(sent.statusCode, sent.body).toBe(200);
    expect(await may(mara, 'newsletter')).toEqual({ allowed: false, state: 'not-agreed' });
    expect(await may(mara, 'updates')).toEqual({ allowed: true, state: 'agreed' });
    expect((await grid(mara))[1]?.channels[0]).toMatchObject({
      source: 'event',
      evidence: 'signed_up',
    });
    expect((await may(mara, 'offers')).allowed).toBe(false);
  });

  it('answers a merged person as the one they were merged into, topics too', async () => {
    const kept = await add('Ines Costa');
    const other = await add('I. Costa');
    await say(other, 'agreed');
    await say(other, 'agreed', { topic: 'offers' });
    expect(await may(kept, 'offers')).toEqual({ allowed: false, state: 'unknown' });
    const merged = await call('POST', `${base}/people/${kept}/merge`, member, { otherId: other });
    expect(merged.statusCode, merged.body).toBe(200);
    expect(await may(kept, 'offers')).toEqual({ allowed: true, state: 'agreed' });
    expect(await may(other, 'offers')).toEqual({ allowed: true, state: 'agreed' });
    expect((await detail('offers')).people.filter((x) => x.name === 'Ines Costa').length).toBe(1);
  });

  it('is part of the data export and deletion, with the topic on every answer', async () => {
    const people = { accountId: MINIMAL.account.id, userIds: [member.id], subjects: {} };
    const out = await exportContacts(t.app.ctx(), people);
    const topics = out.json['contacts/topics.json'] as { key: string; starter: boolean }[];
    expect(topics.map((x) => x.key)).toContain('offers');
    const answers = out.json['contacts/consent.json'] as { topic: string | null }[];
    expect(answers.some((x) => x.topic === 'offers')).toBe(true);
    expect(answers.some((x) => x.topic === null)).toBe(true);
    await deleteContacts(t.app.ctx(), { ...people, anonymousId: 'anon' });
    const after = await exportContacts(t.app.ctx(), people);
    expect(Object.values(after.json).every((rows) => rows.length === 0)).toBe(true);
  });

  it('brings topics to the answers already on record when it is applied, and takes them away going back', async () => {
    const em = t.app.orm.em.fork();
    const account = '01928c6e-0000-7000-8000-0000000000f1';
    const [one, two, three] = [
      '01928c6e-0000-7000-8000-0000000000f2',
      '01928c6e-0000-7000-8000-0000000000f3',
      '01928c6e-0000-7000-8000-0000000000f4',
    ];
    await em.execute(migration.down);
    // The answers on record before topics: an import's yes (twice: it was a yes, a no, a yes), an
    // owner's, a sign-up's, and a no.
    const legacy = (id: string, contact: string, state: string, source: string, at: string) =>
      em.execute(
        `insert into contacts_consent (id, account_id, contact_id, channel, state, source, evidence, at, created_at)
         values (?, ?, ?, 'email', ?, ?, 'beta-users.csv', ?, now())`,
        [id, account, contact, state, source, at],
      );
    await legacy(
      '01928c6e-0000-7000-8000-0000000000a9',
      one,
      'agreed',
      'import',
      '2026-11-01T10:00:00Z',
    );
    await legacy(
      '01928c6e-0000-7000-8000-0000000000b9',
      one,
      'not-agreed',
      'import',
      '2026-11-02T10:00:00Z',
    );
    await legacy(
      '01928c6e-0000-7000-8000-0000000000c9',
      one,
      'agreed',
      'owner',
      '2026-11-03T10:00:00Z',
    );
    await legacy(
      '01928c6e-0000-7000-8000-0000000000d9',
      two,
      'agreed',
      'signup',
      '2026-11-01T10:00:00Z',
    );
    await legacy(
      '01928c6e-0000-7000-8000-0000000000e9',
      three,
      'not-agreed',
      'import',
      '2026-11-01T10:00:00Z',
    );
    await em.execute(migration.up);
    const made = await em.execute<{ contact_id: string; topic: string; source: string }[]>(
      `select contact_id, topic, source from contacts_consent where topic is not null order by topic`,
    );
    // Only the latest agreed answer of someone the file or owner or event vouched for: the newsletter and updates.
    expect(made).toEqual([
      { contact_id: one, topic: 'newsletter', source: 'owner' },
      { contact_id: one, topic: 'updates', source: 'owner' },
    ]);
    await em.execute(migration.down);
    expect(await em.execute('select count(*)::int as n from contacts_consent')).toEqual([{ n: 5 }]);
    await em.execute('delete from contacts_consent');
    await em.execute(migration.up);
  });
});

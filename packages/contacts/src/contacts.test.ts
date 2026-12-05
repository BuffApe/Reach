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
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  AddressEntity,
  ConsentEntity,
  ContactEntity,
  EventEntity,
  EventSourceEntity,
  ImportJobEntity,
  ImportRowEntity,
  MergeEntity,
  TagEntity,
  TopicEntity,
} from './entity.ts';
import { deleteContacts, exportContacts } from './privacy.ts';
import extension from './server.ts';
import { StripeConnectionEntity } from './stripe-entity.ts';
import { identity, seedMembers } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';

// This package tests its own small product, independent of the sample product's settings.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

const OWNER = member.id;
const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const OTHER_ACCOUNT = '01928c6e-0000-7000-8000-00000000ffff';

/** The workspace as BuffCore holds it: an owner, a teammate and a watcher. */
const members = [
  { userId: OWNER, role: 'owner' },
  { userId: SAM, role: 'teammate' },
  { userId: WES, role: 'watcher' },
];

const as = (id: string) => ({ ...member, id });

describe('contacts', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, members);
  });
  afterAll(async () => t?.close());

  const call = (
    method: 'GET' | 'POST' | 'DELETE',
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
  const base = '/v1/ext/contacts';
  const upsert = (body: object, who: object | null = member) =>
    call('POST', `${base}/people`, who, body);
  const added = async (body: object) => {
    const made = await upsert(body);
    expect(made.statusCode, made.body).toBe(200);
    return made.json() as { person: Person; created: boolean };
  };
  const read = (id: string, who: object = member) => call('GET', `${base}/people/${id}`, who);
  const merge = (id: string, otherId: string, who: object = member) =>
    call('POST', `${base}/people/${id}/merge`, who, { otherId });
  const undo = (mergeId: string, who: object = member) =>
    call('POST', `${base}/merges/${mergeId}/undo`, who, {});
  const list = async (query: string, who: object = member) =>
    (await call('GET', `${base}/people?${query}`, who)).json() as {
      items: { id: string; name: string; email: string | null; tags: string[] }[];
      nextCursor: string | null;
      total: number;
    };
  const names = async (query: string) => (await list(query)).items.map((item) => item.name).sort();
  const values = (person: Person) => person.addresses.map((a) => a.value);

  interface Person {
    id: string;
    name: string;
    addresses: { id: string; channel: string; value: string; primary: boolean }[];
    tags: string[];
    origin: { source: string; detail: string; at: string };
    zone: { name: string; from: string };
  }

  it('round-trips its migrations: up, down, up', async () => {
    const set = t.app.migrationSets().find(({ module }) => module === 'contacts');
    expect(set).toBeDefined();
    if (!set) throw new Error('Missing extension migration');
    const em = t.app.orm.em.fork();
    const down = await revertModule(em, set);
    expect(down.length).toBeGreaterThan(0);
    for (const table of [
      'contacts_contact',
      'contacts_address',
      'contacts_tag',
      'contacts_merge',
      'contacts_consent',
      'contacts_topic',
      'contacts_import_job',
      'contacts_import_row',
      'contacts_event_source',
      'contacts_event',
    ]) {
      expect(await em.execute('select to_regclass(?) as name', [table])).toEqual([{ name: null }]);
    }
    expect(await migrateUp(em, [set])).toEqual(down.reverse());
    // C-135: what an event carried is kept small, whatever writes it.
    expect(
      await em.execute(`select conname from pg_constraint where conname = ?`, [
        'contacts_event_props_size_check',
      ]),
    ).toHaveLength(1);
  });

  it('makes the columns its entities describe, each as null or not null as they say', async () => {
    const em = t.app.orm.em.fork();
    for (const [entity, table] of [
      [ContactEntity, 'contacts_contact'],
      [AddressEntity, 'contacts_address'],
      [TagEntity, 'contacts_tag'],
      [MergeEntity, 'contacts_merge'],
      [ConsentEntity, 'contacts_consent'],
      [TopicEntity, 'contacts_topic'],
      [ImportJobEntity, 'contacts_import_job'],
      [ImportRowEntity, 'contacts_import_row'],
      [EventSourceEntity, 'contacts_event_source'],
      [EventEntity, 'contacts_event'],
      // C-136: the last event read and the last payment are kept with her connection.
      [StripeConnectionEntity, 'contacts_stripe_connection'],
    ] as const) {
      const described = t.app.orm
        .getMetadata()
        .get(entity as never)
        .props.map((prop) => [prop.fieldNames[0], Boolean(prop.nullable)])
        .sort();
      const made = (
        await em.execute<{ column_name: string; is_nullable: string }[]>(
          'select column_name, is_nullable from information_schema.columns where table_name = ?',
          [table],
        )
      )
        .map((column) => [column.column_name, column.is_nullable === 'YES'])
        .sort();
      expect(made, table).toEqual(described);
    }
  });

  it('offers a find, an upsert, a tag, an update, an audience, a send check, a link, the topics, an answer about consent, a suggested kind, the kinds and a Stripe month by key, asks no one, and calls only Stripe', () => {
    const keys = [
      'contacts.find',
      'contacts.upsert',
      'contacts.add_tag',
      'contacts.update_person',
      'contacts.audience',
      'contacts.can_send',
      'contacts.preference_link',
      'contacts.get_topics',
      'contacts.record_consent',
      'contacts.is_not_spam',
      'contacts.mark_not_spam',
      'contacts.suggest_kind',
      'contacts.get_kinds',
      'contacts.has_sign_ups',
      'contacts.event_facts',
      'contacts.get_stripe_numbers',
      // Her waitlist records who joined, so her flows start (C-136).
      'contacts.record_start',
    ];
    expect(extension.extension?.offers).toEqual(keys);
    for (const key of keys) expect(offered(t.app, key)).toBe(true);
    // Her own Stripe account (C-110): sign-in at connect.stripe.com, her customers' names and emails from the API, and a month's charge totals for the investor update (C-036).
    expect(extension.extension?.hosts).toEqual(['connect.stripe.com', 'api.stripe.com']);
    expect(extension.extension?.places).toEqual([
      expect.objectContaining({
        host: 'api.stripe.com',
        fields: [
          "customer's name",
          "customer's email",
          'captured charge totals and Stripe customer IDs',
          "payments' amounts and plans, and the trials and subscriptions that end",
        ],
      }),
    ]);
    expect(extension.extension?.reads).toEqual(['contact']);
  });

  it('adds a person with their addresses, tags and where they came from', async () => {
    const { person, created } = await added({
      name: 'Priya Nair',
      email: ' Priya.Nair@Example.com ',
      phone: '+1 415 555 0114',
      tags: ['Beta User', 'beta user'],
      origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00Z' },
    });
    expect(created).toBe(true);
    expect(person).toMatchObject({
      name: 'Priya Nair',
      tags: ['beta user'],
      origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00.000Z' },
    });
    expect(
      person.addresses.map(({ channel, value, primary }) => [channel, value, primary]),
    ).toEqual([
      ['email', 'priya.nair@example.com', true],
      ['phone', '+1 415 555 0114', true],
    ]);
  });

  it('knows where a time zone came from (Q8): the file, the area code, or the business', async () => {
    const guessed = (await list('q=priya')).items[0];
    expect((await read(guessed?.id ?? '')).json().person.zone).toEqual({
      name: 'America/Los_Angeles',
      from: 'area-code',
    });
    // An audience row says the same (C-013), and that nobody has said yes to email yet.
    expect(guessed).toMatchObject({
      zone: { name: 'America/Los_Angeles', from: 'area-code' },
      heard: null,
    });
    const said = await added({ name: 'Zed Said', email: 'said@example.com', tags: ['paying'] });
    await call('POST', `${base}/people/${said.person.id}/consent`, member, {
      channel: 'email',
      state: 'agreed',
      source: 'import',
      evidence: 'beta-users.csv',
    });
    expect((await list('q=zed%20said')).items[0]).toMatchObject({
      heard: { source: 'import', evidence: 'beta-users.csv', at: expect.any(String) },
    });
    const file = await added({
      email: 'hana@example.com',
      phone: '+1 415 555 0100',
      zone: 'Europe/London',
    });
    expect(file.person.zone).toEqual({ name: 'Europe/London', from: 'file' });
    const business = await added({ email: 'lena@example.com' });
    expect(business.person.zone).toEqual({ name: 'America/New_York', from: 'business' });
    // A zone that is not one, and a number with no area code to guess from, count for nothing.
    const neither = await added({
      email: 'omar@example.com',
      phone: '+44 20 7946 0958',
      zone: 'Mars/Base',
    });
    expect(neither.person.zone).toEqual({ name: 'America/New_York', from: 'business' });
    // What is learned later is kept only when it is worth more than what was there.
    const better = await added({ email: 'lena@example.com', phone: '(305) 555-0160' });
    expect(better.created).toBe(false);
    expect(better.person.zone).toEqual({ name: 'America/New_York', from: 'area-code' });
    const worse = await added({ email: 'lena@example.com', zone: 'nowhere' });
    expect(worse.person.zone.from).toBe('area-code');
    const best = await added({ email: 'lena@example.com', zone: 'America/Chicago' });
    expect(best.person.zone).toEqual({ name: 'America/Chicago', from: 'file' });
  });

  it('adds what is new to the person who holds an address, however it is written', async () => {
    const first = await added({ name: 'Dot Ted', email: 'Dot.Ted+news@gmail.com', tags: ['a'] });
    const again = await added({
      name: 'Someone Else',
      email: 'dotted@gmail.com',
      phone: '(212) 555-0172',
      tags: ['b'],
    });
    expect(again.created).toBe(false);
    expect(again.person.id).toBe(first.person.id);
    // Their name stays; the address they held stays the one updates go to.
    expect(again.person.name).toBe('Dot Ted');
    expect(again.person.tags).toEqual(['a', 'b']);
    expect(again.person.addresses.map(({ value, primary }) => [value, primary])).toEqual([
      ['dot.ted+news@gmail.com', true],
      ['(212) 555-0172', true],
    ]);
    // A person with no name gets the first one that comes.
    const nameless = await added({ email: 'no.name@example.com' });
    expect((await added({ email: 'no.name@example.com', name: 'Noa Name' })).person.name).toBe(
      'Noa Name',
    );
    expect(nameless.person.name).toBe('');
  });

  it('refuses what is not a person, a phone or an email', async () => {
    const none = await upsert({ name: 'Nobody' });
    expect(none.statusCode).toBe(400);
    expect(none.json().messageKey).toBe('contacts.errors.noAddress');
    const phone = await upsert({ phone: '12345' });
    expect(phone.statusCode).toBe(400);
    expect(phone.json().messageKey).toBe('contacts.errors.badPhone');
    expect((await upsert({ email: 'not an email' })).statusCode).toBe(400);
    expect((await upsert({ email: 'x@example.com', tags: [' '] })).statusCode).toBe(400);
  });

  it('lists people a page at a time, searched by name or address and by tag, with how many match', async () => {
    for (const [name, email, tags] of [
      ['Page One', 'page1@example.com', ['paying']],
      ['Page Two', 'two@page.example', []],
      ['Page Three', 'three@example.com', ['paying']],
    ] as const) {
      await added({ name, email, tags });
    }
    const first = await list('q=page&limit=2');
    expect(first.items).toHaveLength(2);
    expect(first.total).toBe(3);
    expect(first.nextCursor).not.toBeNull();
    const second = await list(`q=page&limit=2&cursor=${first.nextCursor}`);
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    expect(new Set([...first.items, ...second.items].map((item) => item.id)).size).toBe(3);
    // A name and an address are both searched, in any case, and `%` means itself.
    expect(await names('q=PAGE%20TWO')).toEqual(['Page Two']);
    expect(await names('q=three@')).toEqual(['Page Three']);
    expect(await names('q=%25')).toEqual([]);
    expect(await names('q=page&tag=paying')).toEqual(['Page One', 'Page Three']);
    expect((await list('q=page&tag=paying')).total).toBe(2);
    const row = (await list('q=page1')).items[0];
    expect(row).toMatchObject({ name: 'Page One', email: 'page1@example.com', tags: ['paying'] });
  });

  it('counts the people and names the tags in use', async () => {
    const summary = (await call('GET', `${base}/summary`)).json();
    expect(summary.total).toBe((await list('limit=100')).total);
    expect(summary.tags).toEqual(['a', 'b', 'beta user', 'paying']);
  });

  it('finds a person by id, email or phone, and answers nothing for nobody', async () => {
    const priya = (await list('q=priya')).items[0];
    const find = async (query: string) => (await call('GET', `${base}/find?${query}`)).json();
    const byId = await find(`id=${priya?.id}`);
    expect(byId).toEqual({
      id: priya?.id,
      name: 'Priya Nair',
      email: 'priya.nair@example.com',
      phone: '+1 415 555 0114',
      tags: ['beta user'],
      // Nobody has sorted Priya yet, so they are New (C-115).
      kind: null,
      // Where they are, and where that came from: the gate holds a late send by it (C-061).
      zone: {
        name: expect.any(String),
        from: expect.stringMatching(/^(file|area-code|business)$/),
      },
      // Not someone who was forgotten (C-042).
      forgotten: false,
    });
    expect(await find('email=PRIYA.NAIR@example.com')).toEqual(byId);
    expect(await find('phone=415-555-0114')).toEqual(byId);
    expect(await find('email=dotted@gmail.com')).toMatchObject({ name: 'Dot Ted' });
    const nobody = {
      id: null,
      name: null,
      email: null,
      phone: null,
      tags: [],
      kind: null,
      zone: null,
      forgotten: false,
    };
    expect(await find('email=nobody@example.com')).toEqual(nobody);
    expect(await find('phone=12345')).toEqual(nobody);
    expect(await find(`id=${uuidv7()}`)).toEqual(nobody);
    const none = await call('GET', `${base}/find`);
    expect(none.statusCode).toBe(400);
    expect(none.json().messageKey).toBe('contacts.errors.findWhat');
  });

  it('tags and untags a person, in lower case, and a tag twice is one', async () => {
    const { person } = await added({ name: 'Tag Me', email: 'tagme@example.com' });
    const tag = (value: string) =>
      call('POST', `${base}/people/${person.id}/tags`, member, { tag: value });
    expect((await tag(' VIP ')).json().person.tags).toEqual(['vip']);
    expect((await tag('vip')).json().person.tags).toEqual(['vip']);
    expect((await tag('beta user')).json().person.tags).toEqual(['beta user', 'vip']);
    const removed = await call(
      'DELETE',
      `${base}/people/${person.id}/tags/${encodeURIComponent('beta user')}`,
    );
    expect(removed.json().person.tags).toEqual(['vip']);
    const missing = await call('DELETE', `${base}/people/${person.id}/tags/nope`);
    expect(missing.json().person.tags).toEqual(['vip']);
    expect((await tag('')).statusCode).toBe(400);
    expect(
      (await call('POST', `${base}/people/${uuidv7()}/tags`, member, { tag: 'x' })).statusCode,
    ).toBe(404);
  });

  it('shows one person with a record that may be the same, and says when nobody is there', async () => {
    const one = await added({ name: 'Cy Dunn', email: 'cy@example.com', phone: '+1 212 555 0199' });
    const two = await added({ name: 'Cy D.', email: 'cyd@example.org' });
    expect((await read(one.person.id)).json()).toMatchObject({ mergeWith: null, undo: null });
    // A record that brings the first one's phone and the second one's email joins one of them: they now share an address.
    const joined = await added({ email: 'cyd@example.org', phone: '212-555-0199' });
    expect(joined.created).toBe(false);
    expect([one.person.id, two.person.id]).toContain(joined.person.id);
    const duplicates = (await call('GET', `${base}/duplicates`)).json().items as {
      first: { id: string };
      second: { id: string };
      by: string;
    }[];
    const pair = duplicates.find((p) => [p.first.id, p.second.id].includes(one.person.id));
    expect(pair).toBeDefined();
    expect([pair?.first.id, pair?.second.id].sort()).toEqual([one.person.id, two.person.id].sort());
    expect(['email', 'phone']).toContain(pair?.by);
    const hint = (await read(one.person.id)).json().mergeWith;
    expect(hint).toMatchObject({ id: two.person.id, name: 'Cy D.', email: 'cyd@example.org' });
    expect((await read(two.person.id)).json().mergeWith).toMatchObject({
      id: one.person.id,
      name: 'Cy Dunn',
      phone: '+1 212 555 0199',
    });
    expect((await read(uuidv7())).statusCode).toBe(404);
  });

  it('merges two people, keeps both histories, and undoes it within the window', async () => {
    const ana = (await added({ name: 'Ana Ruiz', email: 'ana@example.com', tags: ['beta user'] }))
      .person;
    const other = (
      await added({
        name: 'A. Ruiz',
        email: 'aruiz@example.net',
        phone: '+1 718 555 0160',
        tags: ['paying'],
      })
    ).person;
    expect(ana.zone.from).toBe('business');
    const merged = await merge(ana.id, other.id);
    expect(merged.statusCode, merged.body).toBe(200);
    const kept = merged.json().person as Person;
    // Both addresses and both tags are on one person; updates still go to Ana's email, and the phone is
    // her only one.
    expect(kept.addresses.map(({ value, primary }) => [value, primary])).toEqual([
      ['ana@example.com', true],
      ['aruiz@example.net', false],
      ['+1 718 555 0160', true],
    ]);
    expect(kept.tags).toEqual(['beta user', 'paying']);
    expect(kept.zone).toEqual({ name: 'America/New_York', from: 'area-code' });
    // The merged record stays as history, and answers as the person it became.
    expect(await names('q=ruiz')).toEqual(['Ana Ruiz']);
    expect((await read(other.id)).json().person.id).toBe(ana.id);
    const found = (await call('GET', `${base}/find?email=aruiz@example.net`)).json();
    expect(found).toMatchObject({ id: ana.id, name: 'Ana Ruiz', email: 'ana@example.com' });
    const hints = (await read(ana.id)).json();
    // It says who was merged in, by the email that record had, so a screen can say so again.
    expect(hints.undo).toMatchObject({
      mergeId: merged.json().merge.mergeId,
      other: { name: 'A. Ruiz', email: 'aruiz@example.net' },
    });
    expect(Date.parse(hints.undo.until) - Date.now()).toBeGreaterThan(9 * 60_000);
    const em = t.app.orm.em.fork();
    expect((await em.findOneOrFail(ContactEntity, { id: other.id })).mergedIntoId).toBe(ana.id);
    expect(await em.count(TagEntity, { contactId: other.id })).toBe(1);

    const undone = await undo(merged.json().merge.mergeId);
    expect(undone.statusCode, undone.body).toBe(200);
    expect(undone.json().person).toMatchObject({ tags: ['beta user'], zone: ana.zone });
    expect(values(undone.json().person)).toEqual(['ana@example.com']);
    const back = (await read(other.id)).json();
    expect(back.person).toMatchObject({ id: other.id, tags: ['paying'] });
    expect(
      back.person.addresses.map(({ value, primary }: { value: string; primary: boolean }) => [
        value,
        primary,
      ]),
    ).toEqual([
      ['aruiz@example.net', true],
      ['+1 718 555 0160', true],
    ]);
    expect(await names('q=ruiz')).toEqual(['A. Ruiz', 'Ana Ruiz']);
    expect((await read(ana.id)).json().undo).toBeNull();
    const twice = await undo(merged.json().merge.mergeId);
    expect(twice.statusCode).toBe(409);
    expect(twice.json().messageKey).toBe('contacts.errors.alreadyUndone');
  });

  it('merges two records that share an address once, and then there are no duplicates', async () => {
    const [first, second] = (await list('q=cy')).items.filter((i) => i.name.startsWith('Cy'));
    expect(first && second).toBeTruthy();
    const merged = await merge(first?.id ?? '', second?.id ?? '');
    expect(merged.statusCode, merged.body).toBe(200);
    const person = merged.json().person as Person;
    const shared = person.addresses.map((a) => a.value).sort();
    expect(new Set(shared).size).toBe(shared.length);
    expect(shared).toHaveLength(3);
    // Whichever record was merged in, the email it had is found, moved or left with it.
    expect((await read(person.id)).json().undo.other.email).toMatch(/@/);
    const left = (await call('GET', `${base}/duplicates`)).json().items;
    expect(left.some((p: { first: { id: string } }) => p.first.id === person.id)).toBe(false);
  });

  it('takes the name and the better zone of a phone-only person merged in, and gives them back on undo', async () => {
    const mail = (await added({ email: 'nameless@example.com' })).person;
    const phone = (await added({ name: 'Pho Ne', phone: '+1 303 555 0123' })).person;
    // A person with only a phone has no email to list them by.
    expect((await list('q=Pho%20Ne')).items[0]).toMatchObject({ name: 'Pho Ne', email: null });
    const merged = await merge(mail.id, phone.id);
    expect(merged.json().person).toMatchObject({
      name: 'Pho Ne',
      tags: [],
      zone: { name: 'America/Denver', from: 'area-code' },
    });
    const hint = (await read(mail.id)).json().undo;
    expect(hint.other).toEqual({ name: 'Pho Ne', email: null });
    const undone = await undo(merged.json().merge.mergeId);
    expect(undone.json().person).toMatchObject({ name: '', zone: mail.zone });
    expect((await read(phone.id)).json().person.id).toBe(phone.id);
  });

  it('merges in a record whose only address the kept person already holds', async () => {
    const em = t.app.orm.em.fork();
    const make = (name: string) => {
      const contact = em.create(ContactEntity, {
        accountId: MINIMAL.account.id,
        fullName: name,
        originSource: 'signup',
        originDetail: '',
        originAt: new Date(),
        zone: 'America/New_York',
        zoneFrom: 'business',
        mergedIntoId: null,
        createdAt: new Date(),
      });
      em.create(AddressEntity, {
        accountId: MINIMAL.account.id,
        contactId: contact.id,
        channel: 'email',
        addressText: 'same@example.com',
        normalAddress: 'same@example.com',
        isPrimary: true,
        createdAt: new Date(),
      });
      return contact;
    };
    const [kept, other] = [make('Same One'), make('Same Two')];
    await em.flush();
    const merged = await merge(kept.id, other.id);
    expect(merged.statusCode, merged.body).toBe(200);
    expect(values(merged.json().person)).toEqual(['same@example.com']);
    // Nothing moved, yet the record that was merged in is still named by the email it holds.
    expect((await read(kept.id)).json().undo.other).toEqual({
      name: 'Same Two',
      email: 'same@example.com',
    });
    expect((await undo(merged.json().merge.mergeId)).statusCode).toBe(200);
    expect(await names('q=same%40example')).toEqual(['Same One', 'Same Two']);
  });

  it('refuses a merge of a person with themselves, of nobody, and of another workspace', async () => {
    const one = (await added({ email: 'solo@example.com' })).person;
    const same = await merge(one.id, one.id);
    expect(same.statusCode).toBe(400);
    expect(same.json().messageKey).toBe('contacts.errors.samePerson');
    expect((await merge(one.id, uuidv7())).statusCode).toBe(404);
    expect((await merge(uuidv7(), one.id)).statusCode).toBe(404);
    const em = t.app.orm.em.fork();
    const elsewhere = em.create(ContactEntity, {
      accountId: OTHER_ACCOUNT,
      fullName: 'Elsewhere',
      originSource: 'signup',
      originDetail: '',
      originAt: new Date(),
      zone: 'America/New_York',
      zoneFrom: 'business',
      mergedIntoId: null,
      createdAt: new Date(),
    });
    em.create(AddressEntity, {
      accountId: OTHER_ACCOUNT,
      contactId: elsewhere.id,
      channel: 'email',
      addressText: 'solo@example.com',
      normalAddress: 'solo@example.com',
      isPrimary: true,
      createdAt: new Date(),
    });
    await em.flush();
    expect((await merge(one.id, elsewhere.id)).statusCode).toBe(404);
    expect((await read(elsewhere.id)).statusCode).toBe(404);
    expect((await list('limit=100')).items.map((i) => i.id)).not.toContain(elsewhere.id);
    // The same address in another workspace is not this workspace's duplicate.
    expect(
      (await call('GET', `${base}/duplicates`))
        .json()
        .items.flatMap((p: { first: { id: string }; second: { id: string } }) => [
          p.first.id,
          p.second.id,
        ]),
    ).not.toContain(elsewhere.id);
    expect((await call('GET', `${base}/find?email=solo@example.com`)).json().id).toBe(one.id);
  });

  it('stops an undo that is late, or whose kept person was merged away since', async () => {
    const [a, b, c] = await Promise.all(
      ['late-a', 'late-b', 'late-c'].map(
        async (name) => (await added({ email: `${name}@example.com` })).person,
      ),
    );
    const first = (await merge(a?.id ?? '', b?.id ?? '')).json().merge.mergeId;
    // Someone merges the kept person into another: the first merge can no longer be undone.
    const second = await merge(c?.id ?? '', a?.id ?? '');
    expect(second.statusCode, second.body).toBe(200);
    const blocked = await undo(first);
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().messageKey).toBe('contacts.errors.undoBlocked');
    // Undoing the later one first makes it possible again.
    expect((await undo(second.json().merge.mergeId)).statusCode).toBe(200);
    // Past its ten minutes, it is too late.
    const em = t.app.orm.em.fork();
    await em.nativeUpdate(MergeEntity, { id: first }, { undoUntil: new Date(Date.now() - 1000) });
    const late = await undo(first);
    expect(late.statusCode).toBe(409);
    expect(late.json().messageKey).toBe('contacts.errors.undoLate');
    expect((await undo(uuidv7())).statusCode).toBe(404);
  });

  it('keeps a watcher to reading, and lets a teammate change people (Q9)', async () => {
    const person = (await added({ email: 'roles@example.com' })).person;
    const watcher = as(WES);
    const denied = [
      await upsert({ email: 'w@example.com' }, watcher),
      await call('POST', `${base}/people/${person.id}/tags`, watcher, { tag: 'x' }),
      await call('DELETE', `${base}/people/${person.id}/tags/x`, watcher),
      await merge(person.id, uuidv7(), watcher),
      await undo(uuidv7(), watcher),
    ];
    for (const refused of denied) {
      expect(refused.statusCode).toBe(403);
      expect(refused.json().messageKey).toBe('contacts.errors.watcher');
    }
    for (const reading of [
      await read(person.id, watcher),
      await call('GET', `${base}/people`, watcher),
      await call('GET', `${base}/summary`, watcher),
      await call('GET', `${base}/duplicates`, watcher),
      await call('GET', `${base}/find?id=${person.id}`, watcher),
    ]) {
      expect(reading.statusCode, reading.body).toBe(200);
    }
    expect((await upsert({ email: 'sam@example.com' }, as(SAM))).statusCode).toBe(200);
  });

  it('refuses a caller who is not signed in, an operator, a machine, and a member the host does not list', async () => {
    expect((await call('GET', `${base}/people`, null)).statusCode).toBe(401);
    expect((await call('GET', `${base}/people`, owner)).statusCode).toBe(403);
    const machine = {
      kind: 'client',
      via: 'api-key',
      id: member.id,
      accountIds: member.accountIds,
    };
    expect((await call('GET', `${base}/people`, machine)).statusCode).toBe(403);
    expect((await call('GET', `${base}/people`, as(uuidv7()))).statusCode).toBe(403);
  });

  it('exports and deletes only the requested account through its privacy handlers', async () => {
    const em = t.app.orm.em.fork();
    const theirs = em.create(ContactEntity, {
      accountId: OTHER_ACCOUNT,
      fullName: 'Not Yours',
      originSource: 'signup',
      originDetail: '',
      originAt: new Date(),
      zone: 'America/New_York',
      zoneFrom: 'business',
      mergedIntoId: null,
      createdAt: new Date(),
    });
    em.create(AddressEntity, {
      accountId: OTHER_ACCOUNT,
      contactId: theirs.id,
      channel: 'email',
      addressText: 'private@elsewhere.example',
      normalAddress: 'private@elsewhere.example',
      isPrimary: true,
      createdAt: new Date(),
    });
    em.create(TagEntity, {
      accountId: OTHER_ACCOUNT,
      contactId: theirs.id,
      tag: 'x',
      createdAt: new Date(),
    });
    em.create(MergeEntity, {
      accountId: OTHER_ACCOUNT,
      keptId: theirs.id,
      mergedId: uuidv7(),
      mergedAt: new Date(),
      undoUntil: new Date(),
      undoneAt: null,
      moved: {
        addresses: [],
        tagIds: [],
        kept: { fullName: '', zone: 'UTC', zoneFrom: 'business' },
      },
    });
    const mine = await em.findOneOrFail(ContactEntity, { accountId: MINIMAL.account.id });
    for (const [accountId, contactId] of [
      [OTHER_ACCOUNT, theirs.id],
      [MINIMAL.account.id, mine.id],
    ] as const) {
      em.create(ConsentEntity, {
        accountId,
        contactId,
        channel: 'email',
        state: 'agreed',
        source: 'import',
        evidence: accountId === OTHER_ACCOUNT ? 'secret-file.csv' : 'beta-users.csv',
        at: new Date(),
        createdAt: new Date(),
      });
    }
    await em.flush();

    const people = { accountId: MINIMAL.account.id, userIds: [OWNER], subjects: {} };
    const exported = await exportContacts(t.app.ctx(), people);
    for (const file of ['people', 'addresses', 'tags', 'merges', 'consent'] as const) {
      expect(exported.json[`contacts/${file}.json`].length).toBeGreaterThan(0);
    }
    expect(JSON.stringify(exported)).not.toContain('Not Yours');
    expect(JSON.stringify(exported)).not.toContain('private@elsewhere.example');
    expect(JSON.stringify(exported)).not.toContain('secret-file.csv');

    await deleteContacts(t.app.ctx(), { ...people, anonymousId: 'anon' });
    const after = await exportContacts(t.app.ctx(), people);
    expect(Object.values(after.json).every((rows) => rows.length === 0)).toBe(true);
    const left = t.app.orm.em.fork();
    // This test's rows, and the person an earlier test made there (with their address).
    expect(await left.count(ContactEntity, { accountId: OTHER_ACCOUNT })).toBe(2);
    expect(await left.count(AddressEntity, { accountId: OTHER_ACCOUNT })).toBe(2);
    expect(await left.count(ContactEntity, { id: theirs.id })).toBe(1);
    expect(await left.count(TagEntity, { accountId: OTHER_ACCOUNT })).toBe(1);
    expect(await left.count(MergeEntity, { accountId: OTHER_ACCOUNT })).toBe(1);
    expect(await left.count(ConsentEntity, { accountId: OTHER_ACCOUNT })).toBe(1);
    expect(await left.count(ConsentEntity, { accountId: MINIMAL.account.id })).toBe(0);
    expect(await left.count(ContactEntity, { accountId: MINIMAL.account.id })).toBe(0);
  });
});

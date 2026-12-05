// @vitest-environment node
// Her product's events (C-009): the key she makes, the signed ingest, who each event adds or stops, and
// what BuffCore's events carry onward. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EventTaken } from './event-hook.ts';
import { channelsFor } from './import-consent.ts';
import { deleteContacts, exportContacts } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';
import { EVENT_TAKEN } from './vocabulary.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    contacts: STRIPE_GRANT,
    listener: { package: 'listener-extension', reads: [], hosts: [] },
  },
});

/** What the stand-in listener was handed, in order. */
const heard: EventTaken[] = [];
/** A stand-in for a package that answers `contacts.event_taken` (as `flows` does): it keeps what it is handed. */
const listener = defineExtension({
  key: 'listener',
  description: 'A stand-in for a package that answers the hook point of every event received.',
  requires: { buffcore: '0.8.16' },
  reads: [],
  hosts: [],
  contributes: [
    {
      to: EVENT_TAKEN,
      answer: async (_ctx: unknown, event: EventTaken) => {
        heard.push(event);
      },
    },
  ],
});

const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';

const members = [
  { userId: member.id, role: 'owner' },
  { userId: SAM, role: 'teammate' },
  { userId: WES, role: 'watcher' },
];

interface Said {
  channel: string;
  state: string;
  source: string | null;
  evidence: string | null;
}
interface Listed {
  id: string;
  name: string;
  who: string | null;
  said: Record<string, string> | null;
  test: boolean;
  at: string;
  email: string | null;
  properties: Record<string, string | number | boolean>;
}

describe("her product's events", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension, listener],
    });
    await seedMembers(t, members);
  });
  afterAll(async () => t?.close());

  const base = '/v1/ext/contacts';
  const as = (id: string) => ({ ...member, id });
  const call = (method: 'GET' | 'POST' | 'DELETE', url: string, who: object, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  /** Her product, with no sign-in: only its key. */
  const send = (payload: object) =>
    t.server.inject({ method: 'POST', url: `${base}/events`, payload });
  const makeKey = async (name = 'Lumen Notes app') => {
    const made = await call('POST', `${base}/events/source`, member, { name });
    expect(made.statusCode, made.body).toBe(200);
    return made.json() as { source: { id: string; name: string; hint: string }; key: string };
  };
  const listed = async () =>
    (await call('GET', `${base}/events`, member)).json() as {
      source: { name: string; hint: string } | null;
      events: Listed[];
    };
  const signUpsConnected = async () => {
    const read = await call('GET', `${base}/events/sign-ups`, member);
    expect(read.statusCode, read.body).toBe(200);
    return read.json() as { connected: boolean };
  };
  const signup = (key: string, email: string, over: object = {}) =>
    send({
      key,
      name: 'signed_up',
      person: { email, name: 'Priya Nair' },
      consent: { email: 'agreed' },
      ...over,
    });
  const person = async (email: string) => {
    const found = (
      (await call('GET', `${base}/find?email=${encodeURIComponent(email)}`, member)).json() as {
        id: string | null;
      }
    ).id;
    expect(found, email).toBeTruthy();
    const read = await call('GET', `${base}/people/${found}`, member);
    return (
      read.json() as {
        person: {
          id: string;
          name: string;
          zone: { name: string; from: string };
          origin: { source: string; detail: string };
          consent: Said[];
        };
      }
    ).person;
  };
  const said = async (email: string, channel = 'email') =>
    (await person(email)).consent.find((row) => row.channel === channel);
  const carried = async () =>
    t.app.orm.em
      .fork()
      .execute<{ name: string; props: Record<string, unknown>; subject_id: string }[]>(
        `select name, props, subject_id from events where name = 'contacts.event_received' order by at asc, id asc`,
      );

  let key = '';

  it('has no key until she makes one, and the events screen says so', async () => {
    // It says the business's own zone too, the last a person's time falls back to (C-138).
    expect(await listed()).toEqual({ source: null, events: [], zone: 'America/New_York' });
    expect(await signUpsConnected()).toEqual({ connected: false });
    const early = await call('POST', `${base}/events/test`, member, {});
    expect(early.statusCode).toBe(409);
    expect((await send({ key: 'rn_nothing', name: 'signed_up', person: {} })).statusCode).toBe(401);
  });

  it('makes the key once: it is shown whole in the answer, and only its end is kept', async () => {
    const made = await makeKey();
    key = made.key;
    expect(key).toMatch(/^rn_[0-9a-f]{48}$/);
    expect(made.source).toMatchObject({ name: 'Lumen Notes app', hint: key.slice(-4) });
    const again = await listed();
    expect(again.source).toMatchObject({ name: 'Lumen Notes app', hint: key.slice(-4) });
    // Nothing of the key itself comes back, and a second key waits until the first is stopped.
    expect(JSON.stringify(again)).not.toContain(key);
    const second = await call('POST', `${base}/events/source`, member, { name: 'Another' });
    expect(second.statusCode).toBe(409);
    const rows = await t.app.orm.em
      .fork()
      .execute<{ key_hash: string }[]>('select key_hash from contacts_event_source');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.key_hash).not.toContain(key);
  });

  it('lets an owner or a teammate make a key and send a test, and a watcher only read', async () => {
    const watcher = await call('POST', `${base}/events/test`, as(WES), {});
    expect(watcher.statusCode).toBe(403);
    expect((await call('POST', `${base}/events/source`, as(WES), { name: 'x' })).statusCode).toBe(
      403,
    );
    expect((await call('DELETE', `${base}/events/source`, as(WES))).statusCode).toBe(403);
    expect((await call('GET', `${base}/events`, as(WES))).statusCode).toBe(200);
    const test = await call('POST', `${base}/events/test`, as(SAM), {});
    expect(test.statusCode, test.body).toBe(200);
  });

  it('sends a test that is about nobody: it adds no one, writes no answer and starts nothing', async () => {
    const before = await carried();
    const test = await call('POST', `${base}/events/test`, member, {});
    const { event } = test.json() as { event: Listed };
    expect(event).toMatchObject({
      name: 'test_event',
      who: null,
      said: { email: 'agreed' },
      test: true,
    });
    expect(await carried()).toEqual(before);
    const people = await call('GET', `${base}/people`, member);
    expect((people.json() as { total: number }).total).toBe(0);
    const row = (await listed()).events[0];
    expect(row).toMatchObject({ name: 'test_event', test: true, who: null });
    expect(await signUpsConnected()).toEqual({ connected: false });
  });

  it('refuses a key that is wrong, and answers every wrong key alike', async () => {
    // One character off, whatever the last one is.
    const wrong = await signup(
      `${key.slice(0, -1)}${key.endsWith('0') ? '1' : '0'}`,
      'a@example.com',
    );
    const unknown = await signup('rn_made_up_key_that_is_nothing', 'a@example.com');
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual({ ...unknown.json(), requestId: wrong.json().requestId });
    expect((await call('GET', `${base}/people`, member)).json()).toMatchObject({ total: 0 });
  });

  it('adds a person from a sign-up with the event named as where we heard it, and the zone it sent first', async () => {
    const got = await signup(key, 'Priya.Nair@Example.com', {
      person: {
        email: 'Priya.Nair@Example.com',
        name: 'Priya Nair',
        phone: '+1 415 555 0114',
        zone: 'America/Chicago',
      },
      at: '2026-11-14T15:05:00Z',
      properties: { plan: 'free', seats: 3, trial: true },
    });
    expect(got.statusCode, got.body).toBe(200);
    const event = got.json();
    expect(event).toMatchObject({ created: true });
    // What it carried goes with it (C-135), for a flow's email to fill from.
    expect(heard.find((answer) => answer.eventId === event.id)).toMatchObject({
      name: 'signed_up',
      personId: event.personId,
      created: true,
      properties: { plan: 'free', seats: 3, trial: true },
    });
    const row = (await listed()).events.find((one) => one.id === event.id);
    expect(row).toMatchObject({
      email: 'priya.nair@example.com',
      properties: { plan: 'free', seats: 3, trial: true },
    });
    expect(await signUpsConnected()).toEqual({ connected: true });
    const priya = await person('priya.nair@example.com');
    expect(priya).toMatchObject({
      name: 'Priya Nair',
      zone: { name: 'America/Chicago', from: 'file' },
      origin: { source: 'events', detail: 'Lumen Notes app' },
    });
    expect(await said('priya.nair@example.com')).toMatchObject({
      state: 'agreed',
      source: 'event',
      evidence: 'signed_up',
    });
    // Texts: nothing was said, so nothing is a yes.
    expect(await said('priya.nair@example.com', 'text')).toMatchObject({ state: 'unknown' });
  });

  it('matches the person it already has, by either address, and adds what is new', async () => {
    await call('POST', `${base}/people`, member, {
      name: 'Marcus Bell',
      email: 'marcus.bell@example.com',
      tags: ['beta user'],
    });
    const got = await send({
      key,
      name: 'order_paid',
      person: { phone: '+1 305 555 0160', email: 'MARCUS.BELL@example.com' },
      properties: { amount: 1900 },
    });
    expect(got.statusCode, got.body).toBe(200);
    const event = got.json();
    expect(event).toMatchObject({ created: false });
    expect(heard.find((answer) => answer.eventId === event.id)).toMatchObject({
      name: 'order_paid',
      personId: event.personId,
      created: false,
    });
    const found = await call('GET', `${base}/find?email=marcus.bell@example.com`, member);
    expect(found.json()).toMatchObject({ name: 'Marcus Bell', phone: '+1 305 555 0160' });
    expect((await call('GET', `${base}/people`, member)).json()).toMatchObject({ total: 2 });
    // It said nothing about consent: nothing was written for him.
    expect(await said('marcus.bell@example.com')).toMatchObject({ state: 'unknown' });
  });

  it('keeps a new person whose sign-up says nothing, and does not email them', async () => {
    const got = await send({
      key,
      name: 'signed_up',
      person: { email: 'omar.haddad@example.com', name: 'Omar Haddad' },
    });
    expect(got.json()).toMatchObject({ created: true });
    expect(await said('omar.haddad@example.com')).toMatchObject({ state: 'unknown' });
    const sendable = await call('GET', `${base}/people?channel=email&limit=100`, member);
    const emails = (sendable.json() as { items: { email: string }[] }).items.map((p) => p.email);
    expect(emails).toEqual(['priya.nair@example.com']);
    // "Unknown" said out loud is the same: no answer, never a yes.
    await send({
      key,
      name: 'signed_up',
      person: { email: 'omar.haddad@example.com' },
      consent: { email: 'unknown', text: 'unknown' },
    });
    expect(await said('omar.haddad@example.com')).toMatchObject({ state: 'unknown' });
  });

  it('counts a stop on every channel, and nothing an event says later turns it back into a yes', async () => {
    await signup(key, 'hana.okafor@example.com', {
      person: { email: 'hana.okafor@example.com', name: 'Hana Okafor', zone: 'Europe/London' },
      consent: { email: 'unknown', text: 'not-agreed' },
    });
    expect(await said('hana.okafor@example.com', 'text')).toMatchObject({ state: 'not-agreed' });
    const stop = await send({
      key,
      name: 'email_off',
      person: { email: 'hana.okafor@example.com' },
      consent: { email: 'stopped' },
    });
    expect(stop.statusCode, stop.body).toBe(200);
    expect(await said('hana.okafor@example.com')).toMatchObject({
      state: 'stopped',
      source: 'event',
      evidence: 'email_off',
    });
    expect(await said('hana.okafor@example.com', 'text')).toMatchObject({ state: 'stopped' });
    // A later sign-up saying yes, on either channel, changes nothing.
    await signup(key, 'hana.okafor@example.com', {
      person: { email: 'hana.okafor@example.com' },
      consent: { email: 'agreed', text: 'agreed' },
    });
    expect(await said('hana.okafor@example.com')).toMatchObject({ state: 'stopped' });
    expect(await said('hana.okafor@example.com', 'text')).toMatchObject({ state: 'stopped' });
    const sendable = await call('GET', `${base}/people?channel=email&limit=100`, member);
    expect((sendable.json() as { items: { email: string }[] }).items.map((p) => p.email)).toEqual([
      'priya.nair@example.com',
    ]);
    // The stop is in the event's own record, and the event that carried it says so.
    // Only the event that said stop carries that it did.
    expect((await carried()).filter((e) => e.props.stopped === true)).toHaveLength(1);
  });

  it('writes a stop first when one event says several things, and never writes a yes over it', async () => {
    await send({
      key,
      name: 'signed_up',
      person: { email: 'wen.zhao@example.com', name: 'Wen Zhao' },
      consent: { text: 'agreed', email: 'stopped' },
    });
    expect(await said('wen.zhao@example.com')).toMatchObject({ state: 'stopped' });
    expect(await said('wen.zhao@example.com', 'text')).toMatchObject({ state: 'stopped' });
  });

  it('makes a yes into a no, but never a no into a yes', async () => {
    await signup(key, 'tomas.rivera@example.com', {
      person: { email: 'tomas.rivera@example.com' },
      consent: { email: 'agreed' },
    });
    await signup(key, 'tomas.rivera@example.com', {
      person: { email: 'tomas.rivera@example.com' },
      consent: { email: 'not-agreed' },
    });
    expect(await said('tomas.rivera@example.com')).toMatchObject({ state: 'not-agreed' });
    await signup(key, 'tomas.rivera@example.com', {
      person: { email: 'tomas.rivera@example.com' },
      consent: { email: 'agreed' },
    });
    expect(await said('tomas.rivera@example.com')).toMatchObject({ state: 'not-agreed' });
  });

  it('takes only names and short words, numbers and yes or no as properties', async () => {
    const bad = (properties: object) =>
      send({ key, name: 'signed_up', person: { email: 'x@example.com' }, properties });
    for (const properties of [
      { note: 'Priya said she would love an early look at the new editor' },
      { message: 'Pro' },
      { 'Bad Name': 'ok' },
      { nested: { a: 1 } },
      { list: ['a'] },
      Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`p${i}`, i])),
      // C-135: a fact up to 200 characters on one line, and a link only when it is https.
      { plan: 'x'.repeat(201) },
      { plan: '  ' },
      { plan: 'Pro\nplan' },
      { link: 'javascript:alert(1)' },
      { link: 'data:text/html,hi' },
      { link: 'http://example.com/reset' },
      { link: 'ftp://example.com/file' },
      { link: 'https://exa mple.com/%%' },
    ]) {
      expect((await bad(properties)).statusCode, JSON.stringify(properties)).toBe(400);
    }
    const fine = await send({
      key,
      name: 'signed_up',
      person: { email: 'facts@example.com' },
      properties: {
        plan: 'Pro plan',
        order_total: '$24.00',
        reset_link: 'https://app.example.com/reset/abc',
        seats: 3,
      },
    });
    expect(fine.statusCode, fine.body).toBe(200);
    for (const body of [
      { name: 'Signed Up' },
      { name: 'signed up' },
      { name: '9lives' },
      { at: 'yesterday' },
      { person: { email: 'not an email' } },
    ]) {
      const got = await send({
        key,
        name: 'signed_up',
        person: { email: 'y@example.com' },
        ...body,
      });
      expect(got.statusCode, JSON.stringify(body)).toBe(400);
    }
    // Someone with neither address, and a phone that is not one, are refused with a sentence.
    expect(
      (await send({ key, name: 'signed_up', person: { name: 'No Address' } })).statusCode,
    ).toBe(400);
    expect((await send({ key, name: 'signed_up', person: { phone: '12' } })).statusCode).toBe(400);
    expect((await call('GET', `${base}/find?email=x@example.com`, member)).json()).toMatchObject({
      id: null,
    });
  });

  it('never dates an event later than now', async () => {
    const got = await signup(key, 'lena.haugen@example.com', {
      person: { email: 'lena.haugen@example.com' },
      at: '2999-01-01T00:00:00Z',
    });
    expect(got.statusCode).toBe(200);
    const row = (await listed()).events.find((e) => e.who === 'lena.haugen@example.com');
    expect(Date.parse(row?.at ?? '')).toBeLessThanOrEqual(Date.now());
  });

  it('carries each event onward, in the same write, about the person and with the event as its ID', async () => {
    const all = await carried();
    expect(all.length).toBeGreaterThanOrEqual(5);
    const first = all[0];
    expect(first?.props).toMatchObject({ created: true, stopped: false });
    expect(first?.props.source).toBeTruthy();
    const stored = await t.app.orm.em
      .fork()
      .execute<{ id: string; name: string; contact_id: string }[]>(
        'select id, name, contact_id from contacts_event where test = false order by at asc, id asc',
      );
    // Whoever answers `contacts.event_taken` is handed each event with its name, in the same write; a
    // refused event is handed to no one.
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
    expect(heard.map((h) => ({ id: h.eventId, name: h.name, who: h.personId })).sort(byId)).toEqual(
      stored.map((row) => ({ id: row.id, name: row.name, who: row.contact_id })).sort(byId),
    );
    expect(heard.every((h) => h.at instanceof Date && h.accountId)).toBe(true);
    expect(stored.map((row) => row.id)).toContain(first?.props.event);
    expect(first?.subject_id).toBe(stored[0]?.contact_id);
    // A refused event carries nothing and stores nothing.
    const count = (await carried()).length;
    await signup(key, 'z@example.com', { name: 'Not A Name' });
    await send({ key: 'rn_wrong_key_here', name: 'signed_up', person: { email: 'z@example.com' } });
    expect((await carried()).length).toBe(count);
  });

  it('lists the last events, newest first, by who they were about, and at most ten', async () => {
    const rows = (await listed()).events;
    expect(rows).toHaveLength(10);
    const stamps = rows.map((row) => Date.parse(row.at));
    expect(stamps).toEqual([...stamps].sort((a, b) => b - a));
    const names = rows.map((row) => row.who);
    // A person with no name is known by their email; the test is about nobody.
    expect(names).toContain('lena.haugen@example.com');
    expect(rows.every((row) => row.test === (row.who === null))).toBe(true);
    expect(rows.find((row) => row.name === 'email_off')).toMatchObject({
      who: 'Hana Okafor',
      said: { email: 'stopped' },
    });
    // C-135: each says the address it was about and what it carried; a template reads up to 50.
    expect(rows.every((row) => typeof row.properties === 'object')).toBe(true);
    expect(rows.filter((row) => row.test).every((row) => row.email === null)).toBe(true);
    const more = await call('GET', `${base}/events?limit=50`, member);
    expect(more.statusCode).toBe(200);
    expect((more.json() as { events: unknown[] }).events.length).toBeGreaterThan(10);
    expect((await call('GET', `${base}/events?limit=51`, member)).statusCode).toBe(400);
  });

  it('follows a merged person to the one they became', async () => {
    const a = await person('priya.nair@example.com');
    const b = await call('POST', `${base}/people`, member, {
      name: 'P. Nair',
      email: 'pnair@example.net',
    });
    const other = (b.json() as { person: { id: string } }).person.id;
    const merged = await call('POST', `${base}/people/${a.id}/merge`, member, { otherId: other });
    expect(merged.statusCode, merged.body).toBe(200);
    await send({ key, name: 'login', person: { email: 'pnair@example.net' } });
    const row = (await listed()).events.find((e) => e.name === 'login');
    expect(row?.who).toBe('Priya Nair');
  });

  it("exports the key's end and every event, never the key, and deletes them with the account", async () => {
    const em = t.app.orm.em.fork();
    const accountId = (
      await em.execute<{ account_id: string }[]>('select account_id from contacts_event_source')
    )[0]?.account_id as string;
    const ctx = { em, app: t.app } as never;
    const out = await exportContacts(ctx, { accountId } as never);
    const files = out.json as Record<string, unknown[]>;
    expect(files['contacts/event-sources.json']).toEqual([
      expect.objectContaining({ name: 'Lumen Notes app', hint: key.slice(-4), status: 'active' }),
    ]);
    expect(files['contacts/events.json']?.length).toBeGreaterThan(10);
    expect(JSON.stringify(out)).not.toContain(key);
    await deleteContacts(ctx, { accountId } as never);
    await em.flush();
    for (const table of ['contacts_event', 'contacts_event_source']) {
      const left = await em.execute<{ n: number }[]>(`select count(*)::int as n from ${table}`);
      expect(left[0]?.n, table).toBe(0);
    }
  });

  it('stops the key at once, and a new one may be made after', async () => {
    const em = t.app.orm.em.fork();
    await em.execute('delete from contacts_event_source');
    const made = await makeKey('Second app');
    const ok = await signup(made.key, 'ana.ruiz@example.com', {
      person: { email: 'ana.ruiz@example.com' },
    });
    expect(ok.statusCode, ok.body).toBe(200);
    expect(await signUpsConnected()).toEqual({ connected: true });
    const stopped = await call('DELETE', `${base}/events/source`, member);
    expect((stopped.json() as { source: { name: string } }).source.name).toBe('Second app');
    const late = await signup(made.key, 'ana.ruiz@example.com', {
      person: { email: 'ana.ruiz@example.com' },
    });
    expect(late.statusCode).toBe(401);
    expect(await listed()).toEqual({ source: null, events: [], zone: 'America/New_York' });
    expect((await call('DELETE', `${base}/events/source`, member)).json()).toEqual({
      source: null,
    });
    const third = await makeKey('Third app');
    expect(third.source.name).toBe('Third app');
    expect(await signUpsConnected()).toEqual({ connected: false });
    const order = await send({
      key: third.key,
      name: 'order_paid',
      person: { phone: '+1 202 555 0147' },
      consent: {},
    });
    expect(order.statusCode, order.body).toBe(200);
    expect(await signUpsConnected()).toEqual({ connected: false });
    expect((await listed()).events.find((event) => event.id === order.json().id)).toMatchObject({
      who: '+1 202 555 0147',
      said: null,
    });
  });
  it('reports whether a real first-note event has arrived on the active key and who made one', async () => {
    await call('DELETE', `${base}/events/source`, member);
    const url = `${base}/events/facts?name=note_created`;
    expect((await call('GET', url, member)).json()).toEqual({ connected: false, people: [] });
    const { key: eventKey } = await makeKey('First notes');
    try {
      await call('POST', `${base}/events/test`, member, {});
      expect((await call('GET', url, member)).json()).toEqual({ connected: false, people: [] });
      const note = await signup(eventKey, 'note-facts@example.com', { name: 'note_created' });
      expect(note.statusCode, note.body).toBe(200);
      const { personId } = note.json();
      expect((await call('GET', url, as(WES))).json()).toEqual({ connected: true, people: [] });
      const facts = await call('GET', `${url}&ids=${personId},${SAM},${personId}`, member);
      expect(facts.statusCode, facts.body).toBe(200);
      expect(facts.json()).toEqual({ connected: false, people: [personId] });
      expect((await call('GET', `${url}&ids=bad`, member)).statusCode).toBe(400);
      // Any event of hers, by name (C-138: a flow's stop rules), and only after a moment when asked.
      const setup = await signup(eventKey, 'note-facts@example.com', { name: 'setup_done' });
      expect(setup.statusCode, setup.body).toBe(200);
      const asked = (query: string) =>
        call('GET', `${base}/events/facts?name=setup_done&ids=${personId}${query}`, member);
      expect((await asked('')).json().people).toEqual([personId]);
      const before = new Date(Date.now() - 3_600_000).toISOString();
      expect((await asked(`&since=${before}`)).json().people).toEqual([personId]);
      const after = new Date(Date.now() + 3_600_000).toISOString();
      expect((await asked(`&since=${after}`)).json().people).toEqual([]);
      for (const bad of ['Setup Done', '1setup', '']) {
        const refused = await call(
          'GET',
          `${base}/events/facts?name=${encodeURIComponent(bad)}`,
          member,
        );
        expect(refused.statusCode, bad).toBe(400);
      }
    } finally {
      await call('DELETE', `${base}/events/source`, member);
    }
    expect((await call('GET', url, member)).json()).toEqual({ connected: false, people: [] });
  });
});

describe('what an event may write', () => {
  const had = (state: string, channel = 'email') => ({
    email: { state: channel === 'email' ? state : null },
    text: { state: channel === 'text' ? state : null },
  });
  it('writes a text answer for text only, and a stop for every channel not yet stopped', () => {
    expect(channelsFor(undefined, 'agreed', 'text')).toEqual(['text']);
    expect(channelsFor(undefined, 'agreed')).toEqual(['email']);
    expect(channelsFor(undefined, 'stopped', 'text')).toEqual(['email', 'text']);
    expect(channelsFor(had('stopped', 'text') as never, 'stopped')).toEqual(['email']);
    expect(channelsFor(had('stopped', 'text') as never, 'agreed', 'text')).toEqual([]);
  });
});

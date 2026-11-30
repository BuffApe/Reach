// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsentEntity } from './entity.ts';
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
interface Person {
  id: string;
  consent: {
    channel: 'email' | 'text';
    state: State;
    source: string | null;
    evidence: string | null;
    at: string | null;
  }[];
}

describe('consent per channel', () => {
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
  const call = (method: 'GET' | 'POST', url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  let n = 0;
  const add = async (body: object = {}) => {
    n += 1;
    const made = await call('POST', `${base}/people`, member, {
      name: `Person ${n}`,
      email: `person${n}@example.com`,
      ...body,
    });
    expect(made.statusCode, made.body).toBe(200);
    return (made.json() as { person: Person }).person;
  };
  const say = (
    id: string,
    state: 'agreed' | 'not-agreed' | 'stopped',
    channel: 'email' | 'text' = 'email',
    who: object = member,
    evidence = 'beta-users.csv',
  ) =>
    call('POST', `${base}/people/${id}/consent`, who, {
      channel,
      state,
      source: 'import',
      evidence,
    });
  const standing = async (id: string, channel: 'email' | 'text' = 'email') => {
    const answer = await call('GET', `${base}/can-send?id=${id}&channel=${channel}`);
    expect(answer.statusCode, answer.body).toBe(200);
    return answer.json() as { allowed: boolean; state: State };
  };
  const rows = (id: string) => t.app.orm.em.fork().count(ConsentEntity, { contactId: id });
  const sendable = async (channel: 'email' | 'text') =>
    (await call('GET', `${base}/people?limit=100&channel=${channel}`)).json() as {
      items: { id: string; consent: State }[];
      total: number;
    };

  it('treats someone who has not answered as unknown, and never as a yes', async () => {
    const person = await add();
    expect(person.consent).toEqual([
      { channel: 'email', state: 'unknown', source: null, evidence: null, at: null },
      { channel: 'text', state: 'unknown', source: null, evidence: null, at: null },
    ]);
    expect(await standing(person.id)).toEqual({ allowed: false, state: 'unknown' });
    expect(await standing(person.id, 'text')).toEqual({ allowed: false, state: 'unknown' });
    expect((await sendable('email')).total).toBe(0);
    expect((await sendable('email')).items).toEqual([]);
    expect(await standing(uuidv7())).toEqual({ allowed: false, state: 'unknown' });
  });

  it('writes down an answer with where and when, and only that channel agrees', async () => {
    const person = await add();
    const before = Date.now();
    const said = await say(person.id, 'agreed');
    expect(said.statusCode, said.body).toBe(200);
    const [email, text] = (said.json() as { person: Person }).person.consent;
    expect(email).toMatchObject({ state: 'agreed', source: 'import', evidence: 'beta-users.csv' });
    expect(Date.parse(email?.at ?? '')).toBeGreaterThanOrEqual(before - 1000);
    expect(text).toMatchObject({ state: 'unknown', source: null });
    expect(await standing(person.id)).toEqual({ allowed: true, state: 'agreed' });
    expect(await standing(person.id, 'text')).toEqual({ allowed: false, state: 'unknown' });
    const listed = await sendable('email');
    expect(listed.items.map((item) => item.id)).toContain(person.id);
    expect(listed.items.every((item) => item.consent === 'agreed')).toBe(true);
    expect((await sendable('text')).items.map((item) => item.id)).not.toContain(person.id);
  });

  it('keeps every change as a new row and writes nothing for the same answer again', async () => {
    const person = await add();
    await say(person.id, 'agreed');
    await say(person.id, 'agreed', 'email', member, 'another.csv');
    expect(await rows(person.id)).toBe(1);
    await say(person.id, 'not-agreed');
    expect(await rows(person.id)).toBe(2);
    expect(await standing(person.id)).toEqual({ allowed: false, state: 'not-agreed' });
    await say(person.id, 'agreed');
    expect(await rows(person.id)).toBe(3);
    expect(await standing(person.id)).toEqual({ allowed: true, state: 'agreed' });
  });

  it('counts a stop on every channel, at once, and lets nothing undo it', async () => {
    const person = await add();
    await say(person.id, 'agreed');
    await say(person.id, 'agreed', 'text');
    // Said on texts, it stops email too.
    const stopped = await say(person.id, 'stopped', 'text');
    expect(stopped.statusCode, stopped.body).toBe(200);
    expect(await standing(person.id)).toEqual({ allowed: false, state: 'stopped' });
    expect(await standing(person.id, 'text')).toEqual({ allowed: false, state: 'stopped' });
    expect(await rows(person.id)).toBe(4);
    // Neither an import's yes nor the owner's: refused with its sentence, and nothing written.
    const refused = await say(person.id, 'agreed');
    expect(refused.statusCode).toBe(409);
    expect(refused.json().messageKey).toBe('contacts.errors.stopped');
    expect((await say(person.id, 'not-agreed', 'text')).statusCode).toBe(409);
    expect(await rows(person.id)).toBe(4);
    // Another stop changes nothing.
    expect((await say(person.id, 'stopped')).statusCode).toBe(200);
    expect(await rows(person.id)).toBe(4);
    expect((await sendable('email')).items.map((item) => item.id)).not.toContain(person.id);
  });

  it('stops a person who had said nothing on any channel', async () => {
    const person = await add();
    await say(person.id, 'stopped');
    const state = (id: string) => standing(id, 'text');
    expect(await state(person.id)).toEqual({ allowed: false, state: 'stopped' });
  });

  it('lets a stop on either record stand for a merged person, and gives each back their own on undo', async () => {
    const kept = await add();
    const other = await add();
    await say(kept.id, 'agreed');
    await say(other.id, 'stopped');
    const merged = await call('POST', `${base}/people/${kept.id}/merge`, member, {
      otherId: other.id,
    });
    expect(merged.statusCode, merged.body).toBe(200);
    const joined = merged.json() as { person: Person; merge: { mergeId: string } };
    expect(joined.person.consent[0]?.state).toBe('stopped');
    expect(await standing(kept.id)).toEqual({ allowed: false, state: 'stopped' });
    // Asked by the merged-away record's id, it answers as the person they became.
    expect(await standing(other.id)).toEqual({ allowed: false, state: 'stopped' });
    expect((await say(kept.id, 'agreed')).statusCode).toBe(409);
    const undone = await call('POST', `${base}/merges/${joined.merge.mergeId}/undo`, member, {});
    expect(undone.statusCode, undone.body).toBe(200);
    expect(await standing(kept.id)).toEqual({ allowed: true, state: 'agreed' });
    expect(await standing(other.id)).toEqual({ allowed: false, state: 'stopped' });
  });

  it('counts people by answer for each channel, and says whom the ask goes to and whom it skips', async () => {
    const fresh = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), extension],
    });
    try {
      const call2 = (method: 'GET' | 'POST', url: string, payload?: object) =>
        fresh.server.inject({
          method,
          url,
          headers: actAs(member as never),
          ...(payload ? { payload } : {}),
        });
      const make = async (body: object) =>
        ((await call2('POST', `${base}/people`, body)).json() as { person: Person }).person;
      const yes = await make({ name: 'Yes', email: 'yes@example.com' });
      const no = await make({ name: 'No', email: 'no@example.com' });
      const stop = await make({ email: 'stop@example.com' });
      await make({ name: 'Waiting', email: 'waiting@example.com' });
      await make({ name: 'Phone only', phone: '+1 415 555 0114' });
      const send = (id: string, state: string, channel = 'email') =>
        call2('POST', `${base}/people/${id}/consent`, {
          channel,
          state,
          source: 'owner',
        });
      await send(yes.id, 'agreed');
      await send(yes.id, 'agreed', 'text');
      await send(no.id, 'not-agreed');
      await send(stop.id, 'stopped');
      const summary = (await call2('GET', `${base}/consent`)).json();
      expect(summary.total).toBe(5);
      expect(summary.channels).toEqual([
        { channel: 'email', agreed: 1, notAgreed: 1, stopped: 1, unknown: 2 },
        { channel: 'text', agreed: 1, notAgreed: 0, stopped: 1, unknown: 3 },
      ]);
      // Waiting has an email and has not answered; the phone-only person has no address to ask.
      expect(summary.ask.people).toBe(1);
      // The one who stopped has no name, so the list names them by their email.
      expect(summary.ask.skipped).toEqual([
        { id: stop.id, name: 'stop@example.com', at: expect.any(String) },
      ]);
    } finally {
      await fresh.close();
    }
  });

  it('lets an owner and a teammate write answers, a watcher read them, and nobody else touch them', async () => {
    const person = await add();
    expect((await say(person.id, 'agreed', 'email', as(SAM))).statusCode).toBe(200);
    expect((await say(person.id, 'not-agreed', 'email', as(WES))).statusCode).toBe(403);
    expect((await call('GET', `${base}/consent`, as(WES))).statusCode).toBe(200);
    expect(
      (await call('GET', `${base}/can-send?id=${person.id}&channel=email`, as(WES))).statusCode,
    ).toBe(200);
    expect((await say(uuidv7(), 'agreed')).statusCode).toBe(404);
    const bad = await call('POST', `${base}/people/${person.id}/consent`, member, {
      channel: 'push',
      state: 'agreed',
      source: 'owner',
    });
    expect(bad.statusCode).toBe(400);
    const unsigned = await t.server.inject({ method: 'GET', url: `${base}/consent` });
    expect(unsigned.statusCode).toBe(401);
  });
});

// @vitest-environment node
// Changing a person's name or time zone (C-067: a flow's "update the person" step asks for it by key).
// Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

const WES = '01928c6e-0000-7000-8000-0000000000a3';
const NOBODY = '01928c6e-0000-7000-8000-00000000dead';
const base = '/v1/ext/contacts/people';

interface Person {
  id: string;
  name: string;
  tags: string[];
  zone: { name: string; from: string };
}

describe('changing a person', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, [{ userId: WES, role: 'watcher' }]);
  });
  afterAll(async () => t?.close());

  const call = (method: 'POST' | 'PUT', url: string, payload: object, who: object = member) =>
    t.server.inject({ method, url, headers: actAs(who as never), payload });
  const made = async () =>
    (
      (
        await call('POST', base, {
          name: 'Dana Ruiz',
          phone: '+14155550123',
        })
      ).json() as { person: Person }
    ).person;

  it('changes the name, the time zone, or both, and keeps what was not given', async () => {
    const dana = await made();
    expect(dana.zone.from).toBe('area-code');
    const renamed = await call('PUT', `${base}/${dana.id}`, { name: 'Dana Ruiz-Ortega' });
    expect(renamed.statusCode, renamed.body).toBe(200);
    const one = (renamed.json() as { person: Person }).person;
    expect(one.name).toBe('Dana Ruiz-Ortega');
    expect(one.zone).toEqual(dana.zone);
    const moved = await call('PUT', `${base}/${dana.id}`, { zone: 'europe/london' });
    const two = (moved.json() as { person: Person }).person;
    // A zone given this way counts as given, and `Intl` spells it.
    expect(two.zone).toEqual({ name: 'Europe/London', from: 'file' });
    expect(two.name).toBe('Dana Ruiz-Ortega');
    const both = await call('PUT', `${base}/${dana.id}`, { name: 'Dana', zone: 'Asia/Tokyo' });
    const three = (both.json() as { person: Person }).person;
    expect([three.name, three.zone.name]).toEqual(['Dana', 'Asia/Tokyo']);
  });

  it('refuses nothing to change, a zone that is not one, a watcher, and a stranger', async () => {
    const dana = await made();
    expect((await call('PUT', `${base}/${dana.id}`, {})).statusCode).toBe(400);
    expect((await call('PUT', `${base}/${dana.id}`, { zone: 'Mars/Base' })).statusCode).toBe(400);
    const watched = await call('PUT', `${base}/${dana.id}`, { name: 'No' }, { ...member, id: WES });
    expect(watched.statusCode).toBe(403);
    expect((await call('PUT', `${base}/${NOBODY}`, { name: 'No' })).statusCode).toBe(404);
  });

  it('puts a tag on a person, once', async () => {
    const dana = await made();
    for (let again = 0; again < 2; again += 1) {
      const res = await call('POST', `${base}/${dana.id}/tags`, { tag: 'Beta User' });
      expect(res.statusCode, res.body).toBe(200);
      expect((res.json() as { person: Person }).person.tags).toEqual(['beta user']);
    }
  });
});

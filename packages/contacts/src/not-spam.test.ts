// @vitest-environment node
// An address the team said is not spam (C-112): the mark is on the address, however it is written, and
// only an Owner or a Teammate may make it. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AddressEntity } from './entity.ts';
import migration from './migrations/0007-not-spam.ts';
import { exportContacts } from './privacy.ts';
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
const SAM = '01928c6e-0000-7000-8000-0000000000a1';

describe('not spam', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
  });
  afterAll(async () => t?.close());

  const as = (id: string) => ({ ...member, id });
  const call = (method: 'GET' | 'POST', url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const mark = (email: string, who: object = member) =>
    call('POST', '/v1/ext/contacts/not-spam', who, { email });
  const asked = async (email: string) =>
    (await call('GET', `/v1/ext/contacts/not-spam?email=${encodeURIComponent(email)}`)).json();

  it('says false for an address nobody marked, and for one nobody holds', async () => {
    expect(await asked('nobody@example.com')).toEqual({ notSpam: false });
    await call('POST', '/v1/ext/contacts/people', member, { email: 'held@example.com' });
    expect(await asked('held@example.com')).toEqual({ notSpam: false });
  });

  it('makes an address nobody held a contact with consent unknown, and marks it', async () => {
    const marked = await mark('Fresh@Example.com');
    expect(marked.statusCode, marked.body).toBe(200);
    expect(marked.json()).toEqual({ notSpam: true });
    const found = (await call('GET', '/v1/ext/contacts/find?email=fresh@example.com')).json();
    expect(found.id).not.toBeNull();
    const standing = await call('GET', `/v1/ext/contacts/can-send?id=${found.id}&channel=email`);
    expect(standing.json().state).toBe('unknown');
    expect(await asked('fresh@example.com')).toEqual({ notSpam: true });
  });

  it('marks the address of a person already there, however it is written, and twice changes nothing', async () => {
    await call('POST', '/v1/ext/contacts/people', member, { email: 'p.nair@gmail.com' });
    await mark('pnair+news@gmail.com', as(SAM));
    await mark('pnair+news@gmail.com', as(SAM));
    expect(await asked('P.Nair@gmail.com')).toEqual({ notSpam: true });
    const rows = await t.app.orm.em
      .fork()
      .find(AddressEntity, { normalAddress: 'pnair@gmail.com' });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.notSpam).toBe(true);
  });

  it('refuses an address that is not one, and a Watcher', async () => {
    const bad = await mark('not an address');
    expect(bad.statusCode).toBe(400);
    expect(bad.json().messageKey).toBe('contacts.errors.badEmail');
    const refused = await mark('w@example.com', as(WES));
    expect(refused.statusCode).toBe(403);
    expect(await asked('w@example.com')).toEqual({ notSpam: false });
    // A Watcher may ask, as everyone may read.
    const read = await call('GET', '/v1/ext/contacts/not-spam?email=fresh@example.com', as(WES));
    expect(read.json()).toEqual({ notSpam: true });
  });

  it('is part of the account’s export, and goes back and forward with its migration', async () => {
    const out = await exportContacts(t.app.ctx(), {
      accountId: member.accountIds?.[0] as string,
      anonymousId: 'anon',
    } as never);
    const addresses = out.json['contacts/addresses.json'] as { value: string; notSpam: boolean }[];
    expect(addresses.find((a) => a.value === 'fresh@example.com')?.notSpam).toBe(true);
    expect(addresses.find((a) => a.value === 'held@example.com')?.notSpam).toBe(false);

    const em = t.app.orm.em.fork();
    await em.execute(migration.down);
    expect(
      await em.execute(
        `select column_name from information_schema.columns where table_name = 'contacts_address' and column_name = 'not_spam'`,
      ),
    ).toEqual([]);
    await em.execute(migration.up);
    expect(
      await em.execute(
        `select column_name, column_default from information_schema.columns where table_name = 'contacts_address' and column_name = 'not_spam'`,
      ),
    ).toEqual([{ column_name: 'not_spam', column_default: 'false' }]);
  });
});

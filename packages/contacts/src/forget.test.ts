// @vitest-environment node
// Forgetting one person (C-042): only the Owner finds, asks and keeps; a person in the hold is out of People
// and every send; keeping puts them back; the run erases them, keeps one code of each address and ends the
// copies still ready. Made-up people only; a sign-in is "recent" only where a test says so.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { onDeleteSubject, PrivacyRequest } from '@buffcore/modules/privacy';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AddressEntity, ConsentEntity, ContactEntity, TagEntity } from './entity.ts';
import { forgetJob, runForget } from './forget.ts';
import { ForgetEntity, KeptEntity } from './forget-entity.ts';
import migration from './migrations/0010-forget.ts';
import { deleteContacts, exportContacts } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';

const sign = vi.hoisted(() => ({ fresh: true }));
vi.mock('@buffcore/modules/identity', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/identity')>()),
  signedInWithin: () => sign.fresh,
}));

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
const ACCOUNT = member.accountIds?.[0] as string;
const P = '/v1/ext/contacts/privacy';

describe('forgetting a person', () => {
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
  const em = () => t.app.orm.em.fork();
  const total = async () => (await call('GET', '/v1/ext/contacts/summary')).json().total;
  const standing = async (id: string) =>
    (await call('GET', `/v1/ext/contacts/can-send?id=${id}&channel=email`)).json();

  let lena = '';
  it('brings a person in, with a tag and an answer, for the tests below', async () => {
    const made = await call('POST', '/v1/ext/contacts/people', member, {
      email: 'lena@example.com',
      name: 'Lena Haugen',
      tags: ['beta user'],
    });
    lena = made.json().person.id;
    const said = await call('POST', `/v1/ext/contacts/people/${lena}/consent`, member, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
    });
    expect(said.statusCode, said.body).toBe(200);
    expect(await total()).toBe(1);
    expect((await standing(lena)).allowed).toBe(true);
  });

  it('is the Owner’s to find, read and ask: a Teammate and a Watcher are refused, and anyone reads where things stand', async () => {
    expect((await call('GET', `${P}/find?q=lena`, as(SAM))).statusCode).toBe(403);
    expect((await call('GET', `${P}/people/${lena}`, as(WES))).statusCode).toBe(403);
    expect((await call('POST', `${P}/people/${lena}/forget`, as(SAM))).statusCode).toBe(403);
    expect((await call('POST', `${P}/people/${lena}/keep`, as(WES))).statusCode).toBe(403);
    const list = await call('GET', `${P}/forgets`, as(WES));
    expect(list.statusCode).toBe(200);
    expect(list.json()).toEqual({ items: [], holdDays: 7 });
    expect(await total()).toBe(1);
  });

  it('finds a person by name or address, and nobody for nothing typed', async () => {
    const byName = (await call('GET', `${P}/find?q=haugen`)).json();
    expect(byName.items).toEqual([
      { id: lena, name: 'Lena Haugen', email: 'lena@example.com', phone: null },
    ]);
    const byAddress = (await call('GET', `${P}/find?q=LENA@`)).json();
    expect(byAddress.items.map((one: { id: string }) => one.id)).toEqual([lena]);
    expect((await call('GET', `${P}/find?q=`)).json()).toEqual({ items: [] });
    expect((await call('GET', `${P}/find?q=nobody`)).json()).toEqual({ items: [] });
  });

  it('says what Reach holds about them, as the packages that hold it say they would erase it', async () => {
    const read = (await call('GET', `${P}/people/${lena}`)).json();
    expect(read.person).toMatchObject({
      name: 'Lena Haugen',
      email: 'lena@example.com',
      tags: ['beta user'],
    });
    expect(read.holds).toMatchObject({
      addresses: 1,
      tags: 1,
      origin: 1,
      consent: 1,
      suggestions: 0,
    });
    expect(read).toMatchObject({ forget: null, copies: 0, holdDays: 7 });
    // Counting changed nothing.
    expect(await em().count(AddressEntity, { contactId: lena })).toBe(1);
  });

  it('needs a recent sign-in to ask, and asking changes nothing without one', async () => {
    sign.fresh = false;
    const refused = await call('POST', `${P}/people/${lena}/forget`);
    expect(refused.json().messageKey).toBe('identity.errors.signInAgain');
    expect(await total()).toBe(1);
    sign.fresh = true;
  });

  it('takes them out of People and every send at once, and answers the same ask twice with one request', async () => {
    const asked = await call('POST', `${P}/people/${lena}/forget`);
    expect(asked.statusCode, asked.body).toBe(200);
    const row = asked.json();
    expect(row).toMatchObject({
      status: 'waiting',
      askedBy: member.id,
      endedAt: null,
      removed: null,
    });
    expect(row.person).toMatchObject({ id: lena, name: 'Lena Haugen' });
    expect(new Date(row.holdUntil).getTime() - new Date(row.askedAt).getTime()).toBe(
      7 * 86_400_000,
    );
    expect(await total()).toBe(0);
    expect(await standing(lena)).toMatchObject({ allowed: false });
    const audience = (await call('GET', '/v1/ext/contacts/people?channel=email')).json();
    expect(audience.items).toEqual([]);
    // The Owner can still find them, to keep them.
    expect((await call('GET', `${P}/find?q=lena`)).json().items).toHaveLength(1);
    expect((await call('POST', `${P}/people/${lena}/forget`)).json().id).toBe(row.id);
    const read = (await call('GET', `${P}/people/${lena}`)).json();
    expect(read.forget).toMatchObject({ id: row.id, status: 'waiting' });
    const list = (await call('GET', `${P}/forgets`, as(SAM))).json();
    expect(list.items).toHaveLength(1);
  });

  it('keeps them during the hold: back in People, nothing erased, and a second keep has nothing to stop', async () => {
    const kept = await call('POST', `${P}/people/${lena}/keep`);
    expect(kept.json()).toMatchObject({ status: 'cancelled' });
    expect(kept.json().endedAt).not.toBeNull();
    expect(await total()).toBe(1);
    expect((await standing(lena)).allowed).toBe(true);
    const again = await call('POST', `${P}/people/${lena}/keep`);
    expect(again.statusCode).toBe(409);
    expect(again.json().messageKey).toBe('contacts.errors.notWaiting');
  });

  it('runs after the hold: erases them, keeps one code of each address, ends every ready copy and keeps no name', async () => {
    const copy = em().create(PrivacyRequest, {
      type: 'export',
      accountId: ACCOUNT,
      status: 'ready',
      askedBy: member.id,
      askedByKind: 'member',
      fileKey: 'exports/test.zip',
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    await em().persist(copy).flush();
    expect((await call('GET', `${P}/people/${lena}`)).json().copies).toBe(1);

    const asked = (await call('POST', `${P}/people/${lena}/forget`)).json();
    // Not before the hold is over.
    await runForget(t.app.ctx(), asked.id);
    expect((await em().findOneOrFail(ForgetEntity, { id: asked.id })).status).toBe('waiting');
    await em().nativeUpdate(
      ForgetEntity,
      { id: asked.id },
      { holdUntil: new Date(Date.now() - 1000) },
    );
    await runForget(t.app.ctx(), asked.id);

    const done = await em().findOneOrFail(ForgetEntity, { id: asked.id });
    expect(done).toMatchObject({ status: 'done', contactId: null, copies: 1, askedBy: member.id });
    expect(done.removed).toEqual({ addresses: 1, tags: 1, origin: 1, consent: 1, suggestions: 0 });
    expect(await em().count(ContactEntity, { id: lena })).toBe(0);
    expect(await em().count(AddressEntity, { accountId: ACCOUNT })).toBe(0);
    expect(await em().count(TagEntity, { accountId: ACCOUNT })).toBe(0);
    expect(await em().count(ConsentEntity, { accountId: ACCOUNT })).toBe(0);
    const ended = await em().findOneOrFail(PrivacyRequest, { id: copy.id });
    expect(ended.status).toBe('expired');
    expect(ended.endedAt).not.toBeNull();

    // One code, never the address.
    const codes = await em().find(KeptEntity, { accountId: ACCOUNT });
    expect(codes).toHaveLength(1);
    expect(codes[0]?.code).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(codes)).not.toContain('lena');

    // A second run finds it done; they can't be found, opened, or brought back, however the address is written.
    await forgetJob.run({ id: asked.id }, t.app.ctx());
    expect((await call('GET', `${P}/find?q=lena`)).json().items).toEqual([]);
    expect((await call('GET', `${P}/people/${lena}`)).statusCode).toBe(404);
    for (const email of ['lena@example.com', 'LENA@Example.com ']) {
      const back = await call('POST', '/v1/ext/contacts/people', member, { email });
      expect(back.statusCode).toBe(409);
      expect(back.json().messageKey).toBe('contacts.errors.forgotten');
    }
    expect(await total()).toBe(0);
    // Asked about, the address says it is a forgotten one's, however it is written; a stranger's says nothing.
    const about = async (query: string) =>
      (await call('GET', `/v1/ext/contacts/find?${query}`)).json();
    expect(await about('email=Lena@Example.com')).toMatchObject({ id: null, forgotten: true });
    expect(await about('email=stranger@example.com')).toMatchObject({ id: null, forgotten: false });
    const row = (await call('GET', `${P}/forgets`)).json().items[0];
    expect(row).toMatchObject({ status: 'done', person: null, copies: 1 });
    expect(JSON.stringify(row)).not.toContain('Lena');
  });

  it('marks a forget whose run failed, erases nothing, and runs again when asked to', async () => {
    const made = await call('POST', '/v1/ext/contacts/people', member, {
      email: 'wes.k@example.com',
    });
    const id = made.json().person.id;
    const asked = (await call('POST', `${P}/people/${id}/forget`)).json();
    await em().nativeUpdate(
      ForgetEntity,
      { id: asked.id },
      { holdUntil: new Date(Date.now() - 1000) },
    );
    const failing = vi.spyOn(onDeleteSubject, 'call').mockRejectedValueOnce(new Error('boom'));
    await expect(runForget(t.app.ctx(), asked.id)).rejects.toThrow('boom');
    failing.mockRestore();
    expect((await em().findOneOrFail(ForgetEntity, { id: asked.id })).status).toBe('failed');
    expect(await em().count(ContactEntity, { id })).toBe(1);
    await runForget(t.app.ctx(), asked.id);
    expect((await em().findOneOrFail(ForgetEntity, { id: asked.id })).status).toBe('done');
  });

  it('says so when a package cannot count what it holds, and erases nothing while counting', async () => {
    const made = await call('POST', '/v1/ext/contacts/people', member, {
      email: 'count.fail@example.com',
    });
    const id = made.json().person.id;
    const failing = vi
      .spyOn(onDeleteSubject, 'call')
      .mockRejectedValueOnce(new Error('cannot count'));
    const read = await call('GET', `${P}/people/${id}`);
    failing.mockRestore();
    expect(read.statusCode).toBe(500);
    expect(await em().count(ContactEntity, { id })).toBe(1);
    expect(await em().count(AddressEntity, { contactId: id })).toBe(1);
  });

  it('names a person with only a phone by it, reads their kind, and counts no tag or answer they never had', async () => {
    const made = await call('POST', '/v1/ext/contacts/people', member, {
      phone: '+1 415 555 0114',
      kind: 'customer',
    });
    expect(made.statusCode, made.body).toBe(200);
    const id = made.json().person.id;
    const found = (await call('GET', `${P}/find?q=0114`)).json().items;
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ id, email: null });
    expect(found[0].name).toBe(found[0].phone);
    const read = (await call('GET', `${P}/people/${id}`)).json();
    expect(read.person).toMatchObject({ kind: 'customer', email: null, tags: [] });
    expect(read.person.phone).toBe(found[0].phone);
    expect(read.holds).toMatchObject({ addresses: 1, tags: 0, origin: 1, consent: 0 });

    const asked = (await call('POST', `${P}/people/${id}/forget`)).json();
    await em().nativeUpdate(
      ForgetEntity,
      { id: asked.id },
      { holdUntil: new Date(Date.now() - 1000) },
    );
    await runForget(t.app.ctx(), asked.id);
    const done = await em().findOneOrFail(ForgetEntity, { id: asked.id });
    expect(done.removed).toMatchObject({ addresses: 1, tags: 0, origin: 1, consent: 0 });
    expect(await em().count(ContactEntity, { id })).toBe(0);
  });

  it('is part of the account’s export, goes with the account, and goes back and forward with its migration', async () => {
    const out = await exportContacts(t.app.ctx(), {
      accountId: ACCOUNT,
      anonymousId: 'anon',
    } as never);
    const forgets = out.json['contacts/forgets.json'] as { status: string; removed: unknown }[];
    expect(forgets.filter((row) => row.status === 'done')).toHaveLength(3);
    expect(JSON.stringify(out.json)).not.toContain('Lena');

    await deleteContacts(t.app.ctx(), { accountId: ACCOUNT, anonymousId: 'anon' } as never);
    expect(await em().count(ForgetEntity, { accountId: ACCOUNT })).toBe(0);
    expect(await em().count(KeptEntity, { accountId: ACCOUNT })).toBe(0);

    const run = em();
    await run.execute(migration.down);
    expect(
      await run.execute(
        `select column_name from information_schema.columns where table_name = 'contacts_contact' and column_name = 'forget_at'`,
      ),
    ).toEqual([]);
    await run.execute(migration.up);
    expect(
      await run.execute(
        `select column_name from information_schema.columns where table_name = 'contacts_forget'`,
      ),
    ).not.toEqual([]);
  });
});

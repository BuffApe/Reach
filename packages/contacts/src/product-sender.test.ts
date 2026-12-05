// @vitest-environment node
// One email her product sends with its key (C-137), as `contacts` answers `flows` for it: whose key it is,
// who made it, and the person it goes to, matched or added with no consent. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsentEntity, EventSourceEntity } from './entity.ts';
import keyCreator from './migrations/0013-key-creator.ts';
import { answeringSends, answerProductSend, PRODUCT_SENDER } from './product-sender.ts';
import extension from './server.ts';
import { identity } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

describe('a send her product asks for (C-137)', () => {
  let t: TestApp;
  let key = '';
  const em = () => t.app.orm.em.fork();
  const ask = (given: Parameters<typeof answerProductSend>[1]) =>
    answerProductSend({ ...t.app.ctx(), em: em() } as never, given);

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    const made = await t.server.inject({
      method: 'POST',
      url: '/v1/ext/contacts/events/source',
      headers: actAs(member),
      payload: { name: 'Test app' },
    });
    ({ key } = made.json());
  });
  afterAll(() => t?.close());

  it('answers flows’ hook by name', () => {
    expect(answeringSends).toEqual({ to: PRODUCT_SENDER, answer: answerProductSend });
    expect(PRODUCT_SENDER).toBe('flows.product_sender');
  });

  it('says whose key it is and who made it; a wrong key says nothing', async () => {
    const source = await em().findOneOrFail(EventSourceEntity, { status: 'active' });
    expect(await ask({ key })).toEqual({
      accountId: source.accountId,
      sourceId: source.id,
      createdBy: member.id,
    });
    expect(await ask({ key: 'rn_not_a_key_at_all' })).toBeUndefined();
  });

  it('adds the person from her product with no consent, and matches them the next time', async () => {
    const to = { email: 'dana@example.test', name: 'Dana Kim' };
    const first = await ask({ key, to });
    expect(first?.person).toEqual({ id: expect.any(String), created: true });
    expect(await em().count(ConsentEntity, { contactId: first?.person?.id })).toBe(0);
    const again = await ask({ key, to: { email: 'dana@example.test' } });
    expect(again?.person).toEqual({ id: first?.person?.id, created: false });
  });

  it('says nothing for a stopped key, or one made before it kept who made it', async () => {
    const db = em();
    const source = await db.findOneOrFail(EventSourceEntity, { status: 'active' });
    source.createdBy = null;
    await db.flush();
    expect((await ask({ key }))?.createdBy).toBeNull();
    source.status = 'revoked';
    await db.flush();
    expect(await ask({ key })).toBeUndefined();
  });

  it('round-trips the key creator’s migration', async () => {
    const db = em();
    const has = async () =>
      (
        await db.execute<{ n: number }[]>(
          `select count(*)::int as n from information_schema.columns
           where table_name = 'contacts_event_source' and column_name = 'created_by'`,
        )
      )[0]?.n;
    await db.execute(keyCreator.down);
    expect(await has()).toBe(0);
    await db.execute(keyCreator.up);
    expect(await has()).toBe(1);
  });
});

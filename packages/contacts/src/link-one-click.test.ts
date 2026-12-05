// @vitest-environment node
// The mailbox's own Unsubscribe button (C-139, RFC 8058): a POST to the one-click address takes the
// person off the email's topic at once, with no page. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PreferenceTokenEntity } from './link-entity.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

const base = '/v1/ext/contacts';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

describe('the one-click unsubscribe', () => {
  let t: TestApp;
  let n = 0;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, [{ userId: member.id, role: 'owner' }]);
  });
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({ method, url, headers: actAs(member), ...(payload ? { payload } : {}) });
  /** Someone who agreed to email, the newsletter and product updates. */
  const agreed = async () => {
    n += 1;
    const made = await call('POST', `${base}/people`, {
      name: `Reader ${n}`,
      email: `reader${n}@example.com`,
    });
    const { id } = made.json().person as { id: string };
    for (const topic of [undefined, 'newsletter', 'updates']) {
      const said = await call('POST', `${base}/people/${id}/consent`, {
        channel: 'email',
        state: 'agreed',
        source: 'owner',
        evidence: 'beta-users.csv',
        ...(topic ? { topic } : {}),
      });
      expect(said.statusCode, said.body).toBe(200);
    }
    return id;
  };
  const link = async (id: string, topic?: string) => {
    const made = await call('POST', `${base}/links`, {
      id,
      business: 'Lumen Notes',
      message: 'update:launch',
      ...(topic ? { topic } : {}),
    });
    expect(made.statusCode, made.body).toBe(200);
    return made.json() as { token: string; oneClickPath: string };
  };
  /** What a mailbox posts (RFC 8058): no session, a form body. */
  const press = (path: string) =>
    t.server.inject({
      method: 'POST',
      url: path,
      headers: FORM,
      payload: 'List-Unsubscribe=One-Click',
    });
  const may = async (id: string, topic?: string) =>
    (
      await call('GET', `${base}/can-send?id=${id}&channel=email${topic ? `&topic=${topic}` : ''}`)
    ).json().allowed as boolean;

  it('gives the API address for the email’s topic with the link', async () => {
    const id = await agreed();
    const made = await link(id, 'updates');
    expect(made.oneClickPath).toBe(`${base}/pages/${made.token}/unsubscribe?topic=updates`);
    expect((await link(id)).oneClickPath).toMatch(/\/unsubscribe$/);
  });

  it('takes the person off that topic at once, and leaves the rest of their email as it was', async () => {
    const id = await agreed();
    const { oneClickPath } = await link(id, 'updates');
    const pressed = await press(oneClickPath);
    expect(pressed.statusCode, pressed.body).toBe(200);
    expect(pressed.json()).toEqual({ ok: true });
    expect(await may(id, 'updates')).toBe(false);
    expect(await may(id, 'newsletter')).toBe(true);
    // A second press writes nothing more.
    await press(oneClickPath);
    expect(await may(id, 'newsletter')).toBe(true);
  });

  it('stops email altogether for an email with no topic, or one she has since removed', async () => {
    const plain = await agreed();
    await press((await link(plain)).oneClickPath);
    expect(await may(plain)).toBe(false);
    expect(await may(plain, 'newsletter')).toBe(false);
    const gone = await agreed();
    await press((await link(gone, 'no-such-topic')).oneClickPath);
    expect(await may(gone)).toBe(false);
  });

  it('works on an old link, as a stop does, and says the same for a token that was never ours', async () => {
    const id = await agreed();
    const { token, oneClickPath } = await link(id, 'newsletter');
    const em = t.app.orm.em.fork();
    await em.nativeUpdate(PreferenceTokenEntity, {}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await press(oneClickPath)).statusCode).toBe(200);
    expect(await may(id, 'newsletter')).toBe(false);
    const unknown = await press(oneClickPath.replace(token, 'x'.repeat(token.length)));
    expect([unknown.statusCode, unknown.json()]).toEqual([200, { ok: true }]);
    // A JSON post, or none at all, is the same press.
    expect(
      (await t.server.inject({ method: 'POST', url: oneClickPath, payload: {} })).statusCode,
    ).toBe(200);
  });
});

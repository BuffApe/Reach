// @vitest-environment node
// One email from her product (C-137), against a real `contacts` and stand-ins for `channels` and `reach`:
// the route checks what it can at once (422s), keeps the request once for its idempotencyKey, and the
// worker's own job sends it as the product; its status says sent, held with why, or skipped with why.
// Made-up people only.

import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { forgetFlows } from './forget.ts';
import sendRequest from './migrations/0025-send-request.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import { SendRequestEntity } from './send-entity.ts';
import { forgetOldSends, forgetSendsJob } from './send-job.ts';
import flows from './server.ts';
import { takeNow } from './test/product-flows.ts';
import { sendChannels, sendLine, sentMail } from './test/send-channels.ts';
import { wallet, welcomeWallet } from './test/welcome-wallet.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    contacts: {
      package: 'contacts-extension',
      reads: ['contact'],
      hosts: ['connect.stripe.com', 'api.stripe.com'],
      places: ['api.stripe.com'],
    },
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    reach: { package: 'reach-extension', reads: [], hosts: [] },
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const base = '/v1/ext/flows';
const ACCOUNT = member.accountIds?.[0] as string;

describe('send one email from your product', () => {
  let test: TestApp;
  let key = '';
  let reset = '';
  const call = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, signedIn = true) =>
    test.server.inject({
      method,
      url,
      headers: signedIn ? actAs(member) : {},
      ...(payload ? { payload } : {}),
    });
  const ok = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  };
  const em = () => test.app.orm.em.fork();
  /** Her product's call, with its key in the body and nobody signed in. */
  const send = (over: object = {}) =>
    call(
      'POST',
      `${base}/send`,
      {
        key,
        template: 'Password reset',
        to: { email: 'dana@example.test', name: 'Dana Kim' },
        data: { reset_link: 'https://app.example.test/reset/k7Qm' },
        idempotencyKey: `reset-${Math.random()}`,
        ...over,
      },
      false,
    );
  /** A send the route keeps: its ID. */
  const queued = async (over: object = {}) => {
    const res = await send(over);
    expect(res.statusCode, res.body).toBe(200);
    return res.json().id as string;
  };
  const status = async (id: string, lang = 'en') =>
    (
      await test.server.inject({
        method: 'POST',
        url: `${base}/send/status`,
        headers: { 'accept-language': lang },
        payload: { key, id },
      })
    ).json() as { id: string; status: string; why: string };
  const template = async (body: object) =>
    (await ok('POST', `${base}/templates`, body)).template.id as string;

  beforeAll(async () => {
    test = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, sendChannels, welcomeWallet, flows],
    });
    (test.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.test';
    ({ key } = await ok('POST', '/v1/ext/contacts/events/source', { name: 'Test app' }));
    reset = await template({
      purpose: 'transactional',
      name: 'Password reset',
      subject: 'Reset your password',
      body: 'Hi {first name}, use this link to choose a new password: {reset link}',
    });
    await template({
      purpose: 'newsletter',
      name: 'Monthly notes',
      subject: 'What changed',
      body: 'Hi {first name}, here is what changed this month.',
    });
    const now = new Date();
    now.setUTCHours(14, 0, 0, 0);
    vi.setSystemTime(now);
    wallet.cents = 200;
  });
  afterAll(async () => {
    vi.useRealTimers();
    await test?.close();
  });

  it('answers 422 at once for a wrong key, a template it can’t find, a marketing one and an empty variable', async () => {
    const said = async (over: object) => {
      const res = await send(over);
      expect(res.statusCode, res.body).toBe(422);
      return res.json().message as string;
    };
    expect(await said({ key: 'rn_not_a_key_at_all' })).toContain('key isn’t one that works');
    expect(await said({ template: 'Nothing like it' })).toContain('no template by that name');
    expect(await said({ template: 'Monthly notes' })).toBe(
      'This template is for marketing. Send it from an update or a flow, where consent is checked.',
    );
    expect(await said({ data: {} })).toContain('“reset link” has no value');
    // C-135's rules for data: a name that reads as a message is refused.
    expect((await send({ data: { message: 'hi' } })).statusCode).toBe(400);
    expect(await em().count(SendRequestEntity, {})).toBe(0);
  });

  it('keeps it queued, adds the person with no marketing consent, and answers the first answer again', async () => {
    const first = await send({ idempotencyKey: 'reset-k7Qm' });
    expect(first.statusCode, first.body).toBe(200);
    const answer = first.json();
    expect(answer).toEqual({ id: expect.any(String), status: 'queued' });
    const again = await send({ idempotencyKey: 'reset-k7Qm', data: {} });
    expect(again.json()).toEqual(answer);
    // By its ID too, the template's.
    expect((await send({ template: reset })).statusCode).toBe(200);
    expect(await em().count(SendRequestEntity, { idempotencyKey: 'reset-k7Qm' })).toBe(1);
    const row = await em().findOneOrFail(SendRequestEntity, { id: answer.id });
    expect(row).toMatchObject({
      accountId: ACCOUNT,
      templateId: reset,
      version: 1,
      keyBy: member.id,
    });
    const person = await ok('GET', `/v1/ext/contacts/people/${row.personId}`);
    expect(person.person.name).toBe('Dana Kim');
    for (const one of person.person.consent) expect(one.state).not.toBe('agreed');
    expect(await status(answer.id)).toEqual({ id: answer.id, status: 'queued', why: '' });
  });

  it('sends on the worker as the product, filled in, and says sent; the template counts it', async () => {
    const id = await queued({ to: { email: 'tomas@example.test', name: 'Tomas Rivera' } });
    await takeNow(test.app);
    expect(await status(id)).toEqual({ id, status: 'sent', why: '' });
    const mail = sentMail.find((one) => one.to === 'tomas@example.test');
    expect(mail?.subject).toBe('Reset your password');
    expect(mail?.body).toContain(
      'Hi Tomas, use this link to choose a new password: https://app.example.test/reset/k7Qm',
    );
    expect(await status(id)).toEqual({ id, status: 'sent', why: '' });
    const row = await em().findOneOrFail(SendRequestEntity, { id });
    expect(row.messageId).toMatch(/^[0-9a-f-]{36}$/);
    expect(mail?.personId).toBe(row.personId);
    const view = await ok('GET', `${base}/templates/${reset}`);
    expect(view.sent.product).toMatchObject({ count: 3, to: expect.any(String) });
    expect(view.sent.flows).toEqual([]);
    expect(view.template.last.count).toBe(3);
    const listed = await ok('GET', `${base}/send/sent?person=${row.personId}`);
    expect(listed.items).toEqual([
      expect.objectContaining({
        id,
        template: { id: reset, name: 'Password reset' },
        status: 'sent',
        why: '',
        balance: false,
        // What the call carried, so the template's preview fills from it (C-144).
        data: { reset_link: 'https://app.example.test/reset/k7Qm' },
      }),
    ]);
    // One template's, newest first (C-144): the template's preview reads its newest send.
    const mine = await ok('GET', `${base}/send/sent?template=${reset}&limit=1`);
    expect(mine.items.map((one: { template: { id: string } }) => one.template.id)).toEqual([reset]);
    // Not signed in, nobody's are listed; a wrong key reads no status.
    expect((await call('GET', `${base}/send/sent`, undefined, false)).statusCode).toBe(401);
    const wrong = await test.server.inject({
      method: 'POST',
      url: `${base}/send/status`,
      payload: { key: 'rn_not_a_key_at_all', id },
    });
    expect(wrong.statusCode).toBe(404);
  });

  it('holds it while the balance is empty, says why, and sends it once there is money', async () => {
    wallet.cents = 0;
    const id = await queued({ to: { email: 'held@example.test', name: 'Hana Okafor' } });
    await takeNow(test.app);
    const held = await status(id);
    expect(held.status).toBe('held');
    expect(held.why).toMatch(/^Held, not sent\. /);
    expect((await status(id, 'es')).why).toMatch(/^En espera, no se envió\. /);
    const listed = await ok('GET', `${base}/send/sent`);
    expect(listed.items.find((one: { id: string }) => one.id === id)).toMatchObject({
      status: 'held',
      balance: true,
    });
    wallet.cents = 200;
    vi.setSystemTime(Date.now() + 11 * 60_000);
    await takeNow(test.app);
    expect((await status(id)).status).toBe('sent');
  });

  it('skips it from someone’s own address, and its status says why, as the run’s page does', async () => {
    sendLine.personal = true;
    const id = await queued({ to: { email: 'owned@example.test', name: 'Lena Haugen' } });
    await takeNow(test.app);
    sendLine.personal = false;
    const said = await status(id);
    expect(said.status).toBe('skipped');
    expect(said.why).toContain('someone’s own address');
  });

  it('holds each key to 300 a minute', async () => {
    const db = em();
    const one = await db.findOneOrFail(SendRequestEntity, { idempotencyKey: 'reset-k7Qm' });
    for (let n = 0; n < 300; n += 1) {
      db.create(SendRequestEntity, {
        ...one,
        id: undefined as never,
        idempotencyKey: `burst-${n}`,
        status: 'sent',
        nextAt: null,
        createdAt: new Date(),
      });
    }
    await db.flush();
    const res = await send();
    expect(res.statusCode).toBe(429);
    await em().nativeDelete(SendRequestEntity, { idempotencyKey: { $like: 'burst-%' } });
  });

  it('is exported, forgotten with the person, deleted after 30 days and with the account', async () => {
    const ctx = { ...test.app.ctx(), em: em() };
    const out = await exportFlows(ctx as never, { accountId: ACCOUNT } as never);
    const sends = out.json['flows/product-sends.json'] as { personId: string; data: object }[];
    expect(sends.length).toBeGreaterThan(3);
    expect(sends[0]?.data).toEqual({ reset_link: 'https://app.example.test/reset/k7Qm' });
    const person = sends[0]?.personId as string;
    const forgot = await forgetFlows(ctx as never, {
      type: 'contact',
      id: person,
      accountId: ACCOUNT,
      anonymousId: '01928c6e-0000-7000-8000-00000000dead',
    });
    expect(forgot.removed?.sends).toBeGreaterThan(0);
    expect(await em().count(SendRequestEntity, { personId: person })).toBe(0);
    // Thirty days on, the rest go.
    expect(forgetSendsJob.every?.split(' ')).toHaveLength(5);
    expect(await forgetOldSends(ctx as never, new Date(Date.now() + 29 * 86_400_000))).toBe(0);
    const left = await em().count(SendRequestEntity, {});
    expect(await forgetOldSends(ctx as never, new Date(Date.now() + 31 * 86_400_000))).toBe(left);
    (await send()).json();
    await deleteFlows({ ...ctx, em: em() } as never, { accountId: ACCOUNT } as never);
    expect(await em().count(SendRequestEntity, {})).toBe(0);
  });

  it('round-trips its migration', async () => {
    const db = em();
    const exists = async () =>
      (
        await db.execute<{ n: number }[]>(
          `select count(*)::int as n from information_schema.tables where table_name = 'flows_send_request'`,
        )
      )[0]?.n;
    await db.execute(sendRequest.down);
    expect(await exists()).toBe(0);
    await db.execute(sendRequest.up);
    expect(await exists()).toBe(1);
  });
});

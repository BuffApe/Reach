// @vitest-environment node
// Each email goes once (C-142), through every real package at once: `channels`' own email adapter hands
// it to BuffCore's `sendMail`, which in tests keeps it in the outbox with its idempotency key. A
// provider's error is the outbox refusing one address, as a mail service would. Made-up people only.
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { enqueue, type OutgoingMail } from '@buffcore/server';
import { FakeDns, setDns } from 'channels-extension/dns';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import composition from './app.ts';

const base = '/v1/ext';

describe('each email goes once', () => {
  let t: TestApp;
  let key = '';
  let lineId = '';
  let template = '';
  /** Addresses the mail service refuses, as a provider's error: each refuses once. */
  const refusing = new Set<string>();
  /** Every mail handed to the mail service, the refused ones too, with its key. */
  const tried: OutgoingMail[] = [];

  const call = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, signedIn = true) =>
    t.server.inject({
      method,
      url,
      headers: signedIn ? actAs(member) : {},
      ...(payload ? { payload } : {}),
    });
  const ok = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    expect(res.statusCode, `${args[0]} ${args[1]}: ${res.body}`).toBeLessThan(300);
    return res.json();
  };
  /** The worker, now: what is ready, a take, then everything it queues. A failed job is said, not thrown. */
  const take = async () => {
    const failed: unknown[] = [];
    await drainJobs(t.app).catch((error) => failed.push(error));
    await enqueue(t.app.ctx(), 'flows.take_now', {}, { key: `now-${Math.random()}` });
    await drainJobs(t.app).catch((error) => failed.push(error));
    return failed;
  };
  const sql = (text: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(text, params);
  /** A failed job's next try, now rather than in a minute. */
  const retryNow = () =>
    sql(
      `update buffcore_jobs set run_at = now() where state = 'waiting' and last_error is not null`,
    );
  const mailTo = (to: string) => t.app.outbox.filter((one) => one.to === to);
  const triedTo = (to: string) => tried.filter((one) => one.to === to);
  const status = (id: string) => ok('POST', `${base}/flows/send/status`, { key, id }, false);
  const ask = (email: string, name: string) =>
    ok(
      'POST',
      `${base}/flows/send`,
      { key, template, to: { email, name }, data: {}, idempotencyKey: `ask-${email}` },
      false,
    );

  beforeAll(async () => {
    setDns(new FakeDns());
    t = await createProductTestApp(composition);
    (t.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.test';
    const outbox = t.app.outbox;
    outbox.push = (...mails: OutgoingMail[]) => {
      for (const mail of mails) {
        tried.push(mail);
        if (refusing.delete(mail.to)) throw new Error('The mail service answered 500');
        Array.prototype.push.call(outbox, mail);
      }
      return outbox.length;
    };
    await ok('PUT', `${base}/flows/postal-address`, { address: '12 Test Street, Exampleville' });
    ({ key } = await ok('POST', `${base}/contacts/events/source`, { name: 'Test app' }));
    const { domain } = await ok('POST', `${base}/channels/domains`, { name: 'lumen.example' });
    await ok('POST', `${base}/channels/domains/${domain.id}/check`, {});
    const made = await ok('POST', `${base}/channels/domains/${domain.id}/addresses`, {
      name: 'support',
      purpose: 'support',
    });
    lineId = made.line.id;
    const receipt = await ok('POST', `${base}/flows/templates`, {
      purpose: 'transactional',
      name: 'Sign-in code',
      subject: 'Your sign-in code',
      body: 'Hi {first name}, here is your code.',
      lineId,
    });
    template = receipt.template.id;
    // Daytime where they are, so quiet hours hold nothing.
    const now = new Date();
    now.setUTCHours(14, 0, 0, 0);
    vi.setSystemTime(now);
  });
  afterAll(async () => {
    vi.useRealTimers();
    await t?.close();
  });

  it('gives each email in a take its own key', async () => {
    await ask('eve@example.test', 'Eve Adams');
    await ask('fay@example.test', 'Fay Moreno');
    await take();
    const keys = [...mailTo('eve@example.test'), ...mailTo('fay@example.test')].map(
      (one) => one.idempotencyKey,
    );
    expect(keys).toHaveLength(2);
    expect(keys.every(Boolean)).toBe(true);
    expect(new Set(keys).size).toBe(2);
  });

  it('sends the first of a take once when the second meets a provider error', async () => {
    const first = await ask('ana@example.test', 'Ana Ortiz');
    const second = await ask('ben@example.test', 'Ben Okafor');
    refusing.add('ben@example.test');
    await take();
    expect(mailTo('ana@example.test')).toHaveLength(1);
    expect(await status(first.id)).toMatchObject({ status: 'sent' });
    // The next take sends the first no more; the second waits for its own job's next try.
    await take();
    expect(mailTo('ana@example.test')).toHaveLength(1);
    expect(mailTo('ben@example.test')).toHaveLength(0);
    expect(await status(second.id)).toMatchObject({ status: 'queued' });
    await retryNow();
    await take();
    expect(mailTo('ana@example.test')).toHaveLength(1);
    expect(mailTo('ben@example.test')).toHaveLength(1);
    expect(await status(second.id)).toMatchObject({ status: 'sent' });
  });

  it('gives an email the same key when its job tries again', () => {
    const [ana] = triedTo('ana@example.test');
    const [refused, sent] = triedTo('ben@example.test');
    expect(refused?.idempotencyKey).toBeTruthy();
    expect(ana?.idempotencyKey).not.toBe(refused?.idempotencyKey);
    expect(sent?.idempotencyKey).toBe(refused?.idempotencyKey);
  });

  it('gives each of a run’s emails in one job its own key', async () => {
    const step = { kind: 'send', settings: { channel: 'email', template, transactional: true } };
    const flow = await ok('POST', `${base}/flows/flows`, {
      name: 'Two codes',
      trigger: { kind: 'event', event: 'code_asked' },
      steps: [step, step],
    });
    await ok('PUT', `${base}/flows/flows/${flow.flow.id}/state`, { state: 'on' });
    await ok(
      'POST',
      `${base}/contacts/events`,
      {
        key,
        name: 'code_asked',
        person: { name: 'Cai Lin', email: 'cai@example.test', zone: 'UTC' },
      },
      false,
    );
    await take();
    const keys = mailTo('cai@example.test').map((one) => one.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });

  it('ends a send held past a day as skipped, saying why', async () => {
    const held = await ask('dee@example.test', 'Dee Park');
    // As one held before C-142 stayed: held, with no next try.
    await sql(
      `update flows_send_request set status = 'held', reason = 'gateHeld',
         detail = '{"why":"costShort"}'::jsonb, next_at = null, created_at = ? where id = ?`,
      [new Date(Date.now() - 25 * 3_600_000), held.id],
    );
    await take();
    const said = await status(held.id);
    expect(said).toMatchObject({ status: 'skipped' });
    expect(said.why).toContain('waited a day');
    expect(mailTo('dee@example.test')).toHaveLength(0);
  });
});

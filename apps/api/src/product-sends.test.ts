// @vitest-environment node
// Email her product starts reaches the mail service (C-135, C-137), through every real package at once:
// `channels`' own email adapter hands it to BuffCore's `sendMail` inside the step, which the seam allows
// only with `server.send_mail`. An event run, one email from the send API, and a flow turned on before
// that key was among its own each write their mail. Stand-ins hid that none ever went. Made-up people only.
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { enqueue } from '@buffcore/server';
import { FakeDns, setDns } from 'channels-extension/dns';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import composition from './app.ts';

const base = '/v1/ext';

describe('email her product starts goes out through channels', () => {
  let t: TestApp;
  let key = '';
  let lineId = '';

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
  const sql = (text: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(text, params);
  /** The worker's own job, now, then everything it queues. */
  const take = async () => {
    await drainJobs(t.app);
    await enqueue(t.app.ctx(), 'flows.take_now', {}, { key: `now-${Math.random()}` });
    await drainJobs(t.app);
  };
  const mailTo = (to: string) => t.app.outbox.filter((one) => one.to === to);
  /** Her product says something happened to someone, with only its key. */
  const event = (name: string, email: string) =>
    ok(
      'POST',
      `${base}/contacts/events`,
      { key, name, person: { name: 'Dana Kim', email, zone: 'UTC' }, properties: { plan: 'Pro' } },
      false,
    );
  /** A receipt from her ready address, and her own flow that sends it when her product says `name`. */
  const receiptFlow = async (name: string) => {
    const made = await ok('POST', `${base}/flows/templates`, {
      purpose: 'transactional',
      name: `Receipt for ${name}`,
      subject: `Your ${name} receipt`,
      body: 'Hi {first name}, your {plan} plan is on.',
      lineId,
    });
    const flow = await ok('POST', `${base}/flows/flows`, {
      name: `When ${name}`,
      trigger: { kind: 'event', event: name },
      steps: [
        {
          kind: 'send',
          settings: {
            channel: 'email',
            template: made.template.id,
            transactional: true,
            contentType: 'receipt',
          },
        },
      ],
    });
    const id = flow.flow.id as string;
    await ok('PUT', `${base}/flows/flows/${id}/state`, { state: 'on' });
    return { flow: id, template: made.template.id as string };
  };

  beforeAll(async () => {
    setDns(new FakeDns());
    t = await createProductTestApp(composition);
    (t.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.test';
    await ok('PUT', `${base}/flows/postal-address`, { address: '12 Test Street, Exampleville' });
    ({ key } = await ok('POST', `${base}/contacts/events/source`, { name: 'Test app' }));
    // An address on a domain that is ready (the fake DNS finds every record), nobody's own.
    const { domain } = await ok('POST', `${base}/channels/domains`, { name: 'lumen.example' });
    await ok('POST', `${base}/channels/domains/${domain.id}/check`, {});
    const made = await ok('POST', `${base}/channels/domains/${domain.id}/addresses`, {
      name: 'support',
      purpose: 'support',
    });
    lineId = made.line.id;
    // Daytime where they are, so quiet hours hold nothing.
    const now = new Date();
    now.setUTCHours(14, 0, 0, 0);
    vi.setSystemTime(now);
  });
  afterAll(async () => {
    vi.useRealTimers();
    await t?.close();
  });

  it('sends an event run’s email, as the flow she turned on', async () => {
    const { flow } = await receiptFlow('order_paid');
    await event('order_paid', 'dana@example.test');
    await take();
    const [mail] = mailTo('dana@example.test');
    expect(
      mail,
      JSON.stringify(await sql('select reason, detail from flows_run_step')),
    ).toBeDefined();
    expect(mail).toMatchObject({ subject: 'Your order_paid receipt' });
    expect(mail?.text).toContain('Hi Dana, your Pro plan is on.');
    const [step] = await sql(
      `select s.reason from flows_run_step s join flows_run r on r.id = s.run_id where r.flow_id = ?`,
      [flow],
    );
    expect(step?.reason).toBe('sent');
  });

  it('sends one email her product asked for with the send API, and its status says sent', async () => {
    const made = await ok('POST', `${base}/flows/templates`, {
      purpose: 'transactional',
      name: 'Password reset',
      subject: 'Reset your password',
      body: 'Hi {first name}, choose a new one: {reset link}',
      lineId,
    });
    const asked = await ok(
      'POST',
      `${base}/flows/send`,
      {
        key,
        template: made.template.id,
        to: { email: 'tomas@example.test', name: 'Tomas Rivera' },
        data: { reset_link: 'https://app.example.test/reset/k7Qm' },
        idempotencyKey: 'reset-k7Qm',
      },
      false,
    );
    await take();
    const [mail] = mailTo('tomas@example.test');
    expect(mail?.text).toContain('Hi Tomas, choose a new one: https://app.example.test/reset/k7Qm');
    const status = await ok('POST', `${base}/flows/send/status`, { key, id: asked.id }, false);
    expect(status).toEqual({ id: asked.id, status: 'sent', why: '' });
  });

  it('keeps sending from a flow turned on before the mail service was among its keys', async () => {
    const { flow } = await receiptFlow('seat_added');
    // As C-135 stored it: everything a send needs but the mail service.
    await sql(
      `update flows_flow set allowed_keys = allowed_keys - 'server.send_mail' where id = ?`,
      [flow],
    );
    const [kept] = await sql('select allowed_keys from flows_flow where id = ?', [flow]);
    expect(kept?.allowed_keys).not.toContain('server.send_mail');
    await event('seat_added', 'sam@example.test');
    await take();
    expect(mailTo('sam@example.test')).toHaveLength(1);
  });
});

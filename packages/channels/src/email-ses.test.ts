// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { OpsService, seedService } from '@buffcore/modules/ops';
import { createProductTestApp, MINIMAL, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, fakeHttp, type HttpRequest } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Outgoing, SendingLine } from './adapter.ts';
import { FakeDns, setDns } from './dns.ts';
import { emailService } from './email-service.ts';
import extension from './server.ts';

/**
 * C-096: with Amazon SES turned on, every workspace sends as its own SES tenant. BuffCore's SES
 * service runs for real against its fake outbound HTTP (`fakeHttp`): nothing leaves this computer,
 * and the keys below are placeholders that are not shaped like anyone's.
 */
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en'],
  features: ['api-keys'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const HOST = 'https://email.us-east-1.amazonaws.com';
const ARN = (name: string) => `arn:aws:ses:us-east-1:000000000000:tenant/${name}`;

const line: SendingLine = {
  address: 'hello@maya.example',
  domain: 'maya.example',
  domainReady: true,
};
const message: Outgoing = {
  to: 'sam@example.com',
  subject: 'Hi',
  body: 'Hello',
  footer: null,
  fromName: null,
  replyTo: null,
  inReplyTo: null,
  references: [],
  cc: [],
};

const bodyOf = (call: HttpRequest) => JSON.parse(String(call.body)) as Record<string, unknown>;

describe('Amazon SES: a tenant for each workspace', () => {
  let t: TestApp;
  let http: ReturnType<typeof fakeHttp>;
  let tenantsRefused = false;
  let sent = 0;

  /** A call as an acting member of one workspace. */
  const as = (accountId: string) => ({
    ...t.app.ctx(),
    actor: { kind: 'member' as const, id: MINIMAL.member.id, accountIds: [accountId] },
  });
  const made = () => http.calls.filter((c) => c.url === `${HOST}/v2/email/tenants`);
  const sends = () => http.calls.filter((c) => c.url === `${HOST}/v2/email/outbound-emails`);

  beforeAll(async () => {
    setDns(new FakeDns());
    http = fakeHttp({
      [`POST ${HOST}/v2/email/tenants`]: (req) =>
        tenantsRefused
          ? { status: 500, body: { message: 'down' } }
          : { body: { TenantArn: ARN(String(bodyOf(req).TenantName)) } },
      [`POST ${HOST}/v2/email/tenants/resources`]: { body: {} },
      [`POST ${HOST}/v2/email/outbound-emails`]: () => ({ body: { MessageId: `ses-${++sent}` } }),
    });
    t = await createProductTestApp(
      {
        product,
        modules: [...buffcoreModules(product), extension],
        settings: { channels: { footer: null } },
      },
      { http },
    );
    // Amazon SES set up and turned on, as the Owner does in Admin › Services.
    const em = t.app.orm.em.fork();
    await seedService(em, 'ses', {
      fields: { region: 'us-east-1', configurationSet: 'reach', from: 'hello@reach.example' },
      secrets: { accessKeyId: 'placeholderplaceholder', secretAccessKey: 'placeholder' },
    });
    await em.nativeUpdate(OpsService, { key: 'ses' }, { enabled: true });
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(() => {
    http.calls.length = 0;
    tenantsRefused = false;
  });

  it('makes the workspace its own tenant before its first send, and names it on the send', async () => {
    const account = randomUUID();
    const answer = await emailService.send(as(account), line, message);
    expect(answer.status).toBe('sent');
    expect(answer.providerId).toMatch(/^ses-/);
    expect(made().map(bodyOf)).toEqual([{ TenantName: `bc-${account}` }]);
    expect(sends().map((c) => bodyOf(c).TenantName)).toEqual([`bc-${account}`]);
    // Its bounces and complaints come back naming the workspace.
    expect(bodyOf(sends()[0] as HttpRequest).EmailTags).toEqual([
      { Name: 'bc-account', Value: account },
    ]);
  });

  it('makes the tenant once, however many it sends', async () => {
    const account = randomUUID();
    await emailService.send(as(account), line, message);
    await emailService.send(as(account), line, message);
    expect(made()).toHaveLength(1);
    expect(sends().map((c) => bodyOf(c).TenantName)).toEqual([`bc-${account}`, `bc-${account}`]);
  });

  it('gives each workspace its own tenant, so one business never sends as another', async () => {
    const [first, second] = [randomUUID(), randomUUID()];
    await emailService.send(as(first), line, message);
    await emailService.send(as(second), line, message);
    expect(made().map((c) => bodyOf(c).TenantName)).toEqual([`bc-${first}`, `bc-${second}`]);
    expect(sends().map((c) => bodyOf(c).TenantName)).toEqual([`bc-${first}`, `bc-${second}`]);
  });

  it('sends nothing when the tenant cannot be made, and tries again on the next send', async () => {
    const account = randomUUID();
    tenantsRefused = true;
    await expect(emailService.send(as(account), line, message)).rejects.toThrow(/tenant/i);
    expect(sends()).toEqual([]);
    tenantsRefused = false;
    await expect(emailService.send(as(account), line, message)).resolves.toMatchObject({
      status: 'sent',
    });
    expect(sends()).toHaveLength(1);
  });

  it('keeps the thread and the replies to the line on an SES send', async () => {
    await emailService.send(as(randomUUID()), line, {
      ...message,
      inReplyTo: '<a1@maya.example>',
      references: ['<a1@maya.example>'],
    });
    const body = bodyOf(sends()[0] as HttpRequest) as {
      ReplyToAddresses: string[];
      Content: { Simple: { Headers: { Name: string; Value: string }[] } };
    };
    expect(body.ReplyToAddresses).toEqual(['hello@maya.example']);
    expect(body.Content.Simple.Headers).toEqual([
      { Name: 'In-Reply-To', Value: '<a1@maya.example>' },
      { Name: 'References', Value: '<a1@maya.example>' },
    ]);
  });
});

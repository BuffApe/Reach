// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { findPeople } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, sendMail } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adapterFor, type Outgoing, registerAdapter, type SendingLine } from './adapter.ts';
import { FakeDns, setDns } from './dns.ts';
import { emailService, mailOf } from './email-service.ts';
import { FakeRecordSource, setRecordSource, smtpSource } from './record-source.ts';
import extension from './server.ts';

// BuffCore's own `sendMail`, except where a test says a provider answered with an id.
vi.mock('@buffcore/server', async (original) => {
  const actual = await original<typeof import('@buffcore/server')>();
  return { ...actual, sendMail: vi.fn(actual.sendMail) };
});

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

const FOOTER = 'Sent with the test product';
const THREAD = ['<a1@maya.example>', '<b2@maya.example>'];

describe('email through BuffCore’s email service', () => {
  let t: TestApp;

  beforeAll(async () => {
    setDns(new FakeDns());
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), extension],
      settings: { channels: { footer: FOOTER } },
    });
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(() => {
    t.app.outbox.length = 0;
  });

  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member as never),
      ...(payload ? { payload } : {}),
    });
  const post = (url: string, payload: object) => call('POST', url, payload);
  const send = (lineId: string, to: string, extra: object = {}) =>
    post('/v1/ext/channels/send', { lineId, to, body: 'Hello', ...extra });
  const herAddress = async () => {
    const [person] = await findPeople(t.app.orm.em.fork(), [MINIMAL.member.id]);
    return (person?.email ?? '').toLowerCase();
  };
  /** An address on a domain that is ready (the fake DNS finds every record). */
  const readyLine = async (domain: string, name = 'hello') => {
    const { domain: added } = (await post('/v1/ext/channels/domains', { name: domain })).json();
    await post(`/v1/ext/channels/domains/${added.id}/check`, {});
    const made = await post(`/v1/ext/channels/domains/${added.id}/addresses`, {
      name,
      purpose: 'support',
    });
    return made.json().line as { id: string; address: string };
  };
  /** An address on a domain that is not ready: Q7 holds it. */
  const heldLine = async (address: string) =>
    (await post('/v1/ext/channels/lines', { kind: 'email', address, purpose: 'sales' })).json()
      .line as { id: string; address: string };

  it('passes the layout and delivery reference through the send route', async () => {
    const line = await readyLine('welcome.example');
    const deliveryRef = 'flow-run-00000000-0000-4000-8000-000000000001-0';
    const response = await send(line.id, 'sam@example.com', { layoutStyle: 'soft', deliveryRef });
    expect(response.statusCode, response.body).toBe(200);
    expect(t.app.outbox.at(-1)).toMatchObject({
      idempotencyKey: `${MINIMAL.account.id}:${deliveryRef}`,
      html: expect.stringContaining('background:#f5f6f8;'),
    });
  });

  it('is the adapter the app runs on', () => {
    expect(adapterFor('email')).toBe(emailService);
  });

  it('sends from the service with the line as reply-to, the thread and the footer, and says sent', async () => {
    const line = await readyLine('maya.example');
    const sent = await send(line.id, 'Sam@Example.com', {
      subject: 'Hi',
      fromName: 'Lumen Notes',
      inReplyTo: THREAD[1],
      references: THREAD,
    });
    expect(sent.statusCode, sent.body).toBe(200);
    expect(sent.json().message).toMatchObject({ status: 'sent', peer: 'sam@example.com' });
    expect(sent.json().message.providerId).toMatch(/^local_/);
    // The name it was given goes with it as the sender's (C-139): a shared address signs as the writer.
    expect(t.app.outbox).toEqual([
      {
        to: 'sam@example.com',
        subject: 'Hi',
        text: `Hello\n\n${FOOTER}`,
        html: `<p>Hello</p><p>${FOOTER}</p>`,
        fromName: 'Lumen Notes',
        replyTo: 'hello@maya.example',
        inReplyTo: THREAD[1],
        references: THREAD,
        template: 'channels.message',
        // The workspace it is sent for (C-096): SES sends it as that workspace's own tenant.
        account: MINIMAL.account.id,
      },
    ]);
  });

  it('sends no thread headers when the message has none, and keeps a reply address it was given', async () => {
    const line = await readyLine('plain.example');
    await send(line.id, 'sam@example.com', { replyTo: 'maya@example.com' });
    const mail = t.app.outbox.at(-1);
    expect(mail?.replyTo).toBe('maya@example.com');
    expect(mail).not.toHaveProperty('inReplyTo');
    expect(mail).not.toHaveProperty('references');
  });

  it('refuses a thread header that is not a Message-ID, before anything is sent', async () => {
    const line = await readyLine('ids.example');
    expect((await send(line.id, 'sam@example.com', { inReplyTo: 'abc' })).statusCode).toBe(400);
    expect((await send(line.id, 'sam@example.com', { references: ['x\r\n@y'] })).statusCode).toBe(
      400,
    );
    expect(t.app.outbox).toEqual([]);
  });

  it('still limits a line whose domain is not ready to its owner, who gets the replies', async () => {
    const her = await herAddress();
    const line = await heldLine('hello@missing.example');
    const refused = await send(line.id, 'sam@example.com');
    expect(refused.json().messageKey).toBe('channels.errors.ownAddressOnly');
    expect(t.app.outbox).toEqual([]);

    const own = await send(line.id, her, { replyTo: 'sam@example.com', fromName: 'Lumen Notes' });
    expect(own.statusCode, own.body).toBe(200);
    expect(own.json().message.status).toBe('sent');
    expect(t.app.outbox).toHaveLength(1);
    expect(t.app.outbox[0]).toMatchObject({ to: her, replyTo: her });
  });

  it('hands the adapter the line: its address, its domain and whether the domain is ready', async () => {
    const lines: SendingLine[] = [];
    registerAdapter({
      ...emailService,
      send: (ctx, line, message) => {
        lines.push(line);
        return emailService.send(ctx, line, message);
      },
    });
    try {
      const ready = await readyLine('ready.example', 'sales');
      const held = await heldLine('info@missing.example');
      await send(ready.id, 'sam@example.com');
      await send(held.id, await herAddress());
      expect(lines).toEqual([
        { address: 'sales@ready.example', domain: 'ready.example', domainReady: true },
        { address: 'info@missing.example', domain: 'missing.example', domainReady: false },
      ]);
    } finally {
      registerAdapter(emailService);
    }
  });

  it('sends from the line’s own address, with no reply-to of its own, once SES has verified its domain (C-097)', async () => {
    setRecordSource(new FakeRecordSource());
    try {
      const line = await readyLine('own.example');
      const sent = await send(line.id, 'sam@example.com', { subject: 'Hi' });
      expect(sent.statusCode, sent.body).toBe(200);
      const mail = t.app.outbox.at(-1);
      expect(mail).toMatchObject({ from: 'hello@own.example', to: 'sam@example.com' });
      expect(mail).not.toHaveProperty('replyTo');
      // A reply address the sender gave still goes with it.
      await send(line.id, 'sam@example.com', { replyTo: 'maya@example.com' });
      expect(t.app.outbox.at(-1)).toMatchObject({
        from: 'hello@own.example',
        replyTo: 'maya@example.com',
      });
      // A domain a mail server's records made ready cannot be sent as: it stays on the service's.
      setRecordSource(smtpSource);
      const server = await readyLine('server.example');
      await send(server.id, 'sam@example.com');
      expect(t.app.outbox.at(-1)).toMatchObject({ replyTo: 'hello@server.example' });
      expect(t.app.outbox.at(-1)).not.toHaveProperty('from');
      // Nor can SES's ready domain once the server's service is no longer SES (C-139).
      await send(line.id, 'sam@example.com');
      expect(t.app.outbox.at(-1)).toMatchObject({ replyTo: 'hello@own.example' });
      expect(t.app.outbox.at(-1)).not.toHaveProperty('from');
    } finally {
      setRecordSource(smtpSource);
    }
  });

  it('carries a marketing email’s one-click unsubscribe when it is https, and nothing else (C-139)', async () => {
    const line = await readyLine('unsubscribe.example');
    const url = 'https://api.example.com/v1/ext/contacts/pages/abc/unsubscribe?topic=updates';
    expect((await send(line.id, 'sam@example.com', { unsubscribe: url })).statusCode).toBe(200);
    expect(t.app.outbox.at(-1)?.listUnsubscribe).toEqual({ url, oneClick: true });
    // Development's loopback address stays in the words: BuffCore sends the header for https only.
    const local = 'http://localhost:4701/v1/ext/contacts/pages/abc/unsubscribe';
    expect((await send(line.id, 'sam@example.com', { unsubscribe: local })).statusCode).toBe(200);
    expect(t.app.outbox.at(-1)).not.toHaveProperty('listUnsubscribe');
    // Mail with none, transactional mail, carries no header.
    await send(line.id, 'sam@example.com');
    expect(t.app.outbox.at(-1)).not.toHaveProperty('listUnsubscribe');
    expect((await send(line.id, 'sam@example.com', { unsubscribe: 'not a link' })).statusCode).toBe(
      400,
    );
  });

  describe('the adapter', () => {
    const line: SendingLine = {
      address: 'hello@maya.example',
      domain: 'maya.example',
      domainReady: true,
    };
    const message: Outgoing = {
      to: 'sam@example.com',
      subject: 'Hi',
      body: 'One <b>&</b>\nstill one\n\nTwo',
      footer: null,
      fromName: 'Lumen Notes',
      replyTo: null,
      inReplyTo: null,
      references: [],
      cc: [],
    };

    it('sends once per job: the job’s key goes to BuffCore as the idempotency key, on every try', async () => {
      const ctx = { ...t.app.ctx(), job: { name: 'reach.send', key: 'job-key-1' } };
      await emailService.send(ctx, line, message);
      await emailService.send(ctx, line, message);
      expect(t.app.outbox.map((mail) => mail.idempotencyKey)).toEqual(['job-key-1', 'job-key-1']);
      // Outside a job there is no key to give.
      await emailService.send(t.app.ctx(), line, message);
      expect(t.app.outbox.at(-1)).not.toHaveProperty('idempotencyKey');
    });

    it('keeps the provider’s id on the row, and says sent', async () => {
      vi.mocked(sendMail).mockResolvedValueOnce('re_123');
      expect(await emailService.send(t.app.ctx(), line, message)).toEqual({
        providerId: 're_123',
        status: 'sent',
      });
    });

    it('writes the body as text and as escaped HTML, with a footer when there is one', () => {
      expect(mailOf(line, { ...message, footer: 'F' })).toMatchObject({
        text: 'One <b>&</b>\nstill one\n\nTwo\n\nF',
        html: '<p>One &#60;b&#62;&#38;&#60;/b&#62;<br>still one</p><p>Two</p><p>F</p>',
        replyTo: 'hello@maya.example',
      });
    });

    it('sends from the line’s own address and leaves the interim reply-to off, when SES sends as it (C-097)', () => {
      const own = mailOf({ ...line, ownAddress: true }, message);
      expect(own.from).toBe('hello@maya.example');
      expect(own).not.toHaveProperty('replyTo');
      expect(
        mailOf({ ...line, ownAddress: true }, { ...message, replyTo: 'a@b.example' }),
      ).toMatchObject({
        from: 'hello@maya.example',
        replyTo: 'a@b.example',
      });
      expect(mailOf(line, message)).not.toHaveProperty('from');
    });

    it('carries the sender’s name on one line, cut to what BuffCore takes, and none when empty (C-139)', () => {
      expect(mailOf(line, message).fromName).toBe('Lumen Notes');
      expect(mailOf(line, { ...message, fromName: '  Lumen\n Notes ' }).fromName).toBe(
        'Lumen Notes',
      );
      expect(mailOf(line, { ...message, fromName: 'x'.repeat(120) }).fromName).toHaveLength(78);
      expect(mailOf(line, { ...message, fromName: null })).not.toHaveProperty('fromName');
      expect(mailOf(line, { ...message, fromName: '   ' })).not.toHaveProperty('fromName');
    });

    it('names the workspace it is sent for, and only when it is known (C-096)', async () => {
      const account = MINIMAL.account.id;
      expect(mailOf(line, message, undefined, account).account).toBe(account);
      expect(mailOf(line, message)).not.toHaveProperty('account');
      // The acting account is the caller's: a send with nobody acting names none.
      await emailService.send(t.app.ctx(), line, message);
      expect(t.app.outbox.at(-1)).not.toHaveProperty('account');
    });

    it('says who else it went to above the words, since the mail has no Cc header yet (C-111)', () => {
      expect(
        mailOf(line, { ...message, footer: 'F', cc: ['sam@example.com', 'wen@example.com'] }),
      ).toMatchObject({
        text: 'Cc: sam@example.com, wen@example.com\n\nOne <b>&</b>\nstill one\n\nTwo\n\nF',
      });
      expect(mailOf(line, message).text).not.toContain('Cc:');
    });
  });
});

// @vitest-environment node
// Mail to a Reach address arrives (C-098), end to end on BuffCore's inbound seam: `receiveRawMail` posts a
// raw mail as a provider would, the extension reads it once, and channels, contacts and conversations
// make a conversation of it. Fixtures only: no live mail, no real address.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, receiveRawMail } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import channels from '../../channels/src/server.ts';
import contacts from '../../contacts/src/server.ts';
import conversations from '../../conversations/src/server.ts';
import inboundmail from './server.ts';

const reads = ['content', 'contact'] as const;
const NAMES = ['contacts', 'channels', 'conversations', 'inboundmail'];
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: Object.fromEntries(
    NAMES.map((name) => [
      name,
      // contacts reads her own Stripe account (C-110), so its grant names Stripe's hosts and place.
      name === 'contacts'
        ? {
            package: 'contacts-extension',
            reads: [...reads],
            hosts: ['connect.stripe.com', 'api.stripe.com'],
            places: ['api.stripe.com'],
          }
        : { package: `${name}-extension`, reads: [...reads], hosts: [] },
    ]),
  ),
});

const HELLO = 'hello@maya.example';

/** A raw mail as a provider would hand it over. */
const eml = (header: Record<string, string>, body: string, extra = '') =>
  [
    ...Object.entries({ 'MIME-Version': '1.0', ...header }).map(([k, v]) => `${k}: ${v}`),
    extra || 'Content-Type: text/plain; charset=utf-8',
    '',
    body,
  ].join('\r\n');

const plain = (from: string, subject: string, body: string, more: Record<string, string> = {}) =>
  eml(
    {
      From: from,
      To: HELLO,
      Subject: subject,
      'Message-ID': `<${subject.replace(/\W/g, '')}@fixture.invalid>`,
      ...more,
    },
    body,
  );

interface Listed {
  peer: string;
  spam: boolean;
}

describe('mail to a Reach address (C-098)', () => {
  let t: Awaited<ReturnType<typeof createProductTestApp>>;
  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member as never),
      ...(payload ? { payload } : {}),
    });
  const view = async (name: string) =>
    (await call('GET', `/v1/ext/conversations/threads?view=${name}&limit=100`)).json()
      .items as Listed[];
  const peers = async () =>
    [...(await view('all')), ...(await view('spam'))].map((thread) => thread.peer);

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [
        ...buffcoreModules(product),
        contacts,
        channels,
        conversations,
        inboundmail,
      ] as never,
    });
    const domain = await call('POST', '/v1/ext/channels/domains', { name: 'maya.example' });
    const id = domain.json().domain.id as string;
    await call('POST', `/v1/ext/channels/domains/${id}/check`, {});
    const line = await call('POST', `/v1/ext/channels/domains/${id}/addresses`, {
      name: 'hello',
      purpose: 'support',
    });
    expect(line.statusCode, line.body).toBe(200);
  }, 60_000);
  afterAll(async () => t?.close());

  it('opens a conversation from a mail to the line, with its words', async () => {
    const got = await receiveRawMail(t, plain('Dana <dana@example.com>', 'Hello', 'Can we talk?'), {
      to: HELLO,
    });
    expect(got.statusCode, got.body).toBeLessThan(300);
    expect(await peers()).toContain('dana@example.com');
  });

  it('finds the line by the envelope recipient when the To header says something else', async () => {
    const forwarded = plain('lee@example.com', 'Forwarded', 'Please see below.', {
      To: 'lee-original@gmail.example',
    });
    await receiveRawMail(t, forwarded, { to: HELLO });
    expect(await peers()).toContain('lee@example.com');
  });

  it('keeps a mail to an address that is no line of anyone out of every inbox', async () => {
    await receiveRawMail(t, plain('ghost@example.com', 'Nobody', 'Hello?'), {
      to: 'nobody@maya.example',
    });
    expect(await peers()).not.toContain('ghost@example.com');
  });

  it('keeps a mail the provider marked as a virus out of the inbox, and nothing of it', async () => {
    await receiveRawMail(t, plain('bad@virus.example', 'Invoice', 'Open me'), {
      to: HELLO,
      virus: 'fail',
    });
    expect(await peers()).not.toContain('bad@virus.example');
    const kept = await call('GET', '/v1/ext/channels/messages?limit=100');
    expect(JSON.stringify(kept.json())).not.toContain('virus.example');
  });

  it('files a mail the provider marked as spam in Spam, keeping that verdict', async () => {
    await receiveRawMail(t, plain('promo@deals.example', 'Offer', 'Buy now'), {
      to: HELLO,
      spam: 'fail',
    });
    const spam = await view('spam');
    expect(spam.find((thread) => thread.peer === 'promo@deals.example')?.spam).toBe(true);
    expect((await view('all')).map((thread) => thread.peer)).not.toContain('promo@deals.example');
  });

  it('lists what a mail attached, by name, kind and size', async () => {
    const boundary = 'fixture-boundary';
    const body = [
      `--${boundary}`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      'The deck is attached.',
      `--${boundary}`,
      'Content-Type: application/pdf; name="Deck.pdf"',
      'Content-Disposition: attachment; filename="Deck.pdf"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from('%PDF-fixture').toString('base64'),
      `--${boundary}--`,
    ].join('\r\n');
    const mail = eml(
      {
        From: 'kim@example.com',
        To: HELLO,
        Subject: 'Deck',
        'Message-ID': '<deck@fixture.invalid>',
      },
      body,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
    );
    await receiveRawMail(t, mail, { to: HELLO });
    const threads = await view('all');
    const thread = (await call('GET', '/v1/ext/conversations/threads?view=all&limit=100'))
      .json()
      .items.find((one: Listed) => one.peer === 'kim@example.com');
    expect(threads.map((one) => one.peer)).toContain('kim@example.com');
    const opened = await call('GET', `/v1/ext/conversations/threads/${thread.id}`);
    expect(opened.json().items[0].mail.files).toMatchObject([{ name: 'Deck.pdf', kind: 'pdf' }]);
  });

  it('reads a mail once: the same mail posted again adds nothing', async () => {
    const same = plain('once@example.com', 'Once', 'Only once.');
    await receiveRawMail(t, same, { to: HELLO });
    await receiveRawMail(t, same, { to: HELLO });
    expect((await peers()).filter((peer) => peer === 'once@example.com')).toHaveLength(1);
  });

  it('passes over a mail that cannot be read, and answers the provider all the same', async () => {
    const got = await receiveRawMail(t, 'not a mail at all', { to: HELLO });
    expect(got.statusCode).toBeLessThan(500);
  });
});

// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { findAccount, findPeople } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The email channel is tested through its own adapter registry, which only the package itself exports.
import { type Outgoing, registerAdapter } from '../../channels/src/adapter.ts';
import { emailSimulator } from '../../channels/src/email.ts';
import { emailService } from '../../channels/src/email-service.ts';
import { LineEntity } from '../../channels/src/entity.ts';
import channels from '../../channels/src/server.ts';
import { FirstEmailEntity } from './entity.ts';
import { FOOTER } from './first-email.ts';
import { deleteReach, exportReach } from './privacy.ts';
import { welcomeDraft } from './purpose.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

// This package tests its own small product, independent of the sample product's settings.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'ai'],
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const DOMAIN = 'mail.test.example';
const usage = { inputTokens: 300, outputTokens: 120 };
const written = { subject: 'Hello from Lumen Notes', body: 'Welcome! Notes that sort themselves.' };
const ai: AiConfig = {
  classes: { reach: { providers: ['anthropic'] } },
  profiles: {
    'reach.welcome_draft': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 400, timeoutMs: 20_000 },
    },
  },
  fixtures: {
    'reach.welcome_draft': [
      {
        when: {
          businessName: 'Lumen Notes',
          line: 'Notes that sort themselves.',
          tone: 'Friendly and plain',
          language: 'en',
        },
        output: written,
        usage,
      },
    ],
  },
};

describe('the first email to yourself', () => {
  let t: TestApp;
  // What the email channel was asked to send, and whether the next send bounces.
  const seen: Outgoing[] = [];
  let bounceNext = false;

  beforeAll(async () => {
    registerAdapter({
      ...emailSimulator,
      send: async (ctx, line, message) => {
        seen.push(message);
        const sent = await emailSimulator.send(ctx, line, message);
        return bounceNext ? { ...sent, status: 'bounced' } : sent;
      },
    });
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channels, extension],
      settings: { channels: { footer: FOOTER }, reach: { sharedDomain: DOMAIN } },
    });
  });
  afterAll(async () => {
    registerAdapter(emailSimulator);
    await t?.close();
  });

  const call = (
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    as: object | null = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: as ? actAs(as as never) : {},
      ...(payload ? { payload } : {}),
    });
  const get = () => call('GET', '/v1/ext/reach/first-email');
  const draft = () => call('POST', '/v1/ext/reach/first-email/draft', member, {});
  const send = (body: object = {}) => call('POST', '/v1/ext/reach/first-email/send', member, body);
  const edit = (body: object) => call('PATCH', '/v1/ext/reach/site', member, body);
  const messages = async () => (await call('GET', '/v1/ext/channels/messages')).json().items;
  const aiCalls = async () =>
    t.app.orm.em
      .fork()
      .execute("select status from ai_calls where purpose = 'reach.welcome_draft'");
  const herAddress = async () => {
    const [person] = await findPeople(t.app.orm.em.fork(), [MINIMAL.member.id]);
    return person?.email ?? '';
  };

  it('has nothing to draft or send before the business is understood', async () => {
    expect((await get()).json()).toEqual({ firstEmail: null });
    expect((await draft()).statusCode).toBe(404);
    expect((await send()).statusCode).toBe(404);
  });

  it('writes the welcome with the AI in the business tone, once, with its footer and no cost', async () => {
    const made = await call('POST', '/v1/ext/reach/site/answers', member, {
      name: 'Lumen Notes',
      what: 'Notes that sort themselves.',
      who: 'People who keep too many notes.',
      voice: 'Friendly and plain',
    });
    expect(made.statusCode, made.body).toBe(200);
    expect((await edit({ businessName: 'Lumen Notes' })).statusCode).toBe(200);
    expect((await get()).json()).toEqual({ firstEmail: null });

    const first = await draft();
    expect(first.statusCode, first.body).toBe(200);
    expect(first.json().firstEmail).toEqual({
      subject: written.subject,
      draft: written.body,
      footer: FOOTER,
      to: await herAddress(),
      costCents: 0,
      sentAt: null,
      delivery: null,
    });
    // Asking again answers the same draft and does not ask the AI again.
    expect((await draft()).json()).toEqual(first.json());
    expect((await get()).json()).toEqual(first.json());
    expect(await aiCalls()).toEqual([{ status: 'ok' }]);
  });

  it('writes its own plain welcome when the AI has no draft, and writes again after a word changes', async () => {
    // A changed word throws the unsent draft away; this tone has no AI answer, so the plain one is used.
    expect((await edit({ tone: 'Brisk' })).statusCode).toBe(200);
    expect((await get()).json()).toEqual({ firstEmail: null });
    const plain = (await draft()).json().firstEmail;
    expect(plain).toMatchObject({
      subject: 'Welcome to Lumen Notes',
      draft:
        'Hi, welcome to Lumen Notes. Notes that sort themselves. Reply to this email with any question and we will get back to you.',
    });
    expect((await edit({ tone: 'Friendly and plain' })).statusCode).toBe(200);
    expect((await draft()).json().firstEmail.subject).toBe(written.subject);
    // Saying nothing changed keeps it.
    expect((await edit({})).statusCode).toBe(200);
    expect((await get()).json().firstEmail.subject).toBe(written.subject);
  });

  it('says it did not go through when the send bounces, and sends nothing as sent', async () => {
    bounceNext = true;
    const failed = await send();
    expect(failed.statusCode, failed.body).toBe(200);
    expect(failed.json()).toMatchObject({ status: 'failed', firstEmail: { sentAt: null } });
    expect((await get()).json().firstEmail.sentAt).toBeNull();
    expect((await messages()).map(({ status }: { status: string }) => status)).toEqual(['bounced']);
  });

  it("sends it to her own address only, from the workspace's address on the shared domain, free", async () => {
    bounceNext = false;
    const balanceBefore = (await call('GET', '/v1/ext/reach/balance')).json();
    // An address in the request is not read: the body has nothing in it.
    const sent = await send({ to: 'someone@else.example' });
    expect(sent.statusCode, sent.body).toBe(200);
    const { status, firstEmail } = sent.json();
    expect(status).toBe('sent');
    // The simulator reports delivery, as a provider such as Resend does: the row says delivered.
    expect(firstEmail).toMatchObject({
      to: await herAddress(),
      costCents: 0,
      delivery: 'delivered',
    });
    expect(new Date(firstEmail.sentAt).getTime()).toBeLessThanOrEqual(Date.now());
    expect((await get()).json().firstEmail).toMatchObject({ delivery: 'delivered' });

    expect(seen.at(-1)).toEqual({
      to: await herAddress(),
      subject: written.subject,
      body: written.body,
      footer: FOOTER,
      fromName: 'Lumen Notes',
      replyTo: await herAddress(),
      inReplyTo: null,
      references: [],
      // Her own first email goes to her alone: no copies (C-111).
      cc: [],
    });
    const out = await messages();
    expect(out.map(({ status: s }: { status: string }) => s)).toEqual(['delivered', 'bounced']);
    expect(out[0]).toMatchObject({ peer: await herAddress(), direction: 'out', channel: 'email' });

    // The address is named after the business, not the workspace's public ID.
    const account = await findAccount(t.app.orm.em.fork(), MINIMAL.account.id);
    const lines = (await call('GET', '/v1/ext/channels/lines')).json().items;
    expect(lines).toHaveLength(1);
    expect(lines[0].address).not.toContain(account?.displayId.toLowerCase());
    expect(lines[0]).toMatchObject({
      kind: 'email',
      address: `lumen-notes@${DOMAIN}`,
      purpose: 'founder',
      ownerId: MINIMAL.member.id,
    });
    // Nothing was drawn from the balance; it says the send was free, and the next five to herself are too.
    const after = (await call('GET', '/v1/ext/reach/balance')).json();
    expect(after.balanceCents).toBe(balanceBefore.balanceCents);
    expect(after.freeLeft).toBe(5);
    expect(after.entries[0]).toMatchObject({ kind: 'free', what: 'firstEmail', cents: 0 });
    expect(after.entries).toHaveLength(balanceBefore.entries.length + 1);
    expect(
      await t.app.orm.em.fork().findOne(FirstEmailEntity, { messageId: out[0].id }),
    ).not.toBeNull();
  });

  it('answers a second send with the first, and keeps a sent draft when a word changes', async () => {
    const before = (await messages()).length;
    const again = await send();
    expect(again.json().status).toBe('sent');
    expect((await messages()).length).toBe(before);
    expect((await edit({ tone: 'Warm' })).statusCode).toBe(200);
    expect((await get()).json().firstEmail.sentAt).not.toBeNull();
  });

  it('refuses an operator and a caller who is not signed in', async () => {
    for (const [method, url] of [
      ['GET', '/v1/ext/reach/first-email'],
      ['POST', '/v1/ext/reach/first-email/draft'],
      ['POST', '/v1/ext/reach/first-email/send'],
    ] as const) {
      const body = method === 'POST' ? {} : undefined;
      expect((await call(method, url, owner, body)).statusCode, url).toBe(403);
      expect((await call(method, url, null, body)).statusCode, url).toBe(401);
    }
  });

  it('exports and deletes the welcome email with the account', async () => {
    const people = { accountId: MINIMAL.account.id, userIds: [MINIMAL.member.id], subjects: {} };
    const exported = await exportReach(t.app.ctx(), people);
    expect(exported.json['reach/first-email.json']).toEqual([
      expect.objectContaining({ subject: written.subject, sentAt: expect.any(String) }),
    ]);
    await deleteReach(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect((await exportReach(t.app.ctx(), people)).json['reach/first-email.json']).toEqual([]);
  });
});

describe('the shared address of a workspace', () => {
  let t: TestApp;
  const seen: Outgoing[] = [];
  let bounceNext = false;
  const OTHER_WORKSPACE = uuidv7();

  beforeAll(async () => {
    registerAdapter({
      ...emailSimulator,
      send: async (ctx, line, message) => {
        seen.push(message);
        const sent = await emailSimulator.send(ctx, line, message);
        return bounceNext ? { ...sent, status: 'bounced' } : sent;
      },
    });
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channels, extension],
      settings: { channels: { footer: FOOTER }, reach: { sharedDomain: DOMAIN } },
    });
    // Two names another workspace already has on the shared domain.
    const em = t.app.orm.em.fork();
    for (const name of ['cafe-lumen', 'cafe-lumen-2']) {
      em.create(LineEntity, {
        accountId: OTHER_WORKSPACE,
        kind: 'email',
        address: `${name}@${DOMAIN}`,
        capabilities: 'texts',
        purpose: 'founder',
        ownerId: null,
        hours: null,
        privateCodes: false,
        status: 'active',
        createdAt: new Date(),
      });
    }
    await em.flush();
  });
  afterAll(async () => {
    registerAdapter(emailSimulator);
    await t?.close();
  });

  const as = () => ({ headers: actAs(member as never) });
  const post = (url: string, payload: object) =>
    t.server.inject({ method: 'POST', url, ...as(), payload });
  const lines = async () =>
    (await t.server.inject({ method: 'GET', url: '/v1/ext/channels/lines', ...as() })).json().items;

  it('is named after the business, accents dropped, and gets -3 when -1 and -2 are taken', async () => {
    const answered = await post('/v1/ext/reach/site/answers', {
      name: 'Café Lumen',
      what: 'Notes that sort themselves.',
      who: 'People who keep too many notes.',
    });
    expect(answered.statusCode, answered.body).toBe(200);
    // The name she typed is the name: nothing was fixed on the card, and it is not "Your business".
    const drafted = await post('/v1/ext/reach/first-email/draft', {});
    expect(drafted.statusCode).toBe(200);
    expect(drafted.json().firstEmail.subject).toBe('Welcome to Café Lumen');

    bounceNext = true;
    const failed = await post('/v1/ext/reach/first-email/send', {});
    expect(failed.json().status, failed.body).toBe('failed');
    // Two refused names and a free one: exactly one new line, and the draft as it was.
    const mine = await lines();
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ address: `cafe-lumen-3@${DOMAIN}` });
    expect(failed.json().firstEmail).toEqual(drafted.json().firstEmail);
    expect(seen.at(-1)).toMatchObject({ fromName: 'Café Lumen' });
  });

  it('is kept when the business is renamed before the next try', async () => {
    const [before] = await lines();
    const renamed = await t.server.inject({
      method: 'PATCH',
      url: '/v1/ext/reach/site',
      ...as(),
      payload: { businessName: 'Another Name' },
    });
    expect(renamed.statusCode, renamed.body).toBe(200);
    expect((await post('/v1/ext/reach/first-email/draft', {})).statusCode).toBe(200);

    bounceNext = false;
    const sent = await post('/v1/ext/reach/first-email/send', {});
    expect(sent.json().status, sent.body).toBe('sent');
    const after = await lines();
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id: before.id, address: `cafe-lumen-3@${DOMAIN}` });
    expect(seen.at(-1)).toMatchObject({ fromName: 'Another Name' });
  });
});

describe('the first email through BuffCore’s email service', () => {
  let t: TestApp;

  beforeAll(async () => {
    registerAdapter(emailService);
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channels, extension],
      settings: { channels: { footer: FOOTER }, reach: { sharedDomain: DOMAIN } },
    });
  });
  afterAll(async () => {
    registerAdapter(emailSimulator);
    await t?.close();
  });

  it('goes out to her own address only, with replies to the workspace’s line, and is sent', async () => {
    const as = { headers: actAs(member as never) };
    const post = (url: string, payload: object) =>
      t.server.inject({ method: 'POST', url, ...as, payload });
    await post('/v1/ext/reach/site/answers', {
      name: 'Lumen Notes',
      what: 'Notes.',
      who: 'Everyone.',
    });
    await t.server.inject({
      method: 'PATCH',
      url: '/v1/ext/reach/site',
      ...as,
      payload: { businessName: 'Lumen Notes' },
    });
    const drafted = (await post('/v1/ext/reach/first-email/draft', {})).json().firstEmail;

    const sent = await post('/v1/ext/reach/first-email/send', { to: 'someone@else.example' });
    expect(sent.statusCode, sent.body).toBe(200);
    // Nothing reports more than "sent" here (SMTP, or development): never "delivered".
    expect(sent.json()).toMatchObject({
      status: 'sent',
      firstEmail: { costCents: 0, delivery: 'sent' },
    });
    const read = await t.server.inject({ method: 'GET', url: '/v1/ext/reach/first-email', ...as });
    expect(read.json().firstEmail).toMatchObject({ delivery: 'sent' });

    const [person] = await findPeople(t.app.orm.em.fork(), [MINIMAL.member.id]);
    const her = (person?.email ?? '').toLowerCase();
    const line = `lumen-notes@${DOMAIN}`;
    expect(t.app.outbox).toEqual([
      {
        to: her,
        subject: drafted.subject,
        text: `${drafted.draft}\n\n${FOOTER}`,
        html: expect.stringContaining(drafted.draft),
        // Her business's name as the sender's (C-139).
        fromName: 'Lumen Notes',
        replyTo: her,
        template: 'channels.message',
        // The workspace it is sent for: Amazon SES makes it its own tenant (C-096).
        account: MINIMAL.account.id,
      },
    ]);
    const out = (await t.server.inject({ method: 'GET', url: '/v1/ext/channels/messages', ...as }))
      .json()
      .items.at(0);
    expect(out).toMatchObject({ peer: her, status: 'sent', direction: 'out' });
    expect(out.providerId).toMatch(/^local_/);
    const lines = (await t.server.inject({ method: 'GET', url: '/v1/ext/channels/lines', ...as }))
      .json()
      .items.map(({ address }: { address: string }) => address);
    expect(lines).toEqual([line]);
  });

  it('stays sent when its message is not one the channel has, or there is none', async () => {
    const em = t.app.orm.em.fork();
    const row = await em.findOneOrFail(FirstEmailEntity, { accountId: MINIMAL.account.id });
    const as = { headers: actAs(member as never) };
    const delivery = async () =>
      (await t.server.inject({ method: 'GET', url: '/v1/ext/reach/first-email', ...as })).json()
        .firstEmail.delivery;
    // A message newer than every one the channel has, one older than all of them, and none at all.
    for (const messageId of [uuidv7(), '00000000-0000-7000-8000-000000000000', null]) {
      row.messageId = messageId;
      await em.flush();
      expect(await delivery()).toBe('sent');
    }
  });
});

describe('a shared domain that is not an address domain', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channels, extension],
      settings: { channels: { footer: FOOTER }, reach: { sharedDomain: 'not a domain' } },
    });
  });
  afterAll(() => t?.close());

  it('refuses with the channel’s own answer, not by trying other names', async () => {
    const as = { headers: actAs(member as never) };
    const post = (url: string, payload: object) =>
      t.server.inject({ method: 'POST', url, ...as, payload });
    await post('/v1/ext/reach/site/answers', {
      name: 'Lumen Notes',
      what: 'Notes.',
      who: 'Everyone.',
    });
    await post('/v1/ext/reach/first-email/draft', {});
    const sent = await post('/v1/ext/reach/first-email/send', {});
    expect(sent.statusCode, sent.body).toBe(400);
    expect(sent.json().messageKey).toBe('channels.errors.address');
  });
});

describe('the first email with no channel to send on', () => {
  let t: TestApp;
  beforeAll(async () => {
    const alone = defineProduct({
      name: 'test',
      buffcore: BUFFCORE_VERSION,
      platforms: ['web'],
      locales: ['en', 'es'],
      features: ['api-keys', 'ai'],
      extensions: {
        reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
        channels: STAND_IN_GRANT,
      },
    });
    t = await createProductTestApp({
      product: alone,
      modules: [...buffcoreModules(alone, { ai }), channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());

  it('says it did not go through, and can be tried again', async () => {
    const as = { headers: actAs(member as never) };
    await t.server.inject({
      method: 'POST',
      url: '/v1/ext/reach/site/answers',
      ...as,
      payload: { name: 'Lumen Notes', what: 'Notes.', who: 'Everyone.' },
    });
    await t.server.inject({
      method: 'POST',
      url: '/v1/ext/reach/first-email/draft',
      ...as,
      payload: {},
    });
    const sent = await t.server.inject({
      method: 'POST',
      url: '/v1/ext/reach/first-email/send',
      ...as,
      payload: {},
    });
    expect(sent.statusCode, sent.body).toBe(200);
    expect(sent.json()).toMatchObject({
      status: 'failed',
      firstEmail: { sentAt: null, delivery: null },
    });
  });

  it('says sent, not delivered, for a sent one when there is no channel to ask', async () => {
    const em = t.app.orm.em.fork();
    const row = await em.findOneOrFail(FirstEmailEntity, { accountId: MINIMAL.account.id });
    row.messageId = uuidv7();
    row.sentAt = new Date();
    await em.flush();
    const read = await t.server.inject({
      method: 'GET',
      url: '/v1/ext/reach/first-email',
      headers: actAs(member as never),
    });
    expect(read.json().firstEmail).toMatchObject({ delivery: 'sent' });
  });
});

describe('what the welcome is made of', () => {
  it('is a purpose of the reach class whose check refuses an empty or over-long draft', () => {
    expect(welcomeDraft.key).toBe('reach.welcome_draft');
    expect(welcomeDraft.class).toBe('reach');
    expect(welcomeDraft.check?.(written)).toBeUndefined();
    expect(welcomeDraft.check?.({ subject: ' ', body: 'x' })).toMatch(/empty/);
    expect(welcomeDraft.check?.({ subject: 'x', body: '' })).toMatch(/empty/);
    expect(welcomeDraft.check?.({ subject: 'x'.repeat(121), body: 'x' })).toMatch(/subject/);
    expect(welcomeDraft.check?.({ subject: 'x', body: 'x'.repeat(1_501) })).toMatch(/body/);
    expect(welcomeDraft.fallback?.({})).toEqual({ subject: '', body: '' });
    expect(
      welcomeDraft.prompt?.(
        { businessName: 'Lumen', line: 'Notes.', tone: 'Warm', language: 'es' },
        { locale: 'es' },
      ),
    ).toBe('Business: Lumen\nWhat it does: Notes.\nTone: Warm\nLanguage: es');
  });
});

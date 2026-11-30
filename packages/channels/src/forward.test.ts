// @vitest-environment node
// Keep using Gmail or Outlook (C-099): the Reach address to forward to, Gmail's confirmation caught with
// its code, a test email that comes back through forwarding, and the line kept. Nothing logs in to a
// mailbox and no password exists: the test sends through a fake adapter and every arrival is played with
// the inbound simulator, so no live mail and no real address. The clock is fixed.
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
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import contacts from '../../contacts/src/server.ts';
import conversations from '../../conversations/src/server.ts';
import { type Outgoing, registerAdapter } from './adapter.ts';
import { emailSimulator } from './email.ts';
import { getForwarding, keepForwarding, testForwarding } from './forward-contract.ts';
import { GMAIL_SENDER, gmailConfirmation, newToken, tokenOf } from './forward-mail.ts';
import { exportChannels } from './privacy.ts';
import extension from './server.ts';
import { simulateInbound } from './simulate-inbound.ts';
import { asWatcher, identity, seedTeam } from './test/members.ts';

const reads = ['content', 'contact'] as const;
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: Object.fromEntries(
    ['contacts', 'channels', 'conversations'].map((name) => [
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

const BASE = '/v1/ext/channels';
const ACCOUNT = member.accountIds?.[0] as string;
const REACH = 'lumen-notes@send.reach.example';
/** The one moment the clock is held at, so ids and times fall in the order the steps ran. */
const DAY = new Date('2026-11-20T10:00:00Z');
const CODE = '612845903';

describe('keep using Gmail or Outlook (C-099)', () => {
  let t: TestApp;
  let hers: string;
  let minute = 0;
  const seen: Outgoing[] = [];

  beforeAll(async () => {
    registerAdapter({
      ...emailSimulator,
      send: async (ctx, line, message) => {
        seen.push(message);
        return emailSimulator.send(ctx, line, message);
      },
    });
    t = await createProductTestApp({
      product,
      modules: [
        ...buffcoreModules(product, { identity }),
        contacts,
        extension,
        conversations,
      ] as never,
      settings: { channels: { footer: null } },
    });
    await seedTeam(t);
    const [person] = await findPeople(t.app.orm.em.fork(), [MINIMAL.member.id]);
    hers = person?.email ?? '';
  }, 60_000);
  afterAll(async () => {
    registerAdapter(emailSimulator);
    await t?.close();
  });
  // Each step is a minute after the one before, on a clock that does not run by itself.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    minute += 1;
    vi.setSystemTime(new Date(DAY.getTime() + minute * 60_000));
  });
  afterEach(() => vi.useRealTimers());

  const call = (method: 'GET' | 'POST', url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const state = (from = '', who: object = member) =>
    call('GET', `${BASE}/forwarding${from ? `?from=${encodeURIComponent(from)}` : ''}`, who);
  const test = (from: string, who: object = member) =>
    call('POST', `${BASE}/forwarding/test`, who, { from });
  const keep = (from: string, provider = 'gmail', who: object = member) =>
    call('POST', `${BASE}/forwarding`, who, { from, provider });
  const arrive = (mail: Partial<Parameters<typeof simulateInbound>[2]>) =>
    simulateInbound(t.app, ACCOUNT, {
      to: REACH,
      from: 'dana@example.com',
      body: 'Hello',
      ...mail,
    });
  const confirmation = (mailbox: string, extra: object = {}) =>
    arrive({
      from: GMAIL_SENDER,
      subject: `Gmail Forwarding Confirmation - Receive Mail from ${mailbox}`,
      body: `${mailbox} has requested to automatically forward mail to your email address ${REACH}. Confirmation code: ${CODE}`,
      ...extra,
    });
  const threads = async (view = 'all') =>
    (await call('GET', `/v1/ext/conversations/threads?view=${view}&limit=100`)).json().items as {
      peer: string;
    }[];
  const lastSubject = () => seen.at(-1)?.subject ?? '';

  it('has no Reach address to forward to before the first email was sent', async () => {
    const none = await state();
    expect(none.statusCode).toBe(400);
    expect(none.json().messageKey).toBe('channels.errors.noReachAddress');
    expect((await test(hers)).statusCode).toBe(400);
    expect((await keep(hers)).statusCode).toBe(400);
    const added = await call('POST', `${BASE}/lines`, member, {
      kind: 'email',
      address: REACH,
      purpose: 'founder',
    });
    expect(added.statusCode, added.body).toBe(200);
    // A line she did not forward anything into says so.
    expect(added.json().line).toMatchObject({ forwardedFrom: null, forwardedVia: null });
  });

  it('says where forwarding stands: her Reach address, and nothing done yet', async () => {
    const answer = await state(hers);
    expect(answer.statusCode, answer.body).toBe(200);
    expect(answer.json().forwarding).toEqual({
      reach: REACH,
      code: null,
      test: 'none',
      kept: null,
    });
    // A mailbox that is no address is no question: it is only left unasked.
    expect((await state('not an address')).json().forwarding.test).toBe('none');
  });

  it('sends a test email from the Reach address to her mailbox, with a token the copy brings back', async () => {
    const sent = await test(hers);
    expect(sent.statusCode, sent.body).toBe(200);
    expect(sent.json().forwarding.test).toBe('missing');
    expect(seen.at(-1)).toMatchObject({ to: hers.toLowerCase() });
    expect(lastSubject()).toMatch(/^Reach test email \[fwd-[0-9a-f]{8}\]$/);
    expect(seen.at(-1)?.body).toContain(REACH);
    expect((await state(hers)).json().forwarding.test).toBe('missing');
    // Another mailbox has had no test.
    expect((await state('other@example.com')).json().forwarding.test).toBe('none');
  });

  it('sends to nobody else while the Reach address sends only to its owner', async () => {
    const before = seen.length;
    const refused = await test('someone@example.com');
    expect(refused.statusCode).toBe(400);
    expect(refused.json().messageKey).toBe('channels.errors.ownAddressOnly');
    const bad = await test('nobody');
    expect(bad.json().messageKey).toBe('channels.errors.address');
    expect(seen.length).toBe(before);
  });

  it('lets a Watcher look and nothing more', async () => {
    expect((await state(hers, asWatcher)).statusCode).toBe(200);
    expect((await test(hers, asWatcher)).statusCode).toBe(403);
    expect((await keep(hers, 'gmail', asWatcher)).statusCode).toBe(403);
  });

  it('catches Gmail’s confirmation for the mailbox, shows its code and opens no conversation', async () => {
    expect(await confirmation(hers)).toBe('stored');
    expect((await state(hers)).json().forwarding.code).toBe(CODE);
    // The code is for the mailbox it names: another mailbox sees none.
    expect((await state('other@example.com')).json().forwarding.code).toBeNull();
    expect((await threads()).map((x) => x.peer)).not.toContain(GMAIL_SENDER);
  });

  it('takes a confirmation only from Gmail, only unflagged, and a newer one over an older', async () => {
    const other = 'sam@example.com';
    // Someone else posing as Google's sender gets no code, and is only a mail from them.
    await arrive({
      from: 'not-google@example.com',
      subject: `Gmail Forwarding Confirmation - Receive Mail from ${other}`,
      body: `Confirmation code: ${CODE}`,
    });
    expect((await state(other)).json().forwarding.code).toBeNull();
    // Gmail's own, but flagged as spam or from a sender the provider could not confirm: no code.
    await confirmation(other, { checks: { spam: true } });
    await confirmation(other, { checks: { sender: 'unconfirmed' } });
    expect((await state(other)).json().forwarding.code).toBeNull();
    // A fresh one for the mailbox wins.
    vi.setSystemTime(new Date(DAY.getTime() + (minute + 30) * 60_000));
    await confirmation(hers, { body: 'Confirmation code: 111222333' });
    expect((await state(hers)).json().forwarding.code).toBe('111222333');
  });

  it('refuses to keep the line before the test came back', async () => {
    const refused = await keep(hers);
    expect(refused.statusCode).toBe(400);
    expect(refused.json().messageKey).toBe('channels.errors.forwardNotBack');
    expect((await state(hers)).json().forwarding.kept).toBeNull();
  });

  it('knows the test came back by its token, however forwarding changed the subject', async () => {
    // A mail that only looks like a test is just mail: it opens a conversation.
    await arrive({ from: 'prank@example.com', subject: 'Reach test email [fwd-deadbeef]' });
    expect((await threads()).map((x) => x.peer)).toContain('prank@example.com');
    expect((await state(hers)).json().forwarding.test).toBe('missing');
    // The copy that came back, with "Fwd:" in front, from the Reach address itself.
    expect(await arrive({ from: REACH, subject: `Fwd: ${lastSubject()}` })).toBe('stored');
    expect((await state(hers)).json().forwarding.test).toBe('arrived');
    expect((await threads()).map((x) => x.peer)).not.toContain(REACH);
  });

  it('sends the test again and waits for that one, not the one before', async () => {
    const again = await test(hers);
    expect(again.json().forwarding.test).toBe('missing');
    await arrive({ from: REACH, subject: lastSubject() });
    expect((await state(hers)).json().forwarding.test).toBe('arrived');
  });

  it('keeps the line forwarded from her mailbox and provider, once, and says so', async () => {
    const kept = await keep(` ${hers.toUpperCase()} `, 'gmail');
    expect(kept.statusCode, kept.body).toBe(200);
    const { lineId, ...rest } = kept.json().forwarding.kept;
    expect(rest).toEqual({ from: hers.toLowerCase(), provider: 'gmail' });
    expect(kept.json().forwarding).toMatchObject({
      reach: REACH,
      test: 'arrived',
      code: '111222333',
    });
    const lines = (await call('GET', `${BASE}/lines`)).json().items;
    expect(lines.find((l: { id: string }) => l.id === lineId)).toMatchObject({
      address: REACH,
      forwardedFrom: hers.toLowerCase(),
      forwardedVia: 'gmail',
    });
    // Asking again for the same changes nothing; the answer needs no mailbox once it is kept.
    expect((await keep(hers, 'gmail')).statusCode).toBe(200);
    expect((await state()).json().forwarding.kept).toMatchObject({ from: hers.toLowerCase() });
  });

  it('keeps what it was tested with: no other mailbox or provider, and no test to another', async () => {
    const other = await keep('other@example.com', 'gmail');
    expect(other.json().messageKey).toBe('channels.errors.forwardKept');
    const provider = await keep(hers, 'outlook');
    expect(provider.json().messageKey).toBe('channels.errors.forwardKept');
    const before = seen.length;
    const test2 = await test('other@example.com');
    expect(test2.json().messageKey).toBe('channels.errors.forwardKept');
    expect(seen.length).toBe(before);
  });

  it('still opens a conversation for the customer mail that is forwarded in', async () => {
    expect(await arrive({ from: 'priya@example.com', subject: 'Pricing?' })).toBe('stored');
    expect((await threads()).map((x) => x.peer)).toContain('priya@example.com');
  });

  it('holds the mailbox in the account’s export', async () => {
    const ctx = t.app.ctx({ actor: null });
    const { json } = await exportChannels(ctx, { accountId: ACCOUNT } as never);
    const exported = json['channels/lines.json'] as { address: string; forwardedFrom: string }[];
    expect(exported.find((l) => l.address === REACH)?.forwardedFrom).toBe(hers.toLowerCase());
  });

  it('takes an address and a provider and nothing that could be a password', () => {
    expect(Object.keys(keepForwarding.body.shape)).toEqual(['from', 'provider']);
    expect(Object.keys(testForwarding.body.shape)).toEqual(['from']);
    expect(Object.keys(getForwarding.query.shape)).toEqual(['from']);
  });
});

describe('forwarding’s own mail, read as it comes', () => {
  it('reads Gmail’s confirmation in any language: its mailbox from the subject, its nine-digit code', () => {
    expect(
      gmailConfirmation(
        GMAIL_SENDER,
        'Confirmación de reenvío de Gmail - Recibir correo de Maya.Torres@Gmail.example.',
        'Código de confirmación: 612845903\nhttps://mail-settings.example/vf-12345678901',
      ),
    ).toEqual({ mailbox: 'maya.torres@gmail.example', code: '612845903' });
    expect(gmailConfirmation('someone@example.com', 'x@y.example', CODE)).toBeNull();
    expect(gmailConfirmation(GMAIL_SENDER, 'No mailbox here', CODE)).toBeNull();
    expect(gmailConfirmation(GMAIL_SENDER, 'a@b.example', 'no code')).toBeNull();
    expect(gmailConfirmation(GMAIL_SENDER, 'a@b.example', 'code 1234567890')).toBeNull();
  });

  it('makes a token a test email carries and reads it back', () => {
    const token = newToken();
    expect(token).toMatch(/^fwd-[0-9a-f]{8}$/);
    expect(tokenOf(`Fwd: Reach test email [${token}]`)).toBe(token);
    expect(tokenOf('Welcome')).toBeNull();
  });
});

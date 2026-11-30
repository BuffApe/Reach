// @vitest-environment node
// Mail to her own domain lands where it belongs (C-101): on the line its address names, on the
// subdomain too, in Shared when "Catch everything else" is on, and otherwise back to its sender.
// And what a line sends on a subdomain domain still comes from the main domain, with a Reply-To there.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member } from '@buffcore/modules/testing';
import { type Actor, BUFFCORE_VERSION, defineExtension, useAction } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import contacts from '../../contacts/src/server.ts';
import conversations from '../../conversations/src/server.ts';
import { FakeDns, setDns } from './dns.ts';
import { FakeRecordSource, setRecordSource, smtpSource } from './record-source.ts';
import channels from './server.ts';

const reads = ['content', 'contact'] as const;
const probe = defineExtension({
  key: 'probe',
  description: 'Stands in for the inbound-mail extension: it asks channels to take a mail, by key.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [...reads],
  hosts: [],
  uses: ['channels.take_mail'],
});
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: Object.fromEntries(
    ['contacts', 'channels', 'conversations', 'probe'].map((name) => [
      name,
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
const inboundCaller = (): Actor => ({ kind: 'machine', id: uuidv7(), intakeOf: 'channels' });

describe('mail to her own domain lands where it belongs (C-101)', () => {
  let t: Awaited<ReturnType<typeof createProductTestApp>>;
  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member as never),
      ...(payload ? { payload } : {}),
    });
  const take = async (body: object) => {
    const ctx = { ...t.app.ctx({ actor: inboundCaller() }), extension: 'probe' };
    const answer = await useAction(ctx, 'channels.take_mail', { body });
    await ctx.em.flush();
    return answer;
  };
  /** The mail from a sender the provider confirmed, which is the only kind that is written back to. */
  const mail = (to: string[], from = 'dana@example.com', more: object = {}) => ({
    envelopeTo: to,
    from,
    subject: 'Hello',
    body: 'Can we talk?',
    checks: { sender: 'confirmed' },
    ...more,
  });
  /** Which line each person's mail landed on. */
  const landed = async () => {
    const { items } = (await call('GET', `${BASE}/messages?direction=in&limit=100`)).json();
    return new Map<string, string>(
      items.map((m: { peer: string; lineId: string }) => [m.peer, m.lineId]),
    );
  };
  /** A domain whose sending is ready, with a shared address, its first, and one of her own. */
  const domainWith = async (name: string, way: object) => {
    const { domain } = (await call('POST', `${BASE}/domains`, { name })).json();
    const id = domain.id as string;
    await call('POST', `${BASE}/domains/${id}/check`, {});
    const line = async (local: string, own = false) =>
      (
        await call('POST', `${BASE}/domains/${id}/addresses`, {
          name: local,
          purpose: own ? 'founder' : 'support',
          ...(own ? { own } : {}),
        })
      ).json().line as { id: string; address: string };
    const hello = await line('hello');
    const support = await line('support');
    const maya = await line('maya', true);
    const started = await call('POST', `${BASE}/domains/${id}/receive`, way);
    expect(started.statusCode, started.body).toBe(200);
    await call('POST', `${BASE}/domains/${id}/check`, {});
    return { id, hello, support, maya };
  };
  const catchAll = (id: string, on: boolean) =>
    call('POST', `${BASE}/domains/${id}/catch-all`, { on });

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, channels, conversations, probe] as never,
    });
  }, 60_000);
  afterAll(async () => {
    setDns(new FakeDns());
    setRecordSource(smtpSource);
    await t?.close();
  });
  beforeEach(() => {
    setDns(new FakeDns());
    setRecordSource(new FakeRecordSource());
    t.app.outbox.length = 0;
  });

  describe('the whole domain', () => {
    let whole: Awaited<ReturnType<typeof domainWith>>;
    beforeAll(async () => {
      setRecordSource(new FakeRecordSource());
      whole = await domainWith('whole.example', { way: 'domain' });
    });

    it('lands an address that is a line on it, a teammate’s own included', async () => {
      expect(await take(mail(['hello@whole.example'], 'ed@example.com'))).toEqual({
        done: { lines: 1 },
      });
      expect(await take(mail(['MAYA@whole.example'], 'flo@example.com'))).toEqual({
        done: { lines: 1 },
      });
      const seen = await landed();
      expect(seen.get('ed@example.com')).toBe(whole.hello.id);
      expect(seen.get('flo@example.com')).toBe(whole.maya.id);
      expect(t.app.outbox).toEqual([]);
    });

    it('sends back mail to an address nobody made, with a plain bounce, while the catch-all is off', async () => {
      const answer = await take(mail(['jobs@whole.example'], 'lee@example.com'));
      expect(answer).toEqual({ done: { lines: 0, bounced: 1 } });
      expect(t.app.outbox).toHaveLength(1);
      expect(t.app.outbox[0]).toMatchObject({
        to: 'lee@example.com',
        subject: 'Your email could not be delivered',
        template: 'channels.bounce',
      });
      expect(t.app.outbox[0]?.text).toContain('jobs@whole.example');
      expect((await landed()).has('lee@example.com')).toBe(false);
    });

    it('writes back only to a sender the provider confirmed, and never to a machine', async () => {
      const to = ['jobs@whole.example'];
      for (const [from, more] of [
        ['ghost@example.com', { checks: { sender: 'unconfirmed' } }],
        // The provider did not check the sender at all.
        ['ghost@example.com', { checks: {} }],
        ['ghost@example.com', { checks: { sender: 'confirmed', spam: true } }],
        ['ghost@example.com', { checks: { sender: 'confirmed', virus: true } }],
        ['MAILER-DAEMON@example.com', {}],
        ['no-reply@example.com', {}],
        ['postmaster@example.com', {}],
        ['not an address', {}],
      ] as const) {
        expect(await take(mail(to, from, more)), `${from} ${JSON.stringify(more)}`).toEqual({
          done: { lines: 0 },
        });
      }
      expect(t.app.outbox).toEqual([]);
    });

    it('lands it in Shared, the team’s first shared address, once the catch-all is on', async () => {
      expect((await catchAll(whole.id, true)).statusCode).toBe(200);
      const answer = await take(
        mail(['jobs@whole.example', 'press@whole.example'], 'kim@example.com'),
      );
      // Two addresses nobody made are one mail on one line.
      expect(answer).toEqual({ done: { lines: 1 } });
      expect((await landed()).get('kim@example.com')).toBe(whole.hello.id);
      expect(t.app.outbox).toEqual([]);
      await catchAll(whole.id, false);
      expect(await take(mail(['jobs@whole.example'], 'kim@example.com'))).toEqual({
        done: { lines: 0, bounced: 1 },
      });
    });

    it('leaves alone an address on a domain it does not receive for', async () => {
      expect(await take(mail(['hello@elsewhere.example']))).toEqual({ done: { lines: 0 } });
      // Not an address at all: nothing to place, nothing to send back.
      expect(await take(mail(['not-an-address']))).toEqual({ done: { lines: 0 } });
      expect(t.app.outbox).toEqual([]);
    });
  });

  describe('a subdomain', () => {
    let sub: Awaited<ReturnType<typeof domainWith>>;
    beforeAll(async () => {
      setRecordSource(new FakeRecordSource());
      sub = await domainWith('sub.example', { way: 'subdomain', name: 'help' });
    });

    it('lands every line’s address there on that line, each member’s and each shared one', async () => {
      const to = {
        'ann@example.com': ['hello@help.sub.example', sub.hello.id],
        'bo@example.com': ['SUPPORT@HELP.sub.example', sub.support.id],
        'cai@example.com': ['maya@help.sub.example', sub.maya.id],
      } as const;
      for (const [from, [address]] of Object.entries(to)) {
        expect(await take(mail([address], from))).toEqual({ done: { lines: 1 } });
      }
      const seen = await landed();
      for (const [from, [, line]] of Object.entries(to)) expect(seen.get(from)).toBe(line);
    });

    it('still takes mail forwarded to a line’s own address on the main domain', async () => {
      expect(await take(mail(['hello@sub.example'], 'cy@example.com'))).toEqual({
        done: { lines: 1 },
      });
      expect((await landed()).get('cy@example.com')).toBe(sub.hello.id);
    });

    it('sends back an address nobody made on the subdomain, or lands it in Shared with the catch-all', async () => {
      expect(await take(mail(['jobs@help.sub.example'], 'di@example.com'))).toEqual({
        done: { lines: 0, bounced: 1 },
      });
      await catchAll(sub.id, true);
      expect(await take(mail(['jobs@help.sub.example'], 'di@example.com'))).toEqual({
        done: { lines: 1 },
      });
      expect((await landed()).get('di@example.com')).toBe(sub.hello.id);
    });

    it('sends from the main domain with a Reply-To on the subdomain, once it is right', async () => {
      const send = (lineId: string, extra: object = {}) =>
        call('POST', `${BASE}/send`, { lineId, to: 'sam@example.com', body: 'Hi', ...extra });
      expect((await send(sub.maya.id)).statusCode).toBe(200);
      expect(t.app.outbox.at(-1)).toMatchObject({
        from: 'maya@sub.example',
        replyTo: 'maya@help.sub.example',
      });
      // A reply address she gave stays hers.
      await send(sub.hello.id, { replyTo: 'dana@example.com' });
      expect(t.app.outbox.at(-1)).toMatchObject({
        from: 'hello@sub.example',
        replyTo: 'dana@example.com',
      });
      await send(sub.hello.id);
      expect(t.app.outbox.at(-1)).toMatchObject({ replyTo: 'hello@help.sub.example' });
    });
  });

  describe('replies on the whole domain, and before it is right', () => {
    it('come to the line’s own address on the whole domain', async () => {
      const whole = await domainWith('own-whole.example', { way: 'domain' });
      await call('POST', `${BASE}/send`, {
        lineId: whole.maya.id,
        to: 'sam@example.com',
        body: 'Hi',
      });
      const sent = t.app.outbox.at(-1);
      expect(sent).toMatchObject({ from: 'maya@own-whole.example' });
      expect(sent).not.toHaveProperty('replyTo');
    });

    it('have no Reply-To on a subdomain until its record is found', async () => {
      const { domain } = (await call('POST', `${BASE}/domains`, { name: 'later.example' })).json();
      await call('POST', `${BASE}/domains/${domain.id}/check`, {});
      const made = await call('POST', `${BASE}/domains/${domain.id}/addresses`, {
        name: 'maya',
        purpose: 'founder',
        own: true,
      });
      await call('POST', `${BASE}/domains/${domain.id}/receive`, {
        way: 'subdomain',
        name: 'help',
      });
      await call('POST', `${BASE}/send`, {
        lineId: made.json().line.id,
        to: 'sam@example.com',
        body: 'Hi',
      });
      expect(t.app.outbox.at(-1)).not.toHaveProperty('replyTo');
    });
  });
});

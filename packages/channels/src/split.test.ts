// @vitest-environment node
// Keeping Google Workspace, Microsoft 365 or Zoho for some inboxes (C-117): the route names only the
// addresses she brings here and the test address; the test mail goes through Reach's own sending (the
// fake one) to an address nobody has, and arrives, is sent back or is lost; freeing up is last.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { type Actor, BUFFCORE_VERSION, defineExtension, useAction } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FakeDns, setDns } from './dns.ts';
import { DomainRecordEntity, LineEntity } from './entity.ts';
import { FakeRecordSource, setRecordSource, smtpSource } from './record-source.ts';
import channels from './server.ts';
import { simulateReceive } from './simulate-inbound.ts';
import { routeText } from './split-route.ts';
import { asTeammate, identity, seedTeam } from './test/members.ts';
import { WAIT_MS } from './vocabulary.ts';

const probe = defineExtension({
  key: 'probe',
  description: 'Stands in for the inbound-mail extension: it asks channels to take a mail, by key.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content', 'contact'],
  hosts: [],
  uses: ['channels.take_mail'],
});
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    probe: { package: 'probe-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const BASE = '/v1/ext/channels';
const HOST = 'inbound-smtp.us-east-1.amazonaws.com';
const GOOGLE = ['1 aspmx.l.google.com', '5 alt1.aspmx.l.google.com'];
const M365 = ['0 lumen-example.mail.protection.outlook.com'];
const ZOHO = ['10 mx.zoho.com', '20 mx2.zoho.com'];
const inboundCaller = (): Actor => ({ kind: 'machine', id: uuidv7(), intakeOf: 'channels' });

type Split = {
  family: string;
  host: string;
  route: string;
  test: string;
  state: string;
  why: string | null;
  sent: string | null;
  kept: string[];
};

describe('keeping her provider for some inboxes (C-117)', () => {
  let t: TestApp;
  let dns: FakeDns;
  let source: FakeRecordSource;
  const account = member.accountIds?.[0] as string;

  const call = (method: 'GET' | 'POST', url: string, payload?: object, who: object = member) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const take = async (body: object) => {
    const ctx = { ...t.app.ctx({ actor: inboundCaller() }), extension: 'probe' };
    const answer = await useAction(ctx, 'channels.take_mail', { body });
    await ctx.em.flush();
    return answer;
  };
  const mail = (to: string, more: object = {}) => ({
    envelopeTo: [to],
    from: 'dana@example.com',
    subject: 'Hello',
    body: 'Can we talk?',
    checks: { sender: 'confirmed' },
    ...more,
  });
  const mx = (name: string) => ({ type: 'MX' as const, name });

  /** A domain whose sending is ready, with hello@ and support@ (shared) and maya@ (her own). */
  const readyDomain = async (provider: readonly string[] = GOOGLE) => {
    const name = `s-${uuidv7().slice(-10)}.example`;
    const id = (await call('POST', `${BASE}/domains`, { name })).json().domain.id as string;
    await call('POST', `${BASE}/domains/${id}/check`, {});
    for (const [local, own] of [
      ['hello', false],
      ['support', false],
      ['maya', true],
    ] as const) {
      const made = await call('POST', `${BASE}/domains/${id}/addresses`, {
        name: local,
        purpose: own ? 'founder' : 'support',
        ...(own ? { own } : {}),
      });
      expect(made.statusCode, made.body).toBe(200);
    }
    dns.publishAll(mx(name), provider);
    return { id, name };
  };
  const keep = (id: string, kept: string[], who: object = member) =>
    call('POST', `${BASE}/domains/${id}/split`, { kept }, who);
  const act = (id: string, step: 'test' | 'freed' | 'undo', who: object = member) =>
    call('POST', `${BASE}/domains/${id}/split/${step}`, {}, who);
  const splitOf = async (id: string) =>
    (
      (await call('GET', `${BASE}/domains`)).json().items as { id: string; split: Split | null }[]
    ).find((d) => d.id === id)?.split as Split | null;
  const rowsOf = async (id: string) =>
    t.app.orm.em
      .fork()
      .find(DomainRecordEntity, { domainId: id, purpose: { $in: ['route', 'kept'] } });

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), channels, probe] as never,
    });
    await seedTeam(t);
  }, 60_000);
  afterAll(async () => {
    setDns(new FakeDns());
    setRecordSource(smtpSource);
    await t?.close();
  });
  beforeEach(() => {
    dns = new FakeDns();
    setDns(dns);
    source = new FakeRecordSource();
    setRecordSource(source);
    t.app.outbox.length = 0;
  });

  describe('the steps', () => {
    it('names only the addresses brought here and the test address, and touches no record', async () => {
      const { id, name } = await readyDomain();
      const before = (await call('GET', `${BASE}/domains`)).json().items[0];
      expect(before.split).toBeNull();
      const answer = await keep(id, ['maya@']);
      expect(answer.statusCode, answer.body).toBe(200);
      const { split, records, receive } = answer.json().domain;
      expect(split).toMatchObject({
        family: 'google',
        host: HOST,
        test: `reach-test-4821@${name}`,
        state: 'steps',
        why: null,
        sent: null,
        kept: ['maya@'],
      });
      expect(split.route).toBe(
        routeText('google', ['hello@', 'support@'], `reach-test-4821@${name}`),
      );
      expect(split.route).toContain('hello|support|reach-test-4821');
      expect(split.route).not.toContain('maya');
      // Sending's records, and receiving, are as they were: nothing at her domain changes.
      expect(records).toHaveLength(6);
      expect(receive).toBeNull();
      expect(await splitOf(id)).toMatchObject({ state: 'steps' });
    });

    it('names Zoho’s addresses as a list, and finds Microsoft 365 by its mail host', async () => {
      const zoho = await readyDomain(ZOHO);
      const z = (await keep(zoho.id, ['maya'])).json().domain.split as Split;
      expect(z.family).toBe('zoho');
      expect(z.route).toBe(
        `hello@${zoho.name}, support@${zoho.name}, reach-test-4821@${zoho.name}`,
      );
      const microsoft = await readyDomain(M365);
      expect(((await keep(microsoft.id, ['maya'])).json().domain.split as Split).family).toBe(
        'microsoft',
      );
    });

    it('starts the steps over when asked again, with other addresses kept', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      const again = (await keep(id, ['hello', 'MAYA@'])).json().domain.split as Split;
      expect(again.kept).toEqual(['hello@', 'maya@']);
      expect(again.route).toBe(routeText('google', ['support'], `reach-test-4821@${name}`));
      expect(await rowsOf(id)).toHaveLength(3);
    });

    it('is refused with nothing to bring here, for a provider it does not cover, and for no mail at all', async () => {
      const { id } = await readyDomain();
      const none = await keep(id, ['hello', 'support', 'maya']);
      expect(none.statusCode).toBe(400);
      expect(none.json().message).toContain('at least one address');
      const fastmail = await readyDomain(['10 in1-smtp.messagingengine.com']);
      expect((await keep(fastmail.id, ['maya'])).statusCode).toBe(400);
      const nowhere = await readyDomain([]);
      const refused = await keep(nowhere.id, ['maya']);
      expect(refused.statusCode).toBe(400);
      expect(refused.json().message).toContain('Google Workspace, Microsoft 365 or Zoho Mail');
      expect(await rowsOf(id)).toEqual([]);
    });

    it('is refused where the email service does not receive, or gives no host to pass mail to', async () => {
      const { id } = await readyDomain();
      setRecordSource(smtpSource);
      expect((await keep(id, ['maya'])).statusCode).toBe(400);
      setRecordSource(
        new (class extends FakeRecordSource {
          override async receive(_ctx: never, _account: string, host: string) {
            return { purpose: 'receive' as const, type: 'MX' as const, name: host, value: null };
          }
        })(),
      );
      expect((await keep(id, ['maya'])).statusCode).toBe(400);
      expect(await rowsOf(id)).toEqual([]);
    });

    it('shows nothing for a route row that has lost its provider, and empty words for one with parts missing', async () => {
      const lost = await readyDomain();
      const partial = await readyDomain();
      const em = t.app.orm.em.fork();
      const row = (domainId: string, over: object) =>
        em.create(DomainRecordEntity, {
          id: uuidv7(),
          accountId: account,
          domainId,
          purpose: 'route',
          position: 9,
          type: 'MX',
          name: 'x.example',
          value: null,
          state: 'pending',
          since: new Date(),
          found: null,
          family: null,
          route: null,
          test: null,
          sent: null,
          freed: null,
          ...over,
        });
      row(lost.id, {});
      row(partial.id, { family: 'zoho' });
      await em.flush();
      expect(await splitOf(lost.id)).toBeNull();
      expect(await splitOf(partial.id)).toMatchObject({
        family: 'zoho',
        host: '',
        route: '',
        test: '',
        state: 'steps',
        sent: null,
        kept: [],
      });
    });

    it('is the Owner’s to ask for, free up and undo; a Teammate may send the test', async () => {
      const { id } = await readyDomain();
      for (const answer of [
        await keep(id, ['maya'], asTeammate),
        await act(id, 'freed', asTeammate),
        await act(id, 'undo', asTeammate),
      ]) {
        expect(answer.statusCode).toBe(403);
      }
      expect((await keep(id, ['maya'], asTeammate)).json().details).toEqual({
        right: 'channels.keep_provider',
      });
      await keep(id, ['maya']);
      const sent = await act(id, 'test', asTeammate);
      expect(sent.statusCode, sent.body).toBe(200);
    });

    it('and the whole domain cannot be received while it is kept, nor kept once received', async () => {
      const kept = await readyDomain();
      await keep(kept.id, ['maya']);
      const refused = await call('POST', `${BASE}/domains/${kept.id}/receive`, { way: 'domain' });
      expect(refused.statusCode).toBe(400);
      expect(refused.json().message).toContain('Undo that first');
      const received = await readyDomain();
      dns.publishAll(mx(received.name), []);
      const on = await call('POST', `${BASE}/domains/${received.id}/receive`, {
        way: 'subdomain',
        name: 'help',
      });
      expect(on.statusCode, on.body).toBe(200);
      dns.publishAll(mx(received.name), GOOGLE);
      expect((await keep(received.id, ['maya'])).statusCode).toBe(400);
    });
  });

  describe('the test mail, then freeing up', () => {
    /** What the workspace sent to the domain's test address, newest first. */
    const outgoing = async (name: string) =>
      (
        (await call('GET', `${BASE}/messages?direction=out&limit=100`)).json().items as {
          peer: string;
          providerId: string;
          status: string;
          subject: string;
        }[]
      ).filter((m) => m.peer === `reach-test-4821@${name}`);
    /** The bounces Reach wrote: a test mail's arrival writes none. */
    const bounces = () => t.app.outbox.filter((m) => m.template === 'channels.bounce');

    it('goes through Reach’s own sending to the address nobody has, and waits', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      const answer = await act(id, 'test');
      expect(answer.statusCode, answer.body).toBe(200);
      const split = answer.json().domain.split as Split;
      expect(split).toMatchObject({ state: 'waiting', why: null });
      expect(split.sent).not.toBeNull();
      const [sent] = await outgoing(name);
      expect(sent).toMatchObject({
        peer: `reach-test-4821@${name}`,
        subject: 'Reach test mail',
        status: 'sent',
      });
    });

    it('waits for sending to be ready, and for the steps to be asked for', async () => {
      const { id, name } = await readyDomain();
      const early = await act(id, 'test');
      expect(early.statusCode).toBe(400);
      expect(early.json().message).toContain('Ask for the steps first');
      await keep(id, ['maya']);
      source.verdict = { status: 'pending', missing: ['dkim'] };
      await call('POST', `${BASE}/domains/${id}/check`, {});
      const refused = await act(id, 'test');
      expect(refused.statusCode).toBe(400);
      expect(refused.json().message).toContain('Sending is not ready');
      expect(await outgoing(name)).toEqual([]);
      expect((await splitOf(id))?.state).toBe('steps');
    });

    it('is refused with no address of the domain to send from', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      // Only her own address would be left to send from, and the Teammate is not its owner.
      const em = t.app.orm.em.fork();
      const lines = await em.find(LineEntity, { address: { $like: `%@${name}` } });
      for (const line of lines) line.personal = true;
      await em.flush();
      const refused = await act(id, 'test', asTeammate);
      expect(refused.statusCode).toBe(400);
      expect(refused.json().message).toContain('no address on this domain');
    });

    it('arrives: mail to the test address through the route opens nothing and bounces nothing', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      await act(id, 'test');
      expect(await take(mail(`Reach-Test-4821@${name}`))).toEqual({ done: { lines: 0 } });
      expect(await splitOf(id)).toMatchObject({ state: 'free', why: null });
      expect(bounces()).toEqual([]);
      const inbox = (await call('GET', `${BASE}/messages?direction=in&limit=100`)).json().items;
      expect(inbox).toEqual([]);
    });

    it('is not taken for arrived when the provider called it spam, or before one was sent', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      await take(mail(`reach-test-4821@${name}`));
      expect((await splitOf(id))?.state).toBe('steps');
      await act(id, 'test');
      await take(mail(`reach-test-4821@${name}`, { checks: { spam: true } }));
      expect((await splitOf(id))?.state).toBe('waiting');
    });

    it('is sent back: the provider’s report on the latest test says so, and another test goes', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      await act(id, 'test');
      const [first] = await outgoing(name);
      const reported = await simulateReceive(t.app, account, {
        type: 'status',
        providerId: first?.providerId,
        status: 'bounced',
      });
      expect(reported).toBe('updated');
      expect(await splitOf(id)).toMatchObject({ state: 'failed', why: 'returned' });
      await act(id, 'test');
      expect(await splitOf(id)).toMatchObject({ state: 'waiting', why: null });
      // A late report on the older test says nothing about the one that is out.
      await simulateReceive(t.app, account, {
        type: 'status',
        providerId: first?.providerId,
        status: 'bounced',
      });
      expect((await splitOf(id))?.state).toBe('waiting');
      await take(mail(`reach-test-4821@${name}`));
      expect((await splitOf(id))?.state).toBe('free');
    });

    it('is not taken back by a late bounce once it arrived or the addresses are freed', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      await act(id, 'test');
      const [sent] = await outgoing(name);
      await take(mail(`reach-test-4821@${name}`));
      const report = () =>
        simulateReceive(t.app, account, {
          type: 'status',
          providerId: sent?.providerId,
          status: 'bounced',
        });
      await report();
      expect((await splitOf(id))?.state).toBe('free');
      await act(id, 'freed');
      await report();
      expect((await splitOf(id))?.state).toBe('on');
      // A report that is not a bounce changes nothing either.
      await simulateReceive(t.app, account, {
        type: 'status',
        providerId: sent?.providerId,
        status: 'delivered',
      });
      expect((await splitOf(id))?.state).toBe('on');
    });

    it('is lost when nothing came within the hour, and not before', async () => {
      const { id } = await readyDomain();
      await keep(id, ['maya']);
      await act(id, 'test');
      const em = t.app.orm.em.fork();
      const route = await em.findOneOrFail(DomainRecordEntity, { domainId: id, purpose: 'route' });
      route.sent = new Date(Date.now() - (WAIT_MS - 60_000));
      await em.flush();
      expect((await splitOf(id))?.state).toBe('waiting');
      route.sent = new Date(Date.now() - WAIT_MS - 60_000);
      await em.flush();
      expect(await splitOf(id)).toMatchObject({ state: 'failed', why: 'silent' });
      // Another test mail starts the hour again.
      await act(id, 'test');
      expect((await splitOf(id))?.state).toBe('waiting');
    });

    it('frees the addresses up last, only once the test came through, and works', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      const early = await act(id, 'freed');
      expect(early.statusCode).toBe(400);
      expect(early.json().message).toContain('has not come through yet');
      await act(id, 'test');
      expect((await act(id, 'freed')).statusCode).toBe(400);
      await take(mail(`reach-test-4821@${name}`));
      const freed = await act(id, 'freed');
      expect(freed.statusCode, freed.body).toBe(200);
      expect(freed.json().domain.split).toMatchObject({ state: 'on' });
      // Freed once is freed: asking again, or for the steps again, changes nothing.
      expect((await act(id, 'freed')).json().domain.split.state).toBe('on');
      expect((await keep(id, [])).json().domain.split).toMatchObject({
        state: 'on',
        kept: ['maya@'],
      });
      const tested = await act(id, 'test');
      expect(tested.statusCode).toBe(400);
      expect(tested.json().message).toContain('already came through');
    });

    it('is undone: the route and the addresses kept are forgotten, at any step', async () => {
      const { id } = await readyDomain();
      await keep(id, ['maya']);
      expect(await rowsOf(id)).toHaveLength(2);
      const undone = await act(id, 'undo');
      expect(undone.statusCode, undone.body).toBe(200);
      expect(undone.json().domain.split).toBeNull();
      expect(await rowsOf(id)).toEqual([]);
      expect((await act(id, 'freed')).statusCode).toBe(400);
    });
  });

  describe('mail that comes in by the route', () => {
    it('lands on the addresses brought here by C-098’s path, and never claims a kept one', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      expect(await take(mail(`hello@${name}`))).toEqual({ done: { lines: 1 } });
      // maya@ stays at the provider: if some arrives all the same, Reach does not take it.
      expect(await take(mail(`Maya@${name}`))).toEqual({ done: { lines: 0 } });
      const inbox = (await call('GET', `${BASE}/messages?direction=in&limit=100`)).json().items;
      expect(inbox).toHaveLength(1);
      expect(inbox[0].peer).toBe('dana@example.com');
    });

    it('sends nothing back for an address nobody made: the provider answers for those', async () => {
      const { id, name } = await readyDomain();
      await keep(id, ['maya']);
      expect(await take(mail(`jobs@${name}`))).toEqual({ done: { lines: 0 } });
      expect(t.app.outbox).toEqual([]);
    });

    it('leaves a domain with no route as it was: a kept address is not special there', async () => {
      const { name } = await readyDomain();
      expect(await take(mail(`maya@${name}`))).toEqual({ done: { lines: 1 } });
      expect(await take(mail(`elsewhere@unknown-${uuidv7().slice(-6)}.example`))).toEqual({
        done: { lines: 0 },
      });
    });
  });
});

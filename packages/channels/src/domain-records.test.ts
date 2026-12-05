// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, forbidden } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FAKE_SPF, FakeDns, setDns } from './dns.ts';
import { checkDomain } from './domain-check.ts';
import { DomainEntity, DomainRecordEntity } from './entity.ts';
import {
  FakeRecordSource,
  fromSes,
  type RecordSource,
  type ServiceRecord,
  serverSource,
  setRecordSource,
  smtpSource,
} from './record-source.ts';
import extension from './server.ts';
import { WAIT_MS } from './vocabulary.ts';

/**
 * C-097: a domain's records are the email service's. The clock is fixed: a domain is named at NAMED,
 * and a check says what time it is. Nothing asks DNS or AWS: the DNS and the SES records are fakes.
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

const NAMED = new Date('2026-11-22T10:00:00.000Z');
const minutesAfter = (n: number) => new Date(NAMED.getTime() + n * 60_000);
const OTHER_ACCOUNT = '01928c6e-0000-7000-8000-00000000ffff';

describe('a domain’s records from the email service (C-097)', () => {
  let t: TestApp;
  let dns: FakeDns;
  let ses: FakeRecordSource;
  const account = member.accountIds?.[0] as string;

  const addDomain = (name: string) =>
    t.server.inject({
      method: 'POST',
      url: '/v1/ext/channels/domains',
      headers: actAs(member),
      payload: { name },
    });
  /** Name a domain, and say it was named at NAMED. */
  async function named(name: string) {
    const answer = await addDomain(name);
    expect(answer.statusCode, answer.body).toBe(200);
    const { domain } = answer.json();
    await t.app.orm.em.fork().nativeUpdate(DomainEntity, { id: domain.id }, { createdAt: NAMED });
    return domain;
  }
  /** The account's domains as the list says them, with the service in use now (C-139). */
  const listDomains = async () =>
    (
      await t.server.inject({
        method: 'GET',
        url: '/v1/ext/channels/domains',
        headers: actAs(member),
      })
    ).json().items;
  /** Check it at a time of the test's own choosing. */
  const lookAt = (id: string, now: Date) => checkDomain(t.app.ctx(), account, id, now);
  const states = (d: { records: { state: string }[] }) => d.records.map((r) => r.state);

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), extension],
      settings: { channels: { footer: null } },
    });
  });
  afterAll(async () => {
    setDns(new FakeDns());
    setRecordSource(smtpSource);
    await t?.close();
  });
  beforeEach(() => {
    dns = new FakeDns();
    ses = new FakeRecordSource();
    setDns(dns);
    setRecordSource(smtpSource);
  });

  describe('a mail server that gives no records (self-hosted)', () => {
    it('asks for SPF and DMARC only, its SPF the provider’s own', async () => {
      const domain = await named('smtp-first.example');
      expect(domain).toMatchObject({ service: 'smtp', status: 'pending', checkedAt: null });
      expect(
        domain.records.map((r: ServiceRecord) => [r.purpose, r.type, r.name, r.value]),
      ).toEqual([
        ['allowed', 'TXT', 'smtp-first.example', null],
        ['policy', 'TXT', '_dmarc.smtp-first.example', 'v=DMARC1; p=none;'],
      ]);
    });

    it('finds both on the fake DNS at once, and the domain is ready', async () => {
      const domain = await named('smtp-ready.example');
      const answer = await lookAt(domain.id, minutesAfter(1));
      expect(answer.status).toBe('ready');
      expect(states(answer)).toEqual(['ready', 'ready']);
    });

    it('takes any v=spf1 as the SPF, and ignores the domain’s other text records', async () => {
      const domain = await named('smtp-spf.example');
      const [spf] = domain.records;
      // Her domain already has a text record at its name that is not an SPF: it says nothing.
      dns.publish(spf, 'google-site-verification=abc');
      const early = await lookAt(domain.id, minutesAfter(10));
      expect(states(early)).toEqual(['pending', 'ready']);
      expect(early.status).toBe('pending');
      // An hour on with still no SPF, it is wrong, and the other record stays right.
      const late = await lookAt(domain.id, minutesAfter(WAIT_MS / 60_000));
      expect(states(late)).toEqual(['wrong', 'ready']);
      expect(late.status).toBe('wrong');
      // Her provider's own SPF, whatever it says after v=spf1, is the one.
      dns.publish(spf, 'v=spf1 include:_spf.her-provider.example -all');
      expect((await lookAt(domain.id, minutesAfter(90))).status).toBe('ready');
    });

    it('accepts a stricter DMARC and marks it wrong at once if it disappears or is replaced after readiness', async () => {
      const domain = await named('smtp-dmarc.example');
      const dmarc = domain.records[1];
      dns.publish(dmarc, 'v=DMARC1; p=reject; rua=mailto:reports@smtp-dmarc.example');
      const ready = await lookAt(domain.id, minutesAfter(1));
      expect(states(ready)).toEqual(['ready', 'ready']);
      dns.withdraw(dmarc);
      const missing = await lookAt(domain.id, minutesAfter(2));
      expect(states(missing)).toEqual(['ready', 'wrong']);
      expect(missing).toMatchObject({ status: 'wrong', lastReadyAt: ready.checkedAt });
      dns.publish(dmarc, 'something-else');
      const wrong = await lookAt(domain.id, minutesAfter(3));
      expect(states(wrong)).toEqual(['ready', 'wrong']);
      expect(wrong.status).toBe('wrong');
    });

    it('plays the second record wrong, or both missing, by the name of the domain', async () => {
      const wrong = await named('wrong.smtp.example');
      expect(states(await lookAt(wrong.id, minutesAfter(1)))).toEqual(['ready', 'wrong']);
      const missing = await named('missing.smtp.example');
      expect(states(await lookAt(missing.id, minutesAfter(1)))).toEqual(['pending', 'pending']);
    });
  });

  describe('Amazon SES (its records, here the made-up ones)', () => {
    beforeEach(() => setRecordSource(ses));

    it('gives its six records and remembers the service that gave them', async () => {
      const domain = await named('ses-six.example');
      expect(domain.service).toBe('ses');
      expect(domain.records.map((r: ServiceRecord) => r.purpose)).toEqual([
        'sign',
        'sign',
        'sign',
        'bounces',
        'allowed',
        'policy',
      ]);
      expect(domain.records.map((r: ServiceRecord) => r.type)).toEqual([
        'CNAME',
        'CNAME',
        'CNAME',
        'MX',
        'TXT',
        'TXT',
      ]);
    });

    it('is ready only when every record is found and the service says verified', async () => {
      const domain = await named('ses-verified.example');
      const answer = await lookAt(domain.id, minutesAfter(1));
      expect(answer.status).toBe('ready');
      expect(states(answer)).toEqual(Array(6).fill('ready'));
    });

    it('is not ready while the service still misses the signing, though DNS shows it', async () => {
      const domain = await named('ses-dkim.example');
      ses.verdict = { status: 'pending', missing: ['dkim'] };
      const answer = await lookAt(domain.id, minutesAfter(5));
      expect(states(answer)).toEqual(['pending', 'pending', 'pending', 'ready', 'ready', 'ready']);
      expect(answer.status).toBe('pending');
    });

    it('holds the bounce address’s two when the service misses its MAIL FROM', async () => {
      const domain = await named('ses-mailfrom.example');
      ses.verdict = { status: 'pending', missing: ['mailFrom'] };
      const answer = await lookAt(domain.id, minutesAfter(5));
      expect(states(answer)).toEqual(['ready', 'ready', 'ready', 'pending', 'pending', 'ready']);
    });

    it('says wrong when the service has given up on a part, and ready once it verifies', async () => {
      const domain = await named('ses-failed.example');
      ses.verdict = { status: 'failed', missing: ['dkim'] };
      const failed = await lookAt(domain.id, minutesAfter(5));
      expect(states(failed).slice(0, 3)).toEqual(['wrong', 'wrong', 'wrong']);
      expect(failed.status).toBe('wrong');
      ses.verdict = { status: 'verified', missing: [] };
      expect((await lookAt(domain.id, minutesAfter(6))).status).toBe('ready');
    });

    it('names the one record that is wrong, by itself, when the service is content', async () => {
      const domain = await named('wrong.ses.example');
      const answer = await lookAt(domain.id, minutesAfter(1));
      expect(states(answer)).toEqual(['ready', 'wrong', 'ready', 'ready', 'ready', 'ready']);
    });

    it('takes the new service’s records when it changes, and asks it once they are its own (C-139)', async () => {
      setRecordSource(smtpSource);
      const domain = await named('ses-then-smtp.example');
      // The records came from the mail server; the server moves to SES, so its six are asked for.
      setRecordSource(ses);
      const listed = (await listDomains()).find((d: { id: string }) => d.id === domain.id);
      expect(listed).toMatchObject({ service: 'smtp', again: true, server: null });
      ses.verdict = { status: 'pending', missing: ['dkim'] };
      const moved = await lookAt(domain.id, minutesAfter(1));
      expect(moved).toMatchObject({ service: 'ses', status: 'pending' });
      expect(moved.records).toHaveLength(6);
      ses.verdict = { status: 'verified', missing: [] };
      expect((await lookAt(domain.id, minutesAfter(2))).status).toBe('ready');
    });
  });

  it('says what the server sends from before any domain is named, and nothing with SES (C-144)', async () => {
    const sendingFrom = async () =>
      (
        await t.server.inject({
          method: 'GET',
          url: '/v1/ext/channels/sending-from',
          headers: actAs(member),
        })
      ).json();
    setRecordSource(serverSource('resend', { name: 'Resend', address: 'reach@resend.example' }));
    expect(await sendingFrom()).toEqual({
      server: { name: 'Resend', address: 'reach@resend.example' },
    });
    setRecordSource(ses);
    expect(await sendingFrom()).toEqual({ server: null });
    const signedOut = await t.server.inject({
      method: 'GET',
      url: '/v1/ext/channels/sending-from',
    });
    expect(signedOut.statusCode).toBe(401);
  });

  it('leaves nothing behind when the service refuses, and says why', async () => {
    const refusing: RecordSource = {
      service: 'ses',
      records: async () => {
        throw forbidden();
      },
    };
    setRecordSource(refusing);
    const answer = await addDomain('refused.example');
    expect(answer.statusCode).toBe(403);
    const em = t.app.orm.em.fork();
    expect(await em.count(DomainEntity, { name: 'refused.example' })).toBe(0);
    // The same name is welcome once the service answers.
    setRecordSource(smtpSource);
    expect((await addDomain('refused.example')).statusCode).toBe(200);
  });

  it('refuses a name another workspace has before it asks the service anything', async () => {
    let asked = 0;
    setRecordSource({
      service: 'ses',
      records: async (...args) => {
        asked += 1;
        return ses.records(...args);
      },
    });
    const em = t.app.orm.em.fork();
    em.create(DomainEntity, {
      id: uuidv7(),
      accountId: OTHER_ACCOUNT,
      name: 'theirs.example',
      status: 'ready',
      service: 'ses',
      checkedAt: null,
      createdAt: NAMED,
    });
    await em.flush();
    const answer = await addDomain('theirs.example');
    expect(answer.statusCode).toBe(409);
    expect(answer.json().messageKey).toBe('channels.errors.domainTaken');
    expect(asked).toBe(0);
  });

  it('asks the service again for a domain that has no records, when naming it and when checking it', async () => {
    setRecordSource(ses);
    const domain = await named('again.example');
    const em = t.app.orm.em.fork();
    await em.nativeDelete(DomainRecordEntity, { domainId: domain.id });
    const renamed = (await addDomain('again.example')).json().domain;
    expect(renamed.records).toHaveLength(6);
    await em.nativeDelete(DomainRecordEntity, { domainId: domain.id });
    const checked = await lookAt(domain.id, minutesAfter(1));
    expect(checked.records).toHaveLength(6);
    expect(checked.status).toBe('ready');
  });

  it('never calls a domain ready that has no records at all', async () => {
    const domain = await named('none.example');
    const em = t.app.orm.em.fork();
    await em.nativeDelete(DomainRecordEntity, { domainId: domain.id });
    // The service has none to give.
    setRecordSource({ service: 'smtp', records: async () => [] });
    const answer = await lookAt(domain.id, minutesAfter(1));
    expect(answer.records).toEqual([]);
    expect(answer.status).toBe('pending');
  });

  it('keeps a ready domain’s status when its records were cleared by the migration', async () => {
    const domain = await named('kept.example');
    const em = t.app.orm.em.fork();
    await em.nativeUpdate(DomainEntity, { id: domain.id }, { status: 'ready' });
    await em.nativeDelete(DomainRecordEntity, { domainId: domain.id });
    const again = (await addDomain('kept.example')).json().domain;
    expect(again).toMatchObject({ status: 'ready', records: [] });
  });

  describe('SES’s records as Reach shows them', () => {
    it('puts them in the order they are shown, whatever order SES gave them, then DMARC', () => {
      const given = [
        { type: 'TXT', name: 'mail.x.example', value: 'v=spf1 include:amazonses.com ~all' },
        { type: 'MX', name: 'mail.x.example', value: '10 feedback-smtp.us-east-1.amazonses.com' },
        { type: 'CNAME', name: 'b._domainkey.x.example', value: 'b.dkim.amazonses.com' },
        { type: 'CNAME', name: 'a._domainkey.x.example', value: 'a.dkim.amazonses.com' },
      ] as const;
      expect(fromSes('x.example', given).map((r) => [r.purpose, r.type, r.name])).toEqual([
        ['sign', 'CNAME', 'b._domainkey.x.example'],
        ['sign', 'CNAME', 'a._domainkey.x.example'],
        ['bounces', 'MX', 'mail.x.example'],
        ['allowed', 'TXT', 'mail.x.example'],
        ['policy', 'TXT', '_dmarc.x.example'],
      ]);
    });
  });

  describe('the fake DNS', () => {
    it('answers a provider’s own value with a sender policy, and is told what to publish', async () => {
      const record = {
        purpose: 'allowed',
        position: 0,
        type: 'TXT',
        name: 'a.example',
        value: null,
      } as const;
      expect(await dns.lookup('a.example', record)).toEqual([FAKE_SPF]);
      dns.publish(record, 'v=spf1 -all');
      expect(await dns.lookup('a.example', record)).toEqual(['v=spf1 -all']);
      dns.withdraw(record);
      expect(await dns.lookup('a.example', record)).toEqual([]);
    });
  });
});

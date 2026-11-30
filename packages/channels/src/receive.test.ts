// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FakeDns, setDns } from './dns.ts';
import { checkDomain } from './domain-check.ts';
import { landsInReach } from './domain-view.ts';
import { providerOf, splitMx } from './mail-provider.ts';
import {
  FakeRecordSource,
  type ServiceRecord,
  setRecordSource,
  smtpSource,
} from './record-source.ts';
import extension from './server.ts';
import { asTeammate, identity, seedTeam } from './test/members.ts';
import { WAIT_MS } from './vocabulary.ts';

/**
 * C-101: mail to her own domain comes in to Reach. Nothing asks DNS or AWS: both are fakes, and a
 * check says what time it is, so "not seen yet" and "wrong after an hour" are played at once.
 */
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const REACH = '10 inbound-smtp.us-east-1.amazonaws.com';
/** Older Google Workspace has five mail records, Zoho three. */
const GOOGLE_5 = [
  '1 aspmx.l.google.com',
  '5 alt1.aspmx.l.google.com',
  '5 alt2.aspmx.l.google.com',
  '10 alt3.aspmx.l.google.com',
  '10 alt4.aspmx.l.google.com',
];
const ZOHO_3 = ['10 mx.zoho.com', '20 mx2.zoho.com', '50 mx3.zoho.com'];
const minutesFrom = (start: Date, n: number) => new Date(start.getTime() + n * 60_000);

/** A service whose sending records also use `odd.<domain>`. */
class OddSource extends FakeRecordSource {
  override async records(ctx: never, accountId: string, domain: string): Promise<ServiceRecord[]> {
    const own = await super.records(ctx, accountId, domain);
    return [
      ...own,
      { purpose: 'allowed', type: 'TXT', name: `odd.${domain}`, value: 'v=spf1 ~all' },
    ];
  }
}

describe('mail to her own domain comes in to Reach (C-101)', () => {
  let t: TestApp;
  let dns: FakeDns;
  const account = member.accountIds?.[0] as string;
  const BASE = '/v1/ext/channels/domains';

  const call = (method: 'GET' | 'POST', url: string, payload?: object, who: object = member) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const named = async () => {
    const name = `d-${uuidv7().slice(-12)}.example`;
    const answer = await call('POST', BASE, { name });
    expect(answer.statusCode, answer.body).toBe(200);
    return answer.json().domain as { id: string; name: string };
  };
  const receive = (id: string, payload: object, who: object = member) =>
    call('POST', `${BASE}/${id}/receive`, payload, who);
  const look = async (id: string, now: Date) =>
    (await checkDomain(t.app.ctx(), account, id, now)) as Awaited<ReturnType<typeof checkDomain>>;
  const listed = async (id: string) =>
    ((await call('GET', BASE)).json().items as { id: string; receive: unknown }[]).find(
      (d) => d.id === id,
    ) as unknown as Awaited<ReturnType<typeof checkDomain>>;
  const mail = async (id: string) => (await call('GET', `${BASE}/${id}/mail`)).json().mail;
  const mx = (domain: string) => ({ type: 'MX' as const, name: domain });

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
      settings: { channels: { footer: null } },
    });
    await seedTeam(t);
  });
  afterAll(async () => {
    setDns(new FakeDns());
    setRecordSource(smtpSource);
    await t?.close();
  });
  beforeEach(() => {
    dns = new FakeDns();
    setDns(dns);
    setRecordSource(new FakeRecordSource());
  });

  describe('the whole domain, new', () => {
    it('gives the record, not seen yet, beside the sending ones and apart from them', async () => {
      const domain = await named();
      const answer = await receive(domain.id, { way: 'domain' });
      expect(answer.statusCode, answer.body).toBe(200);
      const body = answer.json().domain;
      expect(body.receive).toMatchObject({
        way: 'domain',
        host: domain.name,
        state: 'pending',
        checked: false,
        found: null,
        undo: [],
        provider: null,
        record: { purpose: 'receive', type: 'MX', name: domain.name, value: REACH },
      });
      // Sending keeps its six records: receiving is not among them, and it is off until asked.
      expect(body.records).toHaveLength(6);
      expect(body.catchAll).toBe(false);
      expect(landsInReach(body)).toBe(false);
    });

    it('is found by the same check as the sending records, and only then lands in Reach', async () => {
      const domain = await named();
      await receive(domain.id, { way: 'domain' });
      const answer = await look(domain.id, new Date());
      expect(answer.status).toBe('ready');
      expect(answer.receive).toMatchObject({ state: 'ready', checked: true, found: null });
      expect(landsInReach(answer)).toBe(true);
      expect((await listed(domain.id)).receive).toMatchObject({ state: 'ready' });
    });

    it('never decides whether sending is ready: a record not seen leaves sending ready', async () => {
      const domain = await named();
      await receive(domain.id, { way: 'domain' });
      dns.withdraw(mx(domain.name));
      const soon = await look(domain.id, new Date());
      expect(soon.status).toBe('ready');
      expect(soon.receive).toMatchObject({ state: 'pending', checked: true, found: null });
      expect(landsInReach(soon)).toBe(false);
      const late = await look(domain.id, minutesFrom(new Date(), WAIT_MS / 60_000 + 1));
      expect(late.status).toBe('ready');
      expect(late.receive).toMatchObject({ state: 'wrong' });
    });

    it('is not looked for again once it is right', async () => {
      const domain = await named();
      await receive(domain.id, { way: 'domain' });
      await look(domain.id, new Date());
      dns.withdraw(mx(domain.name));
      expect((await look(domain.id, new Date())).receive).toMatchObject({ state: 'ready' });
    });
  });

  describe('a subdomain that is Reach’s alone', () => {
    it('takes one plain name under the domain, and the record is an MX there', async () => {
      const domain = await named();
      const answer = await receive(domain.id, { way: 'subdomain', name: ' Help ' });
      expect(answer.statusCode, answer.body).toBe(200);
      expect(answer.json().domain.receive).toMatchObject({
        way: 'subdomain',
        host: `help.${domain.name}`,
        record: { name: `help.${domain.name}`, value: REACH },
      });
      expect(landsInReach(answer.json().domain)).toBe(false);
    });

    it('refuses a name sending already uses, with a plain reason, and keeps nothing', async () => {
      const domain = await named();
      for (const name of ['mail', 'MAIL']) {
        const answer = await receive(domain.id, { way: 'subdomain', name });
        expect(answer.statusCode, name).toBe(400);
        expect(answer.json().message).toMatch(/sending records already use that name/);
      }
      expect((await listed(domain.id)).receive).toBeNull();
    });

    it('refuses any name in the sending records, whatever the service gives', async () => {
      setRecordSource(new OddSource());
      const domain = await named();
      expect((await receive(domain.id, { way: 'subdomain', name: 'odd' })).statusCode).toBe(400);
      expect((await receive(domain.id, { way: 'subdomain', name: 'help' })).statusCode).toBe(200);
    });

    it('refuses what is not one plain name', async () => {
      const domain = await named();
      for (const name of [
        undefined,
        '',
        '  ',
        'a.b',
        '-help',
        'help-',
        'he lp',
        '_dmarc',
        'x'.repeat(64),
      ]) {
        const answer = await receive(domain.id, {
          way: 'subdomain',
          ...(name === undefined ? {} : { name }),
        });
        expect(answer.statusCode, String(name)).toBe(400);
      }
      expect((await listed(domain.id)).receive).toBeNull();
    });

    it('is looked for at the host, and lands in Reach only for the whole domain', async () => {
      const domain = await named();
      await receive(domain.id, { way: 'subdomain', name: 'help' });
      const answer = await look(domain.id, new Date());
      expect(answer.receive).toMatchObject({ way: 'subdomain', state: 'ready' });
      expect(landsInReach(answer)).toBe(false);
    });
  });

  describe('a domain that already gets its mail at a provider', () => {
    it('says where mail goes today, every record, before anything changes', async () => {
      const domain = await named();
      expect(await mail(domain.id)).toBeNull();
      dns.publishAll(mx(domain.name), GOOGLE_5);
      expect(await mail(domain.id)).toEqual({
        provider: 'Google Workspace',
        records: GOOGLE_5,
        kept: false,
      });
    });

    it('refuses the whole domain until she says she knows, and changes nothing', async () => {
      const domain = await named();
      dns.publishAll(mx(domain.name), GOOGLE_5);
      const answer = await receive(domain.id, { way: 'domain' });
      expect(answer.statusCode).toBe(400);
      expect(answer.json().message).toMatch(/replace it first/);
      expect((await listed(domain.id)).receive).toBeNull();
      expect(await mail(domain.id)).toMatchObject({ kept: false });
    });

    it('needs no yes for a subdomain, which leaves the provider’s mail alone', async () => {
      const domain = await named();
      dns.publishAll(mx(domain.name), GOOGLE_5);
      const answer = await receive(domain.id, { way: 'subdomain', name: 'help' });
      expect(answer.statusCode, answer.body).toBe(200);
      expect(answer.json().domain.receive.undo).toEqual([]);
    });

    it('keeps every one of its records as the undo, and they outlive its record in DNS', async () => {
      const domain = await named();
      dns.publishAll(mx(domain.name), GOOGLE_5);
      const answer = await receive(domain.id, { way: 'domain', replace: true });
      expect(answer.statusCode, answer.body).toBe(200);
      const { receive: r } = answer.json().domain;
      expect(r.undo.map((u: { value: string }) => u.value)).toEqual(GOOGLE_5);
      expect(
        r.undo.every(
          (u: { purpose: string; name: string }) => u.purpose === 'undo' && u.name === domain.name,
        ),
      ).toBe(true);
      expect(r).toMatchObject({ provider: 'Google Workspace', state: 'pending' });
      // She deletes them all at her provider: real DNS no longer has them, the undo still does.
      dns.publishAll(mx(domain.name), [REACH]);
      expect(await mail(domain.id)).toEqual({
        provider: 'Google Workspace',
        records: GOOGLE_5,
        kept: true,
      });
      const after = await look(domain.id, new Date());
      expect(after.receive).toMatchObject({ state: 'ready' });
      expect(after.receive?.undo).toHaveLength(5);
      expect((await listed(domain.id)).receive).toMatchObject({ provider: 'Google Workspace' });
    });

    it('is "not seen yet" for up to an hour while theirs is still seen, then wrong, naming what is left', async () => {
      const domain = await named();
      dns.publishAll(mx(domain.name), GOOGLE_5);
      await receive(domain.id, { way: 'domain', replace: true });
      const start = new Date();
      // She added Reach's record and deleted none of theirs yet: a cached copy is not "Not right".
      dns.publishAll(mx(domain.name), [REACH, ...GOOGLE_5]);
      const early = await look(domain.id, minutesFrom(start, 10));
      expect(early.receive).toMatchObject({ state: 'pending', checked: true });
      expect(early.receive?.found).toBe(
        'aspmx.l.google.com, alt1.aspmx.l.google.com, alt2.aspmx.l.google.com, alt3.aspmx.l.google.com, alt4.aspmx.l.google.com',
      );
      // She deletes three of the five; an hour on, what is left is named.
      dns.publishAll(mx(domain.name), [REACH, GOOGLE_5[3] as string, GOOGLE_5[4] as string]);
      const late = await look(domain.id, minutesFrom(start, WAIT_MS / 60_000 + 1));
      expect(late.receive).toMatchObject({
        state: 'wrong',
        found: 'alt3.aspmx.l.google.com, alt4.aspmx.l.google.com',
      });
      // And when all are gone, it is right.
      dns.publishAll(mx(domain.name), [REACH]);
      const done = await look(domain.id, minutesFrom(start, WAIT_MS / 60_000 + 2));
      expect(done.receive).toMatchObject({ state: 'ready', found: null });
    });

    it('handles a provider with three records, and one it does not know by name', async () => {
      const zoho = await named();
      dns.publishAll(mx(zoho.name), ZOHO_3);
      const first = await receive(zoho.id, { way: 'domain', replace: true });
      expect(first.json().domain.receive).toMatchObject({ provider: 'Zoho Mail' });
      expect(first.json().domain.receive.undo).toHaveLength(3);
      const other = await named();
      dns.publishAll(mx(other.name), ['10 mx.parked.example']);
      expect((await mail(other.id)).provider).toBeNull();
      expect((await receive(other.id, { way: 'domain' })).statusCode).toBe(400);
      expect((await receive(other.id, { way: 'domain', replace: true })).statusCode).toBe(200);
    });

    it('does not take Reach’s own record for a provider’s', async () => {
      const domain = await named();
      dns.publishAll(mx(domain.name), [REACH]);
      expect(await mail(domain.id)).toBeNull();
      expect((await receive(domain.id, { way: 'domain' })).statusCode).toBe(200);
    });
  });

  describe('changing her mind', () => {
    it('before mail comes in, asking again changes the way and leaves one receiving record', async () => {
      const domain = await named();
      await receive(domain.id, { way: 'subdomain', name: 'help' });
      const again = await receive(domain.id, { way: 'domain' });
      expect(again.json().domain.receive).toMatchObject({ way: 'domain', host: domain.name });
      expect((await listed(domain.id)).receive).toMatchObject({ way: 'domain', state: 'pending' });
    });

    it('never takes the kept undo away, and needs no second yes for the same domain', async () => {
      const domain = await named();
      dns.publishAll(mx(domain.name), GOOGLE_5);
      await receive(domain.id, { way: 'domain', replace: true });
      dns.publishAll(mx(domain.name), []);
      const sub = await receive(domain.id, { way: 'subdomain', name: 'help' });
      expect(sub.json().domain.receive.undo).toHaveLength(5);
      const back = await receive(domain.id, { way: 'domain' });
      expect(back.statusCode, back.body).toBe(200);
      expect(back.json().domain.receive.undo).toHaveLength(5);
    });

    it('once mail comes in the way stays: the same asks again, another is refused', async () => {
      const domain = await named();
      await receive(domain.id, { way: 'domain' });
      await look(domain.id, new Date());
      expect((await receive(domain.id, { way: 'domain' })).statusCode).toBe(200);
      const other = await receive(domain.id, { way: 'subdomain', name: 'help' });
      expect(other.statusCode).toBe(400);
      expect(other.json().message).toMatch(/put the old record back first/);
    });
  });

  describe('where it is offered, and to whom', () => {
    it('is not offered by a mail server that keeps its own mail', async () => {
      setRecordSource(smtpSource);
      const domain = await named();
      const answer = await receive(domain.id, { way: 'domain' });
      expect(answer.statusCode).toBe(400);
      expect(answer.json().message).toMatch(/does not receive mail for your domain/);
      expect((await listed(domain.id)).receive).toBeNull();
    });

    it('is the Owner’s, since it moves where the domain’s mail goes', async () => {
      const domain = await named();
      const answer = await receive(domain.id, { way: 'domain' }, asTeammate);
      expect(answer.statusCode).toBe(403);
      expect(answer.json().details).toEqual({ right: 'channels.receive_here' });
      expect((await listed(domain.id)).receive).toBeNull();
    });

    it('is the account’s own: another’s domain is not found', async () => {
      expect((await receive(uuidv7(), { way: 'domain' })).statusCode).toBe(404);
      expect((await call('GET', `${BASE}/${uuidv7()}/mail`)).statusCode).toBe(404);
    });
  });

  describe('"Catch everything else"', () => {
    it('is off until the team turns it on, and a Teammate may', async () => {
      const domain = await named();
      expect((await listed(domain.id)).catchAll).toBe(false);
      const on = await call('POST', `${BASE}/${domain.id}/catch-all`, { on: true }, asTeammate);
      expect(on.statusCode, on.body).toBe(200);
      expect(on.json().domain.catchAll).toBe(true);
      expect((await listed(domain.id)).catchAll).toBe(true);
      const off = await call('POST', `${BASE}/${domain.id}/catch-all`, { on: false });
      expect(off.json().domain.catchAll).toBe(false);
    });
  });
});

describe('the provider of a mail record', () => {
  it('names one provider only when every record is its own', () => {
    expect(providerOf(GOOGLE_5)).toBe('Google Workspace');
    expect(providerOf(['0 acme-com.mail.protection.outlook.com'])).toBe('Microsoft 365');
    expect(providerOf([...ZOHO_3, '1 aspmx.l.google.com'])).toBeNull();
    expect(providerOf([])).toBeNull();
    expect(providerOf(['10 mx.example.org'])).toBeNull();
  });

  it('reads an MX as its priority and its host', () => {
    expect(splitMx('10 Mail.Example.COM.')).toEqual({ priority: 10, host: 'mail.example.com' });
    expect(splitMx('mail.example.com')).toEqual({ priority: null, host: 'mail.example.com' });
  });
});

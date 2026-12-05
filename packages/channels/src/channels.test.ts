// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { migrateUp, revertModule, uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { Event } from '@buffcore/modules/events';
import { findPeople } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { type Actor, BUFFCORE_VERSION, offered } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adapterFor, type Outgoing, registerAdapter } from './adapter.ts';
import { FakeDns, setDns } from './dns.ts';
import { domainName } from './domains.ts';
import { EMAIL_COST_CENTS, emailSimulator, simulated } from './email.ts';
import {
  DomainEntity,
  DomainRecordEntity,
  type Line,
  LineEntity,
  MessageEntity,
} from './entity.ts';
import { limitedTo } from './hold.ts';
import { MARKUP_PERCENT } from './markup.ts';
import { deleteChannels, exportChannels } from './privacy.ts';
import { fromProvider } from './provider-door.ts';
import { FakeRecordSource, setRecordSource, smtpSource } from './record-source.ts';
import extension from './server.ts';
import { providerFor, simulateReceive } from './simulate-inbound.ts';
import { WAIT_MS } from './vocabulary.ts';

// This package tests its own small product, independent of the sample product's settings.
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

const FOOTER = 'Sent with the test product';
const OTHER_ACCOUNT = '01928c6e-0000-7000-8000-00000000ffff';
const PERSON = '01928c6e-0000-7000-8000-0000000000aa';

describe('channels', () => {
  let t: TestApp;
  // What the adapter was asked to send, to see what the host's settings add.
  const seen: Outgoing[] = [];
  // The DNS the checker asks: a test says what is published, and nothing leaves the process.
  const dns = new FakeDns();

  beforeAll(async () => {
    setDns(dns);
    // The email service the records come from: SES's, made up (C-097); nothing asks AWS.
    setRecordSource(new FakeRecordSource());
    registerAdapter({
      ...emailSimulator,
      send: async (ctx, line, message) => {
        seen.push(message);
        return emailSimulator.send(ctx, line, message);
      },
    });
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), extension],
      settings: { channels: { footer: FOOTER } },
    });
  });
  afterAll(async () => {
    registerAdapter(emailSimulator);
    setDns(new FakeDns());
    setRecordSource(smtpSource);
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
  const addLine = (address: string, extra: object = {}) =>
    call('POST', '/v1/ext/channels/lines', member, {
      kind: 'email',
      address,
      purpose: 'sales',
      ...extra,
    });
  const send = (lineId: string, to: string, extra: object = {}) =>
    call('POST', '/v1/ext/channels/send', member, { lineId, to, body: 'Hello', ...extra });
  // What a provider posts, taken through the inbound simulator: the door is shut to members (C-074).
  const receive = async (payload: Record<string, unknown>, kind = 'email') => ({
    status: await simulateReceive(t.app, member.accountIds?.[0] as string, payload, kind as never),
  });
  const messages = (query = '') => call('GET', `/v1/ext/channels/messages${query}`);
  const addDomain = (name: string) => call('POST', '/v1/ext/channels/domains', member, { name });
  const check = (id: string) => call('POST', `/v1/ext/channels/domains/${id}/check`, member, {});
  const addAddress = (id: string, name: string, purpose = 'support') =>
    call('POST', `/v1/ext/channels/domains/${id}/addresses`, member, { name, purpose });
  const herAddress = async () => {
    const [person] = await findPeople(t.app.orm.em.fork(), [MINIMAL.member.id]);
    return person?.email ?? '';
  };

  let lineId: string;
  let mayaDomain: string;

  it('round-trips its migrations: up, down, up', async () => {
    const set = t.app.migrationSets().find(({ module }) => module === 'channels');
    expect(set).toBeDefined();
    if (!set) throw new Error('Missing extension migration');
    const em = t.app.orm.em.fork();
    const down = await revertModule(em, set);
    expect(down.length).toBeGreaterThan(0);
    for (const table of [
      'channels_line',
      'channels_message',
      'channels_domain',
      'channels_domain_record',
      'channels_send_as',
    ]) {
      expect(await em.execute('select to_regclass(?) as name', [table])).toEqual([{ name: null }]);
    }
    // C-113's columns go with it, and no row of an older line is left with them.
    const added = () =>
      em.execute(
        `select table_name, column_name from information_schema.columns
         where (table_name = 'channels_line' and column_name in ('personal', 'sign_as', 'forwarded_from', 'forwarded_via'))
            or (table_name = 'channels_message' and column_name = 'sent_by')
            or (table_name = 'channels_domain' and column_name in ('service', 'last_ready_at'))
            or (table_name = 'channels_domain_record' and column_name in ('purpose', 'position', 'family', 'route', 'test', 'sent', 'freed'))
         order by table_name, column_name`,
      );
    expect(await added()).toEqual([]);
    expect(await migrateUp(em, [set])).toEqual(down.reverse());
    expect(await added()).toEqual([
      { table_name: 'channels_domain', column_name: 'last_ready_at' },
      { table_name: 'channels_domain', column_name: 'service' },
      // C-117's five columns come with it, on rows of the two kinds it adds.
      { table_name: 'channels_domain_record', column_name: 'family' },
      { table_name: 'channels_domain_record', column_name: 'freed' },
      { table_name: 'channels_domain_record', column_name: 'position' },
      { table_name: 'channels_domain_record', column_name: 'purpose' },
      { table_name: 'channels_domain_record', column_name: 'route' },
      { table_name: 'channels_domain_record', column_name: 'sent' },
      { table_name: 'channels_domain_record', column_name: 'test' },
      { table_name: 'channels_line', column_name: 'forwarded_from' },
      { table_name: 'channels_line', column_name: 'forwarded_via' },
      { table_name: 'channels_line', column_name: 'personal' },
      { table_name: 'channels_line', column_name: 'sign_as' },
      { table_name: 'channels_message', column_name: 'sent_by' },
    ]);
  });

  it('offers its actions and reads by key, calls no host and needs no other package', () => {
    const keys = [
      'channels.add_line',
      'channels.list_domains',
      'channels.list_lines',
      'channels.list_messages',
      'channels.get_message',
      'channels.message_opens',
      'channels.quote',
      'channels.send',
      // Real mail, from the inbound-mail extension (C-098).
      'channels.take_mail',
      // Counts and times for the console's Workspaces list (C-128).
      'channels.list_workspace_activity',
      // What each workspace sent, bounced and was marked as spam for, by day, for the sending health (C-130).
      'channels.list_sending_counts',
      // Whether the server sends only from its own address, before any domain is named (C-144).
      'channels.sending_from',
    ];
    expect(extension.extension?.offers).toEqual(keys);
    for (const key of keys) expect(offered(t.app, key)).toBe(true);
    expect(extension.extension?.hosts).toEqual([]);
    // It asks other packages only to make what arrives a conversation (C-074), to say what a reply answered
    // (C-023) and for the business's name a shared address's mail carries (C-139), each optional.
    expect(extension.extension?.uses).toEqual([
      'contacts.find',
      'contacts.is_not_spam',
      'contacts.upsert',
      'contacts.can_send',
      'contacts.record_consent',
      'conversations.open',
      'conversations.link_reply',
      'reach.get_site',
    ]);
  });

  it("names a domain, with the email service's six records in order, none seen yet", async () => {
    // An address on the domain is taken for the domain, and the name is kept in lower case.
    const named = await addDomain(' Hello@Maya.Example ');
    expect(named.statusCode, named.body).toBe(200);
    const { domain } = named.json();
    mayaDomain = domain.id;
    expect(domain).toMatchObject({
      name: 'maya.example',
      status: 'pending',
      service: 'ses',
      checkedAt: null,
    });
    expect(
      domain.records.map((r: Record<string, string>) => [r.purpose, r.type, r.name, r.state]),
    ).toEqual([
      ['sign', 'CNAME', 'a1sample._domainkey.maya.example', 'pending'],
      ['sign', 'CNAME', 'b2sample._domainkey.maya.example', 'pending'],
      ['sign', 'CNAME', 'c3sample._domainkey.maya.example', 'pending'],
      ['bounces', 'MX', 'mail.maya.example', 'pending'],
      ['allowed', 'TXT', 'mail.maya.example', 'pending'],
      ['policy', 'TXT', '_dmarc.maya.example', 'pending'],
    ]);
    expect(domain.records[0].value).toBe('a1sample.dkim.amazonses.com');
    expect(domain.records[5].value).toBe('v=DMARC1; p=none;');
    // Naming it again gives the same domain, with the same records to paste.
    expect((await addDomain('maya.example')).json().domain).toEqual(domain);
  });

  it('finds the records on the fake DNS and says the domain is ready', async () => {
    const checked = await check(mayaDomain);
    expect(checked.statusCode, checked.body).toBe(200);
    const { domain } = checked.json();
    expect(domain.status).toBe('ready');
    expect(domain.checkedAt).not.toBeNull();
    expect(domain.records.map((r: { state: string }) => r.state)).toEqual(Array(6).fill('ready'));
    const listed = await call('GET', '/v1/ext/channels/domains');
    expect(listed.json()).toEqual({ items: [domain], nextCursor: null });
  });

  it('adds an email line, owned by the person who adds it, and lists it', async () => {
    const made = await addLine('  Hello@Maya.Example ', { hours: { timezone: 'UTC', days: [] } });
    expect(made.statusCode, made.body).toBe(200);
    const { line } = made.json();
    lineId = line.id;
    expect(line).toMatchObject({
      kind: 'email',
      address: 'hello@maya.example',
      capabilities: 'texts',
      purpose: 'sales',
      ownerId: member.id,
      privateCodes: false,
      status: 'active',
    });
    const listed = await call('GET', '/v1/ext/channels/lines');
    // Its domain is ready above, so it reaches anyone.
    expect(listed.json()).toEqual({ items: [{ ...line, ready: true }], nextCursor: null });
  });

  it("lists an email line on a domain that isn't ready as not reaching anyone yet (Q7)", async () => {
    const made = (await addLine('waiting@not-ready.example')).json().line;
    const listed = (await call('GET', '/v1/ext/channels/lines')).json().items;
    expect(listed.find((one: { id: string }) => one.id === made.id)).toMatchObject({
      ready: false,
    });
    expect(listed.find((one: { id: string }) => one.id === lineId)).toMatchObject({ ready: true });
    await t.app.orm.em.fork().nativeDelete(LineEntity, { id: made.id });
  });

  it('shows one line, and lets only its owner name its purpose and set its hours (C-060)', async () => {
    const url = `/v1/ext/channels/lines/${lineId}`;
    const shown = await call('GET', url);
    expect(shown.json().line).toMatchObject({ id: lineId, address: 'hello@maya.example' });

    const hours = {
      timezone: 'America/New_York',
      days: [1, 2, 3, 4, 5].map((day) => ({ day, open: '09:00', close: '17:00' })),
    };
    const changed = await call('PATCH', url, member, { purpose: 'support', hours });
    expect(changed.statusCode, changed.body).toBe(200);
    expect(changed.json().line).toMatchObject({ purpose: 'support', hours });
    // Only what is sent changes; hours of null is any time.
    const named = await call('PATCH', url, member, { purpose: 'founder' });
    expect(named.json().line).toMatchObject({ purpose: 'founder', hours });
    const anyTime = await call('PATCH', url, member, { hours: null });
    expect(anyTime.json().line).toMatchObject({ purpose: 'founder', hours: null });
    // Back as the other tests expect it.
    const back = { purpose: 'sales', hours: { timezone: 'UTC', days: [] } };
    expect((await call('PATCH', url, member, back)).json().line).toMatchObject(back);

    // A bad purpose or bad hours are refused, and nothing changes.
    expect((await call('PATCH', url, member, { purpose: 'fun' })).statusCode).toBe(400);
    const badTime = { hours: { timezone: 'UTC', days: [{ day: 1, open: '9am', close: '17:00' }] } };
    expect((await call('PATCH', url, member, badTime)).statusCode).toBe(400);
    expect((await call('GET', url)).json().line).toMatchObject(back);
  });

  it("keeps a line's purpose and hours to its owner, and a line to its workspace (C-060)", async () => {
    const made = await addLine('team@maya.example');
    const id = made.json().line.id;
    await t.app.orm.em.fork().nativeUpdate(LineEntity, { id }, { ownerId: OTHER_ACCOUNT });
    const notYours = await call('PATCH', `/v1/ext/channels/lines/${id}`, member, {
      purpose: 'support',
    });
    expect(notYours.statusCode).toBe(403);
    // Anyone in the workspace may still read it.
    expect((await call('GET', `/v1/ext/channels/lines/${id}`)).json().line.purpose).toBe('sales');

    const em = t.app.orm.em.fork();
    const elsewhere = em.create(LineEntity, {
      accountId: OTHER_ACCOUNT,
      kind: 'email',
      address: 'hello@elsewhere.example',
      capabilities: 'texts',
      purpose: 'sales',
      ownerId: member.id,
      hours: null,
      privateCodes: false,
      status: 'active',
      createdAt: new Date(),
    });
    await em.flush();
    const url = `/v1/ext/channels/lines/${elsewhere.id}`;
    expect((await call('GET', url)).statusCode).toBe(404);
    expect((await call('PATCH', url, member, { purpose: 'support' })).statusCode).toBe(404);
    expect((await call('GET', `/v1/ext/channels/lines/${uuidv7()}`)).statusCode).toBe(404);

    const here = `/v1/ext/channels/lines/${lineId}`;
    expect((await call('GET', here, null)).statusCode).toBe(401);
    expect((await call('PATCH', here, null, { purpose: 'support' })).statusCode).toBe(401);
    expect((await call('GET', here, owner)).statusCode).toBe(403);
    expect((await call('PATCH', here, owner, { purpose: 'support' })).statusCode).toBe(403);
  });

  it('refuses a duplicate address, a bad address, a kind without an adapter and a bad setup', async () => {
    expect((await addLine('hello@maya.example')).statusCode).toBe(409);
    const bad = await addLine('not an address');
    expect(bad.statusCode).toBe(400);
    expect(bad.json().messageKey).toBe('channels.errors.address');
    const phone = await call('POST', '/v1/ext/channels/lines', member, {
      kind: 'phone',
      address: '+15550100',
      purpose: 'support',
    });
    expect(phone.json().messageKey).toBe('channels.errors.noAdapter');
    expect((await addLine('voice@maya.example', { capabilities: 'voice' })).json().messageKey).toBe(
      'channels.errors.capability',
    );
  });

  it('quotes a send without sending it, with the consent the channel needs', async () => {
    const answer = await call('GET', `/v1/ext/channels/quote?lineId=${lineId}&count=1000`);
    expect(answer.statusCode, answer.body).toBe(200);
    expect(answer.json().consent).toBe('email');
    expect(answer.json().costCents).toBeCloseTo(EMAIL_COST_CENTS * 1000);
    expect((await call('GET', `/v1/ext/channels/quote?lineId=${PERSON}`)).statusCode).toBe(404);
    expect((await messages()).json().items).toEqual([]);
  });

  it('sends on the line through the adapter, with the host footer, and records the message', async () => {
    const sent = await send(lineId, ' Maya@Example.com ', { subject: 'Hi', personId: PERSON });
    expect(sent.statusCode, sent.body).toBe(200);
    const { message } = sent.json();
    expect(message).toMatchObject({
      lineId,
      channel: 'email',
      direction: 'out',
      personId: PERSON,
      peer: 'maya@example.com',
      subject: 'Hi',
      body: 'Hello',
      status: 'delivered',
      costCents: EMAIL_COST_CENTS,
    });
    expect(message.providerId).toMatch(/^sim_/);
    expect(seen.at(-1)).toEqual({
      to: 'maya@example.com',
      subject: 'Hi',
      body: 'Hello',
      cc: [],
      footer: FOOTER,
      fromName: null,
      replyTo: null,
      inReplyTo: null,
      references: [],
    });
    const events = await t.app.orm.em.fork().find(Event, { name: 'channels.message_status' });
    expect(events.length).toBeGreaterThanOrEqual(2);
  });

  it('hands the adapter the sender name and reply address, and refuses a reply address that is not one', async () => {
    const sent = await send(lineId, 'maya@example.com', {
      fromName: 'Lumen Notes',
      replyTo: ' Maya@Example.com ',
    });
    expect(sent.statusCode, sent.body).toBe(200);
    expect(seen.at(-1)).toMatchObject({ fromName: 'Lumen Notes', replyTo: 'maya@example.com' });
    const before = (await messages()).json().items.length;
    const refused = await send(lineId, 'maya@example.com', { replyTo: 'not an address' });
    expect(refused.statusCode).toBe(400);
    expect((await messages()).json().items.length).toBe(before);
  });

  it.each([
    ['bounce@maya.example', 'bounced'],
    ['complaint@maya.example', 'complained'],
  ])('says %s %s, as the provider would report it', async (to, status) => {
    expect(simulated(to)).toBe(status);
    expect((await send(lineId, to)).json().message.status).toBe(status);
  });

  it('refuses a send to a bad address, on a paused line and on a receive-only line', async () => {
    expect((await send(lineId, 'nobody')).json().messageKey).toBe('channels.errors.address');
    const em = t.app.orm.em.fork();
    const quiet = await addLine('quiet@maya.example', { capabilities: 'receive_only' });
    expect((await send(quiet.json().line.id, 'a@b.example')).json().messageKey).toBe(
      'channels.errors.receiveOnly',
    );
    await em.nativeUpdate(LineEntity, { id: lineId }, { status: 'paused' });
    expect((await send(lineId, 'a@b.example')).json().messageKey).toBe('channels.errors.paused');
    await em.nativeUpdate(LineEntity, { id: lineId }, { status: 'active' });
  });

  it('takes in a message and a provider report, and ignores what it cannot place', async () => {
    const arrival = { type: 'message', to: 'HELLO@maya.example', from: 'Sam@Example.com' };
    const stored = await receive({ ...arrival, subject: 'Question', body: 'Do you ship?' });
    expect(stored).toEqual({ status: 'stored' });
    const [got] = (await messages('?direction=in')).json().items;
    expect(got).toMatchObject({
      direction: 'in',
      peer: 'sam@example.com',
      body: 'Do you ship?',
      status: 'received',
      costCents: 0,
    });

    const [out] = (await messages('?direction=out&limit=50')).json().items.slice(-1);
    const report = (status: string) =>
      receive({ type: 'status', providerId: out.providerId, status });
    expect(await receive({ type: 'email.opened', data: { email_id: 'unknown-message' } })).toEqual({
      status: 'ignored',
    });
    expect(await receive({ type: 'email.opened', data: { email_id: out.providerId } })).toEqual({
      status: 'updated',
    });
    expect(await receive({ eventType: 'Open', mail: { messageId: out.providerId } })).toEqual({
      status: 'updated',
    });
    expect(await report('complained')).toEqual({ status: 'updated' });
    // A late "sent" never takes back a settled status.
    expect(await report('sent')).toEqual({ status: 'ignored' });
    expect((await messages('?direction=out&limit=50')).json().items.slice(-1)[0].status).toBe(
      'complained',
    );

    expect((await call('GET', `/v1/ext/channels/message-opens?ids=${out.id}`)).json()).toEqual({
      opened: [out.id],
    });

    for (const nothing of [
      { ...arrival, to: 'nobody@maya.example', body: 'x' },
      { ...arrival, to: 'not an address', body: 'x' },
      { ...arrival, from: 'nope', body: 'x' },
      { type: 'status', providerId: 'sim_unknown', status: 'delivered' },
      { type: 'something else' },
    ]) {
      expect(await receive(nothing)).toEqual({ status: 'ignored' });
    }
    expect(await receive({}, 'phone')).toEqual({ status: 'ignored' });
  });

  it('shuts the receive door to a signed-in member and to any key but its own (C-074)', async () => {
    const door = '/v1/ext/channels/receive/email';
    const mail = { type: 'message', to: 'hello@maya.example', from: 'sam@example.com', body: 'Hi' };
    const accountId = member.accountIds?.[0] as string;
    const before = (await messages('?direction=in&limit=100')).json().items.length;
    for (const who of [
      member,
      // A key scoped to another extension, and a key for this one that acts for no workspace.
      { ...providerFor(accountId), intakeOf: 'flows' },
      { ...providerFor(accountId), accountId: undefined },
    ]) {
      const res = await call('POST', door, who, mail);
      expect(res.statusCode, res.body).toBe(403);
    }
    expect((await call('POST', door, null, mail)).statusCode).toBe(401);
    expect((await messages('?direction=in&limit=100')).json().items).toHaveLength(before);
    // What the door asks of a caller: a key for this extension acting for one workspace, and no one else.
    const admit = (actor: Actor | null) => () => fromProvider(t.app.ctx({ actor }));
    expect(admit(providerFor(accountId))()).toBe(accountId);
    for (const actor of [
      null,
      member,
      { ...providerFor(accountId), intakeOf: 'flows' },
      { ...providerFor(accountId), accountId: undefined },
    ]) {
      expect(admit(actor)).toThrow();
    }
  });

  it('lists messages a page at a time, by line, direction and person', async () => {
    const first = (await messages('?limit=2')).json();
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).not.toBeNull();
    const second = (await messages(`?limit=2&cursor=${first.nextCursor}`)).json();
    expect(second.items[0].id).not.toBe(first.items[0].id);
    expect((await messages(`?lineId=${lineId}&personId=${PERSON}`)).json().items).toHaveLength(1);
    expect((await messages('?direction=in')).json().items).toHaveLength(1);
  });

  it("keeps a private line's messages to its owner", async () => {
    const made = await addLine('codes@maya.example', { privateCodes: true });
    const id = made.json().line.id;
    await send(id, 'maya@example.com', { body: 'Your code is 123456' });
    expect((await messages(`?lineId=${id}`)).json().items).toHaveLength(1);
    await t.app.orm.em.fork().nativeUpdate(LineEntity, { id }, { ownerId: OTHER_ACCOUNT });
    expect((await messages(`?lineId=${id}`)).json().items).toEqual([]);
    const all = (await messages('?limit=100')).json().items;
    expect(all.some((m: { lineId: string }) => m.lineId === id)).toBe(false);
  });

  it('refuses an operator, a caller who is not signed in, and a machine', async () => {
    expect((await call('GET', '/v1/ext/channels/lines', owner)).statusCode).toBe(403);
    expect((await call('GET', '/v1/ext/channels/messages', null)).statusCode).toBe(401);
    const machine = {
      kind: 'client',
      via: 'api-key',
      id: member.id,
      accountIds: member.accountIds,
    };
    const asMachine = await call('POST', '/v1/ext/channels/send', machine, {
      lineId,
      to: 'a@b.example',
      body: 'Hi',
    });
    expect(asMachine.statusCode).toBe(403);
  });

  it('prices an email at $0.10 per 1,000 plus 20%: 1,000 emails are 12 cents (C-122)', () => {
    expect(MARKUP_PERCENT).toBe(20);
    expect(EMAIL_COST_CENTS).toBeCloseTo(0.012, 10);
    expect(EMAIL_COST_CENTS * 1000).toBeCloseTo(12, 10);
  });

  it('has an adapter for email and none yet for the other kinds', () => {
    expect(adapterFor('email')?.consent).toBe('email');
    expect(adapterFor('phone')).toBeUndefined();
  });

  it('keeps a domain name to a name: from an address, in lower case, and nothing else', () => {
    expect(domainName(' Maya@Lumen-Notes.Example. ')).toBe('lumen-notes.example');
    expect(domainName('shop.maya.example')).toBe('shop.maya.example');
    for (const bad of ['', 'localhost', 'not a domain', 'a..b.example', '-a.example', 'a.1']) {
      expect(domainName(bad), bad).toBeNull();
    }
  });

  it('refuses a name that is not a domain, and one that another workspace has', async () => {
    const bad = await addDomain('not a domain');
    expect(bad.statusCode).toBe(400);
    expect(bad.json().messageKey).toBe('channels.errors.domain');
    const em = t.app.orm.em.fork();
    em.create(DomainEntity, {
      id: uuidv7(),
      accountId: OTHER_ACCOUNT,
      name: 'taken.example',
      status: 'ready',
      checkedAt: null,
      createdAt: new Date(),
    });
    await em.flush();
    const taken = await addDomain('taken.example');
    expect(taken.statusCode).toBe(409);
    expect(taken.json().messageKey).toBe('channels.errors.domainTaken');
    // Nor can another workspace's domain be checked, or have an address added, by this one.
    const other = await t.app.orm.em.fork().findOneOrFail(DomainEntity, { name: 'taken.example' });
    expect((await check(other.id)).statusCode).toBe(404);
    expect((await addAddress(other.id, 'hello')).statusCode).toBe(404);
  });

  it('says not seen yet while a record is missing, wrong after an hour, and right once it is there', async () => {
    const { domain } = (await addDomain('late.example')).json();
    const sign = domain.records[1];
    dns.withdraw(sign);

    // Five of six records are there; the second signing one is still on its way.
    const early = (await check(domain.id)).json().domain;
    expect(early.status).toBe('pending');
    expect(early.records.map((r: { state: string }) => r.state)).toEqual([
      'ready',
      'pending',
      'ready',
      'ready',
      'ready',
      'ready',
    ]);

    // An hour on, it names the record that is missing, and the others stay right.
    const em = t.app.orm.em.fork();
    await em.nativeUpdate(
      DomainEntity,
      { id: domain.id },
      { createdAt: new Date(Date.now() - WAIT_MS - 1000) },
    );
    const late = (await check(domain.id)).json().domain;
    expect(late.status).toBe('wrong');
    expect(late.records.map((r: { state: string }) => r.state)).toEqual([
      'ready',
      'wrong',
      'ready',
      'ready',
      'ready',
      'ready',
    ]);

    // Pasted at last: ready.
    dns.publish(sign);
    expect((await check(domain.id)).json().domain.status).toBe('ready');
  });

  it('says a record with another value is wrong at once, whatever its case or trailing dot', async () => {
    const { domain } = (await addDomain('value.example')).json();
    const [first, second, third] = domain.records;
    dns.publish(second, 'someone.elses.example');
    dns.publish(first, `"${first.value.toUpperCase()}"`);
    dns.publish(third, `${third.value}.`);
    const answer = (await check(domain.id)).json().domain;
    expect(answer.status).toBe('wrong');
    expect(answer.records.map((r: { state: string }) => r.state)).toEqual([
      'ready',
      'wrong',
      'ready',
      'ready',
      'ready',
      'ready',
    ]);
  });

  it('plays each state by the name of the domain on the fake DNS', async () => {
    const wrong = (await addDomain('wrong.example')).json().domain;
    expect(
      (await check(wrong.id)).json().domain.records.map((r: { state: string }) => r.state),
    ).toEqual(['ready', 'wrong', 'ready', 'ready', 'ready', 'ready']);
    const missing = (await addDomain('missing.example')).json().domain;
    const answer = (await check(missing.id)).json().domain;
    expect(answer.status).toBe('pending');
    expect(answer.checkedAt).not.toBeNull();
    const direct = new FakeDns();
    const record = {
      purpose: 'allowed',
      position: 0,
      type: 'TXT',
      name: 'x.example',
      value: 'v',
    } as const;
    expect(await direct.lookup('x.example', record)).toEqual(['v']);
    direct.withdraw(record);
    expect(await direct.lookup('x.example', record)).toEqual([]);
  });

  it('lists domains newest first, a page at a time', async () => {
    const first = (await call('GET', '/v1/ext/channels/domains?limit=2')).json();
    expect(first.items).toHaveLength(2);
    expect(first.items[0].records).toHaveLength(6);
    expect(first.nextCursor).not.toBeNull();
    const second = (
      await call('GET', `/v1/ext/channels/domains?limit=2&cursor=${first.nextCursor}`)
    ).json();
    expect(second.items[0].id).not.toBe(first.items[0].id);
    expect((await call('GET', '/v1/ext/channels/domains', owner)).statusCode).toBe(403);
    expect((await call('GET', '/v1/ext/channels/domains', null)).statusCode).toBe(401);
  });

  it('adds addresses on a ready domain as email lines the caller owns, and not before', async () => {
    const made = await addAddress(mayaDomain, ' Support ');
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json().line).toMatchObject({
      kind: 'email',
      address: 'support@maya.example',
      purpose: 'support',
      ownerId: member.id,
      status: 'active',
    });
    expect((await addAddress(mayaDomain, 'maya', 'founder')).json().line.address).toBe(
      'maya@maya.example',
    );
    expect((await addAddress(mayaDomain, 'support')).statusCode).toBe(409);
    expect((await addAddress(mayaDomain, 'a@b')).json().messageKey).toBe('channels.errors.address');
    expect((await addAddress(uuidv7(), 'hello')).statusCode).toBe(404);

    const missing = await t.app.orm.em
      .fork()
      .findOneOrFail(DomainEntity, { name: 'missing.example' });
    const early = await addAddress(missing.id, 'hello');
    expect(early.statusCode).toBe(400);
    expect(early.json().messageKey).toBe('channels.errors.domainNotReady');
    // The same line, once added, is a line like any other: it sends.
    const sent = await send(made.json().line.id, 'sam@example.com');
    expect(sent.json().message.status).toBe('delivered');
  });

  it("sends only to its owner, who gets the replies, until the line's domain is ready (Q7)", async () => {
    const her = (await herAddress()).toLowerCase();
    expect(her).not.toBe('');
    // A line on a domain that is added but not ready, and one on a domain nobody added (the shared one).
    for (const address of ['hello@missing.example', 'w1@shared.example']) {
      const line = (await addLine(address)).json().line;
      const before = (await messages('?limit=100')).json().items.length;
      const refused = await send(line.id, 'sam@example.com');
      expect(refused.statusCode, address).toBe(400);
      expect(refused.json().messageKey).toBe('channels.errors.ownAddressOnly');
      expect((await messages('?limit=100')).json().items.length).toBe(before);

      const own = await send(line.id, ` ${her.toUpperCase()} `, {
        fromName: 'Lumen Notes',
        replyTo: 'sam@example.com',
      });
      expect(own.statusCode, own.body).toBe(200);
      expect(own.json().message.status).toBe('delivered');
      // The reply address is the owner's whatever the caller asked for; the business name shows.
      expect(seen.at(-1)).toMatchObject({ to: her, fromName: 'Lumen Notes', replyTo: her });
    }
  });

  it('holds a line again when its domain goes wrong, and frees it when it is right', async () => {
    const late = await t.app.orm.em.fork().findOneOrFail(DomainEntity, { name: 'late.example' });
    const line = (await addAddress(late.id, 'hello')).json().line;
    expect((await send(line.id, 'sam@example.com')).statusCode).toBe(200);
    const [, sign] = (
      await t.app.orm.em.fork().find(DomainRecordEntity, { domainId: late.id })
    ).sort((a, b) => a.position - b.position);
    if (!sign) throw new Error('no record');
    dns.publish(sign, 'elsewhere.example');
    expect((await check(late.id)).json().domain.status).toBe('wrong');
    expect((await send(line.id, 'sam@example.com')).json().messageKey).toBe(
      'channels.errors.domainHeld',
    );
    dns.publish(sign);
    expect((await check(late.id)).json().domain.status).toBe('ready');
    expect((await send(line.id, 'sam@example.com')).statusCode).toBe(200);
  });

  it('sends nothing on a line whose owner is not known, and limits only email lines', async () => {
    const em = t.app.orm.em.fork();
    const orphan = em.create(LineEntity, {
      accountId: MINIMAL.account.id,
      kind: 'email',
      address: 'orphan@missing.example',
      capabilities: 'texts',
      purpose: 'support',
      ownerId: null,
      hours: null,
      privateCodes: false,
      status: 'active',
      createdAt: new Date(),
    });
    await em.flush();
    expect((await send(orphan.id, 'sam@example.com')).json().messageKey).toBe(
      'channels.errors.ownAddressOnly',
    );
    const ctx = t.app.ctx();
    expect(await limitedTo(ctx, MINIMAL.account.id, orphan as Line)).toBe('');
    // A line of another kind has no domain to wait for.
    const phone = { ...orphan, kind: 'phone', address: '+15550100' } as Line;
    expect(await limitedTo(ctx, MINIMAL.account.id, phone)).toBeNull();
  });

  it('exports and deletes only the requested account through its privacy handlers', async () => {
    const em = t.app.orm.em.fork();
    const line = em.create(LineEntity, {
      accountId: OTHER_ACCOUNT,
      kind: 'email',
      address: 'other@else.example',
      capabilities: 'texts',
      purpose: 'support',
      ownerId: null,
      hours: null,
      privateCodes: false,
      status: 'active',
      createdAt: new Date(),
    });
    em.create(MessageEntity, {
      accountId: OTHER_ACCOUNT,
      lineId: line.id,
      channel: 'email',
      direction: 'in',
      personId: null,
      peer: 'x@y.example',
      subject: '',
      body: 'Not yours',
      status: 'received',
      providerId: null,
      costCents: 0,
      createdAt: new Date(),
    });
    const elsewhere = em.create(DomainEntity, {
      id: uuidv7(),
      accountId: OTHER_ACCOUNT,
      name: 'else.example',
      status: 'ready',
      checkedAt: null,
      createdAt: new Date(),
    });
    em.create(DomainRecordEntity, {
      id: uuidv7(),
      accountId: OTHER_ACCOUNT,
      domainId: elsewhere.id,
      purpose: 'allowed',
      position: 0,
      type: 'TXT',
      name: 'else.example',
      value: 'mail-verify=notyours',
      state: 'ready',
    });
    await em.flush();
    const people = { accountId: MINIMAL.account.id, userIds: [MINIMAL.member.id], subjects: {} };
    const exported = await exportChannels(t.app.ctx(), people);
    expect(exported.json['channels/lines.json'].length).toBeGreaterThan(0);
    expect(exported.json['channels/messages.json'].length).toBeGreaterThan(0);
    expect(exported.json['channels/domains.json'].map((d) => d.name)).toContain('maya.example');
    expect(exported.json['channels/domains.json'][0]?.records).toHaveLength(6);
    expect(JSON.stringify(exported)).not.toContain('Not yours');
    expect(JSON.stringify(exported)).not.toContain('notyours');

    await deleteChannels(t.app.ctx(), { ...people, anonymousId: 'anon' });
    const after = await exportChannels(t.app.ctx(), people);
    expect(after.json).toEqual({
      'channels/lines.json': [],
      'channels/send-as.json': [],
      'channels/messages.json': [],
      'channels/domains.json': [],
    });
    const left = t.app.orm.em.fork();
    const owners = [
      (await left.find(MessageEntity, {})).map(({ accountId }) => accountId),
      (await left.find(DomainEntity, {})).map(({ accountId }) => accountId),
      (await left.find(DomainRecordEntity, {})).map(({ accountId }) => accountId),
    ];
    for (const accountIds of owners) {
      expect(accountIds.length).toBeGreaterThan(0);
      expect(new Set(accountIds)).toEqual(new Set([OTHER_ACCOUNT]));
    }
  });
});

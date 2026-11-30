// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, drainJobs, MINIMAL, member } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, enqueue } from '@buffcore/server';
import { expect, it } from 'vitest';
import { FakeDns, setDns } from './dns.ts';
import { recheckReadyDomains } from './domain-jobs.ts';
import { FakeRecordSource, setRecordSource, smtpSource } from './record-source.ts';
import extension from './server.ts';
import { simulateInbound } from './simulate-inbound.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: [],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

it('rechecks only ready domains, holds sending on the broken one and preserves incoming mail', async () => {
  const dns = new FakeDns();
  setDns(dns);
  setRecordSource(new FakeRecordSource());
  const t = await createProductTestApp({
    product,
    modules: [...buffcoreModules(product), extension],
    settings: { channels: { footer: null } },
  });
  try {
    const root = '/v1/ext/channels';
    const post = (path: string, payload: object) =>
      t.server.inject({ method: 'POST', url: root + path, payload, headers: actAs(member) });
    const add = async (name: string) => (await post('/domains', { name })).json().domain;
    const check = async (id: string) => (await post(`/domains/${id}/check`, {})).json().domain;
    const line = async (id: string) =>
      (await post(`/domains/${id}/addresses`, { name: 'hello', purpose: 'support' })).json().line;
    const send = (id: string, to: string) => post('/send', { lineId: id, to, body: 'Hello' });
    const primary = await add('buffapereach.example');
    const other = await add('buffape.example');
    const pending = await add('first-check.example');
    await post(`/domains/${primary.id}/receive`, { way: 'domain' });
    expect((await check(primary.id)).receive.state).toBe('ready');
    await check(other.id);
    const primaryLine = await line(primary.id);
    const otherLine = await line(other.id);

    const migration = t.app
      .migrationSets()
      .find(({ module }) => module === 'channels')
      ?.migrations.find(({ name }) => name === '0008-last-ready-at');
    if (!migration) throw new Error('Missing channels/0008-last-ready-at migration');
    const em = t.app.orm.em.fork();
    await em.transactional(async (tx) => {
      await tx.execute(migration.down);
      const column = await tx.execute(
        `select column_name from information_schema.columns
         where table_schema = current_schema() and table_name = 'channels_domain'
         and column_name = 'last_ready_at'`,
      );
      expect(column).toHaveLength(0);
      await tx.execute(migration.up);
    });
    const list = async () => {
      const response = await t.server.inject({ url: `${root}/domains`, headers: actAs(member) });
      return response.json().items as {
        id: string;
        status: string;
        checkedAt: string | null;
        lastReadyAt: string | null;
      }[];
    };
    const before = await list();
    const lastReadyAt = before.find((d) => d.id === primary.id)?.lastReadyAt;
    expect(lastReadyAt).toBeTruthy();
    dns.withdraw(primary.records[0]);

    expect(recheckReadyDomains.every).toBe('0 3 * * *');
    await enqueue(t.app.ctx({}), recheckReadyDomains.name);
    await drainJobs(t.app);
    expect(await list()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: primary.id, status: 'wrong', lastReadyAt }),
        expect.objectContaining({ id: other.id, status: 'ready' }),
        expect.objectContaining({
          id: pending.id,
          status: 'pending',
          checkedAt: null,
          lastReadyAt: null,
        }),
      ]),
    );
    const blocked = await send(primaryLine.id, MINIMAL.member.email);
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().messageKey).toBe('channels.errors.domainHeld');
    expect((await send(otherLine.id, 'sample@example.com')).statusCode).toBe(200);
    expect(
      await simulateInbound(t.app, MINIMAL.account.id, {
        from: 'sample@example.com',
        to: primaryLine.address,
        subject: 'Still arriving',
        body: 'Hello',
      }),
    ).toBe('stored');

    dns.publish(primary.records[0]);
    expect((await check(primary.id)).status).toBe('ready');
    expect((await send(primaryLine.id, 'sample@example.com')).statusCode).toBe(200);
  } finally {
    setDns(new FakeDns());
    setRecordSource(smtpSource);
    await t.close();
  }
});

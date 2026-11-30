// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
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
import extension from './server.ts';

// C-130: what the console's sending health reads of channels: for every workspace, the emails that went each day
// (in one named zone) and how many of them bounced or were marked as spam. Counts only, never an address or a word of
// a message. Reach's Owner and Support read it; nobody else does.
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

const LIST = '/v1/ext/channels/admin/sending';
const MAYA = MINIMAL.account.id;
const OTHER = uuidv7();
const support = { ...owner, id: uuidv7(), roles: ['support'] } as typeof owner;
const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000);
const FROM = new Date(Date.now() - 7 * 86_400_000).toISOString();

interface Item {
  accountId: string;
  day: string;
  sent: number;
  bounced: number;
  complained: number;
}

describe('the console reads what each workspace sent from channels (C-130)', () => {
  let t: TestApp;
  const rows = (sql: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(sql, params);
  const read = (query: string, who: object = owner) =>
    t.server.inject({ method: 'GET', url: `${LIST}?${query}`, headers: actAs(who as never) });
  const items = async (zone = 'America/New_York') =>
    ((await read(`from=${encodeURIComponent(FROM)}&zone=${zone}`)).json() as { items: Item[] })
      .items;
  /** Messages a workspace's line carried, each in the status and direction given, at the time given. */
  const message = (
    accountId: string,
    status: string,
    at: Date,
    over: { direction?: string; channel?: string } = {},
  ) =>
    rows(
      `insert into channels_message
         (id, account_id, line_id, channel, direction, peer, subject, body, status, cost_cents, created_at)
       values (?, ?, ?, ?, ?, 'someone@example.com', 's', 'b', ?, 0, ?)`,
      [uuidv7(), accountId, uuidv7(), over.channel ?? 'email', over.direction ?? 'out', status, at],
    );

  beforeAll(async () => {
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
    const at = hoursAgo(1);
    for (const status of ['sent', 'delivered', 'delivered', 'bounced', 'complained']) {
      await message(MAYA, status, at);
    }
    // What hasn't gone, what came in, a call and what is older than the window are none of this week's sending.
    await message(MAYA, 'queued', at);
    await message(MAYA, 'received', at, { direction: 'in' });
    await message(MAYA, 'delivered', at, { channel: 'phone' });
    await message(MAYA, 'delivered', new Date(Date.now() - 30 * 86_400_000));
    await message(OTHER, 'delivered', at);
  });
  afterAll(() => t?.close());

  it('counts the emails that went, and which bounced or were marked as spam, for each workspace', async () => {
    const got = await items();
    const total = (id: string, key: 'sent' | 'bounced' | 'complained') =>
      got.filter((i) => i.accountId === id).reduce((n, i) => n + i[key], 0);
    expect(total(MAYA, 'sent')).toBe(5);
    expect(total(MAYA, 'bounced')).toBe(1);
    expect(total(MAYA, 'complained')).toBe(1);
    expect(total(OTHER, 'sent')).toBe(1);
    expect(total(OTHER, 'bounced')).toBe(0);
  });

  it('puts each on its day in the zone asked, which is not always the same day', async () => {
    const [ny] = await items('America/New_York');
    const [auckland] = await items('Pacific/Auckland');
    // The day an hour ago was, as a calendar date, in each zone.
    const dayIn = (zone: string) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(hoursAgo(1));
    expect(ny?.day).toBe(dayIn('America/New_York'));
    expect(auckland?.day).toBe(dayIn('Pacific/Auckland'));
    expect(ny?.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('carries counts and days only: no address, no words', async () => {
    const body = (await read(`from=${encodeURIComponent(FROM)}&zone=Etc/UTC`)).body;
    expect(body).not.toMatch(/someone@example\.com/);
    expect(Object.keys(JSON.parse(body).items[0]).sort()).toEqual([
      'accountId',
      'bounced',
      'complained',
      'day',
      'sent',
    ]);
  });

  it('is for the Owner and Support, on the route, and refuses a member and a bad question', async () => {
    const query = `from=${encodeURIComponent(FROM)}&zone=Etc/UTC`;
    expect((await read(query)).statusCode).toBe(200);
    expect((await read(query, support)).statusCode).toBe(200);
    expect((await read(query, member)).statusCode).toBe(403);
    expect((await read(`from=${encodeURIComponent(FROM)}&zone=Not/AZone`)).statusCode).toBe(400);
    expect((await read('from=yesterday&zone=Etc/UTC')).statusCode).toBe(400);
  });
});

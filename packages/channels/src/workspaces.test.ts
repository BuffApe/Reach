// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { AuditLog } from '@buffcore/modules/audit';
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

// C-128: what the console's Workspaces list and page read of channels: for every workspace, how many
// addresses of its own it has and when it last sent and received (counts and times, offered to
// `reach`), and one workspace's addresses (an audited read of contact data). Only an operator reads.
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

const BASE = '/v1/ext/channels/admin';
const MAYA = MINIMAL.account.id;
const OTHER = uuidv7();
// One moment for the whole file: read once, so what setup stored and what a test expects agree on a slow machine.
const NOW = Date.now();
const day = (n: number) => new Date(NOW - n * 86_400_000);

describe('the console reads workspaces from channels (C-128)', () => {
  let t: TestApp;
  const rows = (sql: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(sql, params);
  const read = (url: string, who: object = owner) =>
    t.server.inject({ method: 'GET', url: `${BASE}${url}`, headers: actAs(who as never) });
  const line = (
    accountId: string,
    address: string,
    extra: { personal?: boolean; at?: Date } = {},
  ) =>
    rows(
      `insert into channels_line
         (id, account_id, kind, address, capabilities, purpose, owner_id, status, personal, created_at)
       values (?, ?, 'email', ?, 'texts', 'sales', ?, 'active', ?, ?)`,
      [
        uuidv7(),
        accountId,
        address,
        extra.personal ? member.id : null,
        !!extra.personal,
        extra.at ?? new Date(),
      ],
    );
  const domain = (
    accountId: string,
    name: string,
    status: 'ready' | 'pending' | 'wrong',
    at: Date,
  ) =>
    rows(
      `insert into channels_domain (id, account_id, name, status, service, catch_all, created_at)
       values (?, ?, ?, ?, 'smtp', false, ?)`,
      [uuidv7(), accountId, name, status, at],
    );

  beforeAll(async () => {
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
    // Maya: two domains (one ready, one still being checked), the team's address and a member's own on
    // the first, a team address on the second, and the shared one on neither.
    await domain(MAYA, 'lumen.example', 'ready', day(5));
    await domain(MAYA, 'lumennotes.example', 'pending', day(4));
    await line(MAYA, 'hello@lumen.example', { at: day(3) });
    await line(MAYA, 'maya@lumen.example', { personal: true, at: day(2) });
    await line(MAYA, 'news@lumennotes.example', { at: day(1) });
    await line(MAYA, 'lumen-notes@reach.test', { at: day(6) });
    const [first] = await rows('select id from channels_line where account_id = ? limit 1', [MAYA]);
    await rows(
      `insert into channels_message
         (id, account_id, line_id, channel, direction, peer, subject, body, status, cost_cents, created_at)
       values (?, ?, ?, 'email', 'out', 'a@example.com', 's', 'b', 'sent', 0, ?),
              (?, ?, ?, 'email', 'out', 'a@example.com', 's', 'b', 'sent', 0, ?),
              (?, ?, ?, 'email', 'in', 'a@example.com', 's', 'b', 'received', 0, ?)`,
      [
        uuidv7(),
        MAYA,
        first?.id,
        day(3),
        uuidv7(),
        MAYA,
        first?.id,
        day(1),
        uuidv7(),
        MAYA,
        first?.id,
        day(2),
      ],
    );
    // Another workspace with only the shared address and no message.
    await line(OTHER, 'other@reach.test');
  });
  afterAll(() => t?.close());

  it('is the operator’s: a member of the workspace is refused each', async () => {
    for (const url of ['/activity', `/workspaces/${MAYA}/lines`]) {
      expect((await read(url, member)).statusCode).toBe(403);
      expect((await read(url)).statusCode).toBe(200);
    }
  });

  it('counts a workspace’s own addresses (not the shared one) and its last send and receive', async () => {
    const { items } = (await read('/activity')).json() as {
      items: {
        accountId: string;
        lines: number;
        lastSent: string | null;
        lastReceived: string | null;
      }[];
    };
    const maya = items.find((i) => i.accountId === MAYA);
    expect(maya?.lines).toBe(3);
    // The later of two sends, and the one receive.
    expect(Date.parse(maya?.lastSent ?? '')).toBeCloseTo(day(1).getTime(), -3);
    expect(Date.parse(maya?.lastReceived ?? '')).toBeCloseTo(day(2).getTime(), -3);
    // One with an address on no domain of its own and no message has none of either.
    expect(items.find((i) => i.accountId === OTHER)).toBeUndefined();
  });

  it('lists a workspace’s own addresses oldest first: whose, what for, ready or waiting', async () => {
    const body = (await read(`/workspaces/${MAYA}/lines`)).json() as {
      lines: {
        address: string;
        status: string;
        purpose: string;
        owner: { kind: string; name?: string };
      }[];
      waitingDomain: string | null;
      waitingSince: string | null;
      shared: string | null;
    };
    expect(body.lines.map((l) => [l.address, l.status, l.purpose])).toEqual([
      ['hello@lumen.example', 'ready', 'sales'],
      ['maya@lumen.example', 'ready', 'sales'],
      ['news@lumennotes.example', 'waiting', 'sales'],
    ]);
    // A member's own address names them; the team's address is the whole team's.
    expect(body.lines[0]?.owner).toEqual({ kind: 'team' });
    expect(body.lines[1]?.owner.kind).toBe('member');
    expect(body.waitingDomain).toBe('lumennotes.example');
    // Since it was added (four days ago), which is how long its addresses have waited.
    expect(Date.parse(body.waitingSince ?? '')).toBeCloseTo(day(4).getTime(), -3);
    expect(body.shared).toBe('lumen-notes@reach.test');
  });

  it('says a workspace with only the shared address has none of its own', async () => {
    const body = (await read(`/workspaces/${OTHER}/lines`)).json();
    expect(body).toEqual({
      lines: [],
      waitingDomain: null,
      waitingSince: null,
      shared: 'other@reach.test',
    });
  });

  it('records each read of the addresses as an audited read', async () => {
    const audited = await t.app.orm.em
      .fork()
      .find(AuditLog, { action: 'channels.list_workspace_lines' });
    expect(audited.length).toBeGreaterThanOrEqual(3);
  });
});

// @vitest-environment node
import { uuidv7 } from '@buffcore/db';
import { AuditLog } from '@buffcore/modules/audit';
import { Account, AccountMember, User } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition, { identity } from './app.ts';

/**
 * C-128: Reach's staff see every workspace and open one. The list answers in the route's order (newest
 * activity first, then newest joined), searches a workspace's name or its owner's email, and is an
 * audited read; a workspace's Lines and Balance are read for the workspace named, never the caller's.
 * Only an operator holds these routes: a member, Maya included, is refused.
 */

const MAYA = MINIMAL.account.id;
const WORKSPACES = '/v1/ext/reach/admin/workspaces';
const ACTIVITY = '/v1/ext/channels/admin/activity';

interface Row {
  id: string;
  name: string;
  owner: { name: string; email: string };
  lines: number;
  balanceCents: number;
  joinedAt: string;
  lastSent?: string;
  lastReceived?: string;
}

describe("Reach's staff read every workspace (C-128)", () => {
  let t: TestApp;
  // Three more workspaces besides Maya's, each with an owner.
  const days = (n: number) => new Date(Date.now() - n * 86_400_000);
  // An account's ID is a UUIDv7 and says when it joined, so each is made at the day it joined.
  const idAt = (at: Date) => {
    const hex = `${at.getTime().toString(16).padStart(12, '0')}${uuidv7().replaceAll('-', '').slice(12)}`;
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };
  const kettle = { account: idAt(days(20)), user: uuidv7(), email: 'priya@kettlecrumb.example' };
  const fern = { account: idAt(days(10)), user: uuidv7(), email: 'dan@fernwoodyoga.example' };
  const quill = { account: idAt(days(3)), user: uuidv7(), email: 'tomas@quillstudio.example' };

  const operator = (url: string) => t.server.inject({ method: 'GET', url, headers: actAs(owner) });
  const list = async (query = '') =>
    (await operator(`${WORKSPACES}${query}`)).json() as {
      items: Row[];
      nextCursor: string | null;
      total: number;
    };
  const rows = async (sql: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(sql, params);

  /** An email arrived at a workspace's address, and one went out, at the times given. */
  const activity = async (accountId: string, lineId: string, sent: Date, received: Date) => {
    await rows(
      `insert into channels_message
         (id, account_id, line_id, channel, direction, peer, subject, body, status, cost_cents, created_at)
       values (?, ?, ?, 'email', 'out', 'someone@example.com', 's', 'b', 'sent', 0, ?),
              (?, ?, ?, 'email', 'in', 'someone@example.com', 's', 'b', 'received', 0, ?)`,
      [uuidv7(), accountId, lineId, sent, uuidv7(), accountId, lineId, received],
    );
  };
  const line = async (accountId: string, address: string) =>
    String(
      (
        await rows(
          `insert into channels_line (id, account_id, kind, address, capabilities, purpose, status, created_at)
           values (?, ?, 'email', ?, 'texts', 'support', 'active', now()) returning id`,
          [uuidv7(), accountId, address],
        )
      )[0]?.id,
    );
  const domain = (accountId: string, name: string, status: 'ready' | 'pending') =>
    rows(
      `insert into channels_domain (id, account_id, name, status, service, catch_all, created_at)
       values (?, ?, ?, ?, 'smtp', false, now())`,
      [uuidv7(), accountId, name, status],
    );

  beforeAll(async () => {
    t = await createProductTestApp(composition);
    const em = t.app.orm.em.fork();
    for (const [who, name, joined] of [
      [kettle, 'Priya Raman', days(20)],
      [fern, 'Daniel Mensah', days(10)],
      [quill, 'Tomás Ruiz', days(3)],
    ] as const) {
      em.create(User, {
        id: who.user,
        name,
        email: who.email,
        emailVerified: true,
        locale: 'en',
        createdAt: joined,
        updatedAt: joined,
      });
      em.create(Account, {
        id: who.account,
        displayId: `${identity.displayPrefix}-${name.slice(0, 3).toUpperCase()}001`,
        kind: identity.accountKind,
        defaultLocale: 'en',
        createdAt: joined,
      });
      em.create(AccountMember, {
        accountId: who.account,
        userId: who.user,
        role: 'owner',
        isPrimary: true,
      });
    }
    await em.flush();

    // Kettle & Crumb: a ready domain with two addresses, and the shared address; busy a day ago.
    await domain(kettle.account, 'kettlecrumb.example', 'ready');
    const kettleLine = await line(kettle.account, 'hello@kettlecrumb.example');
    await line(kettle.account, 'orders@kettlecrumb.example');
    await line(kettle.account, 'kettle-crumb@reach.test');
    await activity(kettle.account, kettleLine, days(1), days(2));
    // Fernwood Yoga: one address waiting on its domain; active longer ago than Kettle.
    await domain(fern.account, 'fernwoodyoga.example', 'pending');
    const fernLine = await line(fern.account, 'dan@fernwoodyoga.example');
    await activity(fern.account, fernLine, days(6), days(5));
    // Quill Studio has done nothing; it joined most recently of the quiet ones. Maya's is quieter still.
    await rows(
      `insert into reach_site_profile (id, account_id, business_name, line, tone, questions, source, edited, read_cost_cents)
       values (?, ?, 'Kettle & Crumb', 'Bakery', 'Warm', '[]', 'questions', false, 0)`,
      [uuidv7(), kettle.account],
    );
  });
  afterAll(() => t?.close());

  it('refuses a member, and answers the operator', async () => {
    for (const url of [WORKSPACES, ACTIVITY]) {
      expect(
        (await t.server.inject({ method: 'GET', url, headers: actAs(member) })).statusCode,
      ).toBe(403);
      expect((await operator(url)).statusCode).toBe(200);
    }
    const other = `/v1/ext/channels/admin/workspaces/${MAYA}/lines`;
    expect(
      (await t.server.inject({ method: 'GET', url: other, headers: actAs(member) })).statusCode,
    ).toBe(403);
    const balance = `${WORKSPACES}/${MAYA}/balance`;
    expect(
      (await t.server.inject({ method: 'GET', url: balance, headers: actAs(member) })).statusCode,
    ).toBe(403);
  });

  it('lists every workspace, newest activity first, then the quiet ones newest joined first', async () => {
    const { items, total } = await list();
    expect(total).toBe(4);
    expect(items.map((r) => r.owner.email)).toEqual([
      kettle.email, // last activity a day ago
      fern.email, // five days ago
      quill.email, // nothing, joined 3 days ago
      expect.stringMatching(/./), // Maya's, nothing, joined 40 days ago
    ]);
    // A row with no activity carries when it joined, and says nothing was sent.
    const quiet = items[2] as Row;
    expect(quiet.lastSent).toBeUndefined();
    expect(Date.parse(quiet.joinedAt)).toBeLessThan(Date.now() - 2 * 86_400_000);
  });

  it('says each workspace’s name, owner, own addresses, balance and times', async () => {
    const { items } = await list();
    const kettleRow = items.find((r) => r.owner.email === kettle.email) as Row;
    expect(kettleRow.name).toBe('Kettle & Crumb');
    expect(kettleRow.owner.name).toBe('Priya Raman');
    // Two on its own domain; the shared address isn't counted.
    expect(kettleRow.lines).toBe(2);
    expect(kettleRow.lastSent).toBeDefined();
    expect(kettleRow.lastReceived).toBeDefined();
    // A workspace that has not looked at its balance will start with the $2.00 starter credit.
    expect(kettleRow.balanceCents).toBe(200);
    // One with no business name yet is its owner's.
    const quillRow = items.find((r) => r.owner.email === quill.email) as Row;
    expect(quillRow.name).toBe('Tomás Ruiz’s workspace');
    expect(quillRow.lines).toBe(0);
  });

  it('searches a name or an owner’s email, and keeps the total whole', async () => {
    const byName = await list('?q=kettle');
    expect(byName.items.map((r) => r.owner.email)).toEqual([kettle.email]);
    expect(byName.total).toBe(4);
    const byEmail = await list('?q=FERNWOOD');
    expect(byEmail.items.map((r) => r.owner.email)).toEqual([fern.email]);
    expect((await list('?q=nobody-by-that-name')).items).toEqual([]);
  });

  it('pages in the same order, with no row twice', async () => {
    const first = await list('?limit=3');
    expect(first.items).toHaveLength(3);
    expect(first.nextCursor).not.toBeNull();
    const second = await list(`?limit=3&cursor=${first.nextCursor}`);
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    const ids = [...first.items, ...second.items].map((r) => r.id);
    expect(new Set(ids).size).toBe(4);
    expect(ids).toEqual((await list()).items.map((r) => r.id));
  });

  it('reads the list as a named, audited read of contact data', async () => {
    const before = (await t.app.orm.em.fork().find(AuditLog, { action: 'reach.list_workspaces' }))
      .length;
    await list();
    const after = await t.app.orm.em.fork().find(AuditLog, { action: 'reach.list_workspaces' });
    expect(after.length).toBe(before + 1);
  });

  it('gives a workspace’s lines: whose, what for, ready or waiting, and its shared address', async () => {
    const read = async (id: string) =>
      (await operator(`/v1/ext/channels/admin/workspaces/${id}/lines`)).json() as {
        lines: { address: string; status: string; purpose: string; owner: { kind: string } }[];
        waitingDomain: string | null;
        waitingSince: string | null;
        shared: string | null;
      };
    const kettleLines = await read(kettle.account);
    expect(kettleLines.lines.map((l) => [l.address, l.status])).toEqual([
      ['hello@kettlecrumb.example', 'ready'],
      ['orders@kettlecrumb.example', 'ready'],
    ]);
    expect(kettleLines.shared).toBe('kettle-crumb@reach.test');
    expect(kettleLines.waitingDomain).toBeNull();
    expect(kettleLines.waitingSince).toBeNull();
    const fernLines = await read(fern.account);
    expect(fernLines.lines).toMatchObject([{ status: 'waiting', owner: { kind: 'team' } }]);
    expect(fernLines.waitingDomain).toBe('fernwoodyoga.example');
    expect(Date.parse(fernLines.waitingSince ?? '')).not.toBeNaN();
    // None yet: the list is empty and there is no shared address to name.
    expect(await read(quill.account)).toEqual({
      lines: [],
      waitingDomain: null,
      waitingSince: null,
      shared: null,
    });
    // The addresses are contact data: opening them is audited.
    const audited = await t.app.orm.em
      .fork()
      .find(AuditLog, { action: 'channels.list_workspace_lines' });
    expect(audited.length).toBeGreaterThanOrEqual(3);
  });

  it('gives a workspace’s balance, newest first from the starter credit', async () => {
    // Maya's own app looks at her balance, which writes her starter credit.
    expect(
      (
        await t.server.inject({
          method: 'GET',
          url: '/v1/ext/reach/balance',
          headers: actAs(member),
        })
      ).statusCode,
    ).toBe(200);
    const read = async (id: string) =>
      (await operator(`${WORKSPACES}/${id}/balance`)).json() as {
        entries: { kind: string; what: string; cents: number }[];
      };
    expect((await read(MAYA)).entries).toMatchObject([
      { kind: 'credit', what: 'starter', cents: 200 },
    ]);
    // One nobody has looked at has no ledger yet: it shows the credit it will start with, writing nothing.
    expect((await read(quill.account)).entries).toMatchObject([
      { kind: 'credit', what: 'starter', cents: 200 },
    ]);
    const stored = await rows(
      'select count(*)::int as n from reach_balance_entry where account_id = ?',
      [quill.account],
    );
    expect(stored[0]?.n).toBe(0);
    expect((await read(uuidv7())).entries).toEqual([]);
  });

  it('tells reach what channels counts: own addresses, and the last send and receive of each', async () => {
    const { items } = (await operator(ACTIVITY)).json() as {
      items: { accountId: string; lines: number; lastSent: string; lastReceived: string }[];
    };
    const of = (id: string) => items.find((i) => i.accountId === id);
    expect(of(kettle.account)?.lines).toBe(2);
    expect(Date.parse(of(kettle.account)?.lastSent ?? '')).toBeGreaterThan(
      Date.parse(of(kettle.account)?.lastReceived ?? ''),
    );
    expect(of(fern.account)?.lines).toBe(1);
    // A workspace with no address and no message is not in it at all.
    expect(of(quill.account)).toBeUndefined();
  });
});

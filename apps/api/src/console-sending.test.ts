// @vitest-environment node
import { uuidv7 } from '@buffcore/db';
import { AuditLog } from '@buffcore/modules/audit';
import { Account, AccountMember, User } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition, { identity } from './app.ts';

/**
 * C-130: Reach's staff see which workspace is hurting Reach's sending, and an Owner pauses and resumes it. The page is
 * `reach.list_sending`, joined from what `channels` counted and what `flows` held and paused; Pause and Resume are the
 * Owner role's, on the route. While Reach's team holds the pause the workspace's own side says so and where to write,
 * never why, and its team can't lift it. Counts and rates only: no message's words and no address. Hermetic: made-up
 * workspaces and messages written straight into the tables, no live send.
 */

const LIST = '/v1/ext/reach/admin/sending';
const SUPPORT = 'support@buffape.com';
const WHY = 'Spam traps in Tuesday’s send';

interface Day {
  day: string;
  sent: number;
  held: number;
  bounced: number;
  complained: number;
}
interface Row {
  workspaceId: string;
  workspace: string;
  owner: string;
  sent: number;
  bounced: number;
  complained: number;
  held: Record<string, number>;
  days: Day[];
  pause?: { by: string; who?: string; reason?: string; on?: string; n?: number };
  due?: unknown;
}
interface Page {
  rows: Row[];
  range: { from: string; to: string };
  timeZone: string;
  supportEmail: string;
}

describe("Reach's staff read the sending health, and pause it (C-130)", () => {
  let t: TestApp;
  const mk = (name: string, email: string) => ({
    account: uuidv7(),
    user: uuidv7(),
    name,
    email,
  });
  const kettle = mk('Priya Raman', 'priya@kettlecrumb.example');
  const fern = mk('Daniel Mensah', 'dan@fernwoodyoga.example');
  const quill = mk('Tomás Ruiz', 'tomas@quillstudio.example');
  // A support operator is a person the audit can name, so it is a user row too.
  const supportId = uuidv7();
  const support = { ...owner, id: supportId, roles: ['support'] } as typeof owner;
  const fernOwner = { kind: 'member', id: fern.user, accountIds: [fern.account] } as typeof member;

  type Method = 'GET' | 'POST';
  const call = (method: Method, url: string, who: object = owner, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const page = async (query = '', who: object = owner) =>
    (await call('GET', `${LIST}${query}`, who)).json() as Page;
  const rows = (sql: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(sql, params);

  /** Emails a workspace sent an hour ago, each in the status given. */
  const sent = (accountId: string, status: string, count: number) =>
    rows(
      `insert into channels_message
         (id, account_id, line_id, channel, direction, peer, subject, body, status, cost_cents, created_at)
       select gen_random_uuid(), ?, ?, 'email', 'out', 'someone@example.com', 's', 'b', ?, 0, now() - interval '1 hour'
         from generate_series(1, ?)`,
      [accountId, uuidv7(), status, count],
    );
  /** The gate held that many sends back, for a reason, an hour ago. */
  const held = (accountId: string, check: string, reason: string, count: number) =>
    rows(
      `insert into flows_gate_decision
         (id, account_id, message_ref, contact_id, check_name, result, reason, detail, at)
       select gen_random_uuid(), ?, gen_random_uuid()::text, gen_random_uuid(), ?, 'hold', ?, '{}'::jsonb, now() - interval '1 hour'
         from generate_series(1, ?)`,
      [accountId, check, reason, count],
    );

  beforeAll(async () => {
    t = await createProductTestApp(composition);
    const em = t.app.orm.em.fork();
    for (const who of [kettle, fern, quill]) {
      em.create(User, {
        id: who.user,
        name: who.name,
        email: who.email,
        emailVerified: true,
        locale: 'en',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      em.create(Account, {
        id: who.account,
        displayId: `${identity.displayPrefix}-${who.name.slice(0, 3).toUpperCase()}130`,
        kind: identity.accountKind,
        defaultLocale: 'en',
        createdAt: new Date(),
      });
      em.create(AccountMember, {
        accountId: who.account,
        userId: who.user,
        role: 'owner',
        isPrimary: true,
      });
    }
    em.create(User, {
      id: supportId,
      name: 'Sam Support',
      email: 'sam@reach.example',
      emailVerified: true,
      locale: 'en',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await em.flush();
    for (const [who, name] of [
      [kettle, 'Kettle & Crumb'],
      [fern, 'Fernwood Yoga'],
    ] as const) {
      await rows(
        `insert into reach_site_profile (id, account_id, business_name, line, tone, questions, source, edited, read_cost_cents)
         values (?, ?, ?, 'x', 'Warm', '[]', 'questions', false, 0)`,
        [uuidv7(), who.account, name],
      );
    }
    // Kettle & Crumb is healthy: 1% bounced. Fernwood Yoga is over the bounce level (22 of 400 is 5.5%), held for cost.
    await sent(kettle.account, 'delivered', 297);
    await sent(kettle.account, 'bounced', 3);
    await sent(fern.account, 'delivered', 378);
    await sent(fern.account, 'bounced', 22);
    // Five still queued haven't gone, so they aren't counted as sent.
    await sent(fern.account, 'queued', 5);
    await held(fern.account, 'cost', 'costHeld', 6);
    await held(fern.account, 'consent', 'consentNotAgreed', 4);
  });
  afterAll(() => t?.close());

  it('lists the workspaces that sent, with counts and rates only, in one named zone', async () => {
    const got = await page();
    expect(got.timeZone).toBe('America/New_York');
    expect(got.supportEmail).toBe(SUPPORT);
    expect(got.rows.map((r) => r.workspace).sort()).toEqual(['Fernwood Yoga', 'Kettle & Crumb']);
    const row = (name: string) => got.rows.find((r) => r.workspace === name) as Row;
    expect(row('Kettle & Crumb')).toMatchObject({
      owner: 'Priya Raman',
      sent: 300,
      bounced: 3,
      complained: 0,
      held: { consent: 0, fatigue: 0, spam: 0, cost: 0 },
    });
    // The queued ones haven't gone, so they aren't counted as sent.
    expect(row('Fernwood Yoga')).toMatchObject({
      sent: 400,
      bounced: 22,
      held: { consent: 4, fatigue: 0, spam: 0, cost: 6 },
    });
    // Seven days, each counted once; what was sent and held adds up to the totals.
    const days = row('Fernwood Yoga').days;
    expect(days).toHaveLength(7);
    expect(days.reduce((n, d) => n + d.sent, 0)).toBe(400);
    expect(days.reduce((n, d) => n + d.held, 0)).toBe(10);
    expect(Date.parse(got.range.to) - Date.parse(got.range.from)).toBeGreaterThan(6 * 86_400_000);
  });

  it('never carries a message’s words or an address', async () => {
    const body = (await call('GET', LIST)).body;
    expect(body).not.toMatch(/kettlecrumb\.example|fernwoodyoga\.example|quillstudio/);
    expect(body).not.toMatch(/someone@example\.com/);
  });

  it('gives one workspace’s own row, listed or not, and answers 404 for one that is not there', async () => {
    const quiet = await page(`?accountId=${quill.account}`);
    expect(quiet.rows).toHaveLength(1);
    expect(quiet.rows[0]).toMatchObject({
      workspaceId: quill.account,
      sent: 0,
      owner: 'Tomás Ruiz',
    });
    expect(quiet.rows[0]?.days).toHaveLength(7);
    expect((await call('GET', `${LIST}?accountId=${uuidv7()}`)).statusCode).toBe(404);
  });

  it('lets the Owner and Support read, and refuses a member, on the route', async () => {
    const asSupport = await call('GET', LIST, support);
    expect(asSupport.statusCode, asSupport.body).toBe(200);
    const asMember = await call('GET', LIST, member);
    expect(asMember.statusCode, asMember.body).toBe(403);
  });

  it('is an audited read: the owners’ names are contact data', async () => {
    const count = () => t.app.orm.em.fork().count(AuditLog, { action: 'reach.list_sending' });
    const before = await count();
    await call('GET', LIST);
    expect(await count()).toBe(before + 1);
  });

  it('says the bounce rule’s pause by the count that crossed its level, with the numbers it paused on', async () => {
    const paused = (reason: object) =>
      rows(
        `insert into flows_send_pause (id, account_id, paused_at, paused_by, reason) values (?, ?, now(), ?, ?::jsonb)`,
        [uuidv7(), kettle.account, uuidv7(), JSON.stringify(reason)],
      );
    const read = async () => (await page(`?accountId=${kettle.account}`)).rows[0]?.pause;
    await paused({ sent: 400, bounced: 22, complained: 0 });
    expect(await read()).toMatchObject({ by: 'rule', on: 'bounced', n: 22, sent: 400 });
    await rows(`delete from flows_send_pause where account_id = ?`, [kettle.account]);
    // 2 in 300 marked as spam is 0.67%, many times its level of 0.1%; 5 in 300 bounced is under its level of 5%.
    await paused({ sent: 300, bounced: 5, complained: 2 });
    expect(await read()).toMatchObject({ by: 'rule', on: 'complained', n: 2, sent: 300 });
    await rows(`delete from flows_send_pause where account_id = ?`, [kettle.account]);
    expect(await read()).toBeUndefined();
  });

  describe('Pause and Resume', () => {
    const pause = (who: object = owner, accountId = fern.account, reason = WHY) =>
      call('POST', `/v1/ext/reach/admin/workspaces/${accountId}/sending/pause`, who, { reason });
    const resume = (
      who: object = owner,
      accountId = fern.account,
      reason = 'They fixed their list',
    ) =>
      call('POST', `/v1/ext/reach/admin/workspaces/${accountId}/sending/resume`, who, { reason });

    it('is the Owner’s only: Support and a member are refused, and nothing is paused', async () => {
      for (const who of [support, member]) {
        expect((await pause(who)).statusCode).toBe(403);
        expect((await resume(who)).statusCode).toBe(403);
      }
      expect((await page(`?accountId=${fern.account}`)).rows[0]?.pause).toBeUndefined();
    });

    it('pauses a workspace as Reach, and the page says who, and why for staff', async () => {
      const res = await pause();
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json()).toMatchObject({ told: 1 });
      const row = (await page(`?accountId=${fern.account}`)).rows[0] as Row;
      const who = (await t.app.orm.em.fork().findOneOrFail(User, { id: owner.id })).name;
      expect(row.pause).toMatchObject({ by: 'staff', reason: WHY, who });
      expect(who).not.toBe('');
    });

    it('tells the workspace’s own side where to write, never why, and its team can’t lift it', async () => {
      // Home's tile carries the support address; the Send tab and Resume say the same in Reach's words.
      const tile = (await call('GET', '/v1/ext/reach/setup/next', fernOwner)).json() as {
        tile: unknown;
      };
      expect(tile.tile).toEqual({ kind: 'paused-by-reach', support: SUPPORT });
      const refused = await call('POST', '/v1/ext/flows/sending/resume', fernOwner, {});
      expect(refused.statusCode).toBe(409);
      expect(refused.json()).toMatchObject({
        message: `Reach’s team paused your sending, so this update waits. Write to us at ${SUPPORT}.`,
      });
      const updates = await call('GET', '/v1/ext/flows/updates', fernOwner);
      expect(updates.json()).toMatchObject({ paused: { by: 'reach', support: SUPPORT } });
      for (const read of [refused.body, updates.body, JSON.stringify(tile)]) {
        expect(read).not.toMatch(/traps|Tuesday/);
      }
    });

    it('resumes it, the same way, and Home says nothing again', async () => {
      expect((await resume()).json()).toEqual({ resumed: true });
      expect((await page(`?accountId=${fern.account}`)).rows[0]?.pause).toBeUndefined();
      const tile = (await call('GET', '/v1/ext/reach/setup/next', fernOwner)).json() as {
        tile: unknown;
      };
      expect(tile.tile).toBeNull();
    });

    it('answers 404 for a workspace that is not there, and asks for a reason', async () => {
      expect((await pause(owner, uuidv7())).statusCode).toBe(404);
      expect((await pause(owner, fern.account, ' ')).statusCode).toBe(400);
    });
  });
});

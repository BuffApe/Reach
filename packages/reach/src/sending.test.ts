// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { Account, AccountMember, User } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SiteProfileEntity } from './entity.ts';
import extension from './server.ts';
import { channelsActivity, counted } from './test/channels-activity.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';
import { flowsSaid, flowsSending, type Held } from './test/flows-sending.ts';
import { idAt } from './test/ids.ts';

// C-130: Reach's staff see which workspace is hurting Reach's sending. The page joins what `channels` counted to what
// `flows` held, paused and waits for, over seven days in one named zone, with the owners' names and nothing else of
// theirs; Pause and Resume are the Owner's, asked of `flows`, which holds the pause. With `flows` or `channels` not
// there, the page says nothing was sent and Pause answers 404.
const product = (flows: boolean) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions: {
      reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
      channels: STAND_IN_GRANT,
      ...(flows ? { flows: { package: 'flows-extension', reads: [], hosts: [] } } : {}),
    },
  });

const LIST = '/v1/ext/reach/admin/sending';
const day = (n: number) => new Date(Date.now() - n * 86_400_000);
const iso = (n: number) => day(n).toISOString();

interface Row {
  workspaceId: string;
  workspace: string;
  owner: string;
  sent: number;
  bounced: number;
  complained: number;
  held: Record<string, number>;
  days: { day: string; sent: number; held: number; bounced: number; complained: number }[];
  pause?: Record<string, unknown>;
  due?: unknown;
}
interface Page {
  rows: Row[];
  range: { from: string; to: string };
  timeZone: string;
  supportEmail: string;
}

describe("Reach's staff read the sending health (C-130)", () => {
  let t: TestApp;
  const ids = {
    kettle: idAt(day(20)),
    fern: idAt(day(10)),
    quill: idAt(day(3)),
    bird: idAt(day(8)),
  };
  const operatorId = uuidv7();
  const none = { consent: 0, fatigue: 0, spam: 0, cost: 0 };
  // A support operator is a person the audit can name, so it is a user row (Rosa, who pauses in other tests).
  const support = { ...owner, id: operatorId, roles: ['support'] } as typeof owner;
  const call = (method: 'GET' | 'POST', url: string, who: object = owner, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const page = async (query = '', who: object = owner) =>
    (await call('GET', `${LIST}${query}`, who)).json() as Page;
  const held = (accountId: string, over: Partial<Held> = {}): Held => ({
    accountId,
    held: none,
    days: [],
    pause: null,
    waiting: null,
    ...over,
  });

  beforeAll(async () => {
    const p = product(true);
    t = await createProductTestApp({
      product: p,
      modules: [...buffcoreModules(p), channelsActivity, flowsSending, extension],
    });
    const em = t.app.orm.em.fork();
    for (const [key, name, email] of [
      ['kettle', 'Priya Raman', 'priya@kettlecrumb.example'],
      ['fern', 'Daniel Mensah', 'dan@fernwoodyoga.example'],
      ['quill', 'Tomás Ruiz', 'tomas@quillstudio.example'],
      ['bird', 'Wren Alder', 'wren@bluebird.example'],
    ] as const) {
      const user = uuidv7();
      em.create(User, {
        id: user,
        name,
        email,
        emailVerified: true,
        locale: 'en',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      em.create(Account, {
        id: ids[key],
        displayId: `RCH-${key.toUpperCase()}`,
        kind: 'personal',
        defaultLocale: 'en',
        createdAt: new Date(),
      });
      em.create(AccountMember, {
        accountId: ids[key],
        userId: user,
        role: 'owner',
        isPrimary: true,
      });
    }
    em.create(User, {
      id: operatorId,
      name: 'Rosa Medina',
      email: 'rosa@reach.example',
      emailVerified: true,
      locale: 'en',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    em.create(SiteProfileEntity, {
      accountId: ids.kettle,
      businessName: 'Kettle & Crumb',
      line: 'Bakery',
      tone: 'Warm',
      questions: [],
      source: 'questions',
    });
    await em.flush();
    flowsSaid.known = [ids.fern, ids.bird];
  });
  afterAll(() => t?.close());
  beforeEach(() => {
    counted.items = [];
    counted.asked = [];
    flowsSaid.items = [];
    flowsSaid.asked = [];
    flowsSaid.paused = [];
    flowsSaid.resumed = [];
  });

  it('refuses a member, lets Support read, and lets the Owner read, on the route', async () => {
    const asMember = await call('GET', LIST, member);
    expect(asMember.statusCode, asMember.body).toBe(403);
    const asSupport = await call('GET', LIST, support);
    expect(asSupport.statusCode, asSupport.body).toBe(200);
    const asOwner = await call('GET', LIST);
    expect(asOwner.statusCode, asOwner.body).toBe(200);
  });

  it('joins what channels counted to what flows held, by day in one zone, and asks both the same question', async () => {
    const today = new Date().toISOString();
    // The window's own days, so the counts land inside it whatever day this runs.
    const days = (await page(`?accountId=${ids.kettle}`)).rows[0]?.days.map((d) => d.day) ?? [];
    counted.items = [
      { accountId: ids.kettle, day: days[5] as string, sent: 120, bounced: 2, complained: 0 },
      { accountId: ids.kettle, day: days[6] as string, sent: 180, bounced: 1, complained: 1 },
    ];
    flowsSaid.items = [
      held(ids.kettle, {
        held: { consent: 4, fatigue: 1, spam: 0, cost: 3 },
        days: [{ day: days[6] as string, held: 8 }],
        waiting: { updates: 1, people: 800, at: today },
      }),
    ];
    counted.asked = [];
    flowsSaid.asked = [];
    const got = await page();
    expect(got).toMatchObject({
      timeZone: 'America/New_York',
      supportEmail: 'support@buffape.com',
    });
    // Only workspaces that sent, were held or are paused: the three quiet ones aren't listed.
    expect(got.rows.map((r) => r.workspaceId)).toEqual([ids.kettle]);
    const [row] = got.rows;
    expect(row).toMatchObject({
      workspace: 'Kettle & Crumb',
      owner: 'Priya Raman',
      sent: 300,
      bounced: 3,
      complained: 1,
      held: { consent: 4, fatigue: 1, spam: 0, cost: 3 },
      due: { updates: 1, people: 800, at: today },
    });
    expect(row?.pause).toBeUndefined();
    expect(row?.days).toHaveLength(7);
    // Days with nothing say zero; the ones with counts say them, and they add up to the week.
    const total = (k: 'sent' | 'held') => row?.days.reduce((n, d) => n + d[k], 0);
    expect(total('sent')).toBe(300);
    expect(total('held')).toBe(8);
    expect(row?.days[4]).toEqual({ day: days[4], sent: 0, held: 0, bounced: 0, complained: 0 });
    // Both were asked for the same window, in the same zone, by key.
    expect(counted.asked).toHaveLength(1);
    expect(flowsSaid.asked).toEqual(counted.asked);
    expect(counted.asked[0]).toEqual({ from: got.range.from, zone: 'America/New_York' });
  });

  it('puts each day’s counts on its day and adds the week up', async () => {
    const first = (await page()).range.from;
    // The window's own days: its first moment is the start of its first day in New York.
    const days = (await page(`?accountId=${ids.kettle}`)).rows[0]?.days.map((d) => d.day) ?? [];
    expect(days).toHaveLength(7);
    counted.items = [
      { accountId: ids.kettle, day: days[0] as string, sent: 50, bounced: 5, complained: 0 },
      { accountId: ids.kettle, day: days[6] as string, sent: 70, bounced: 0, complained: 2 },
      // A day outside the seven is never counted into one.
      { accountId: ids.kettle, day: '2001-01-01', sent: 999, bounced: 9, complained: 9 },
    ];
    flowsSaid.items = [held(ids.kettle, { days: [{ day: days[3] as string, held: 6 }] })];
    const row = (await page(`?accountId=${ids.kettle}`)).rows[0] as Row;
    expect(row.days[0]).toEqual({ day: days[0], sent: 50, held: 0, bounced: 5, complained: 0 });
    expect(row.days[3]).toMatchObject({ held: 6, sent: 0 });
    expect(row.days[6]).toMatchObject({ sent: 70, complained: 2 });
    expect(row.sent).toBe(1119);
    expect(Date.parse(first)).toBeLessThan(Date.now());
  });

  it('says who paused it and why, for Reach’s own pause, by the operator’s name', async () => {
    flowsSaid.items = [
      held(ids.fern, {
        pause: {
          heldBy: 'reach',
          since: iso(1),
          operatorId,
          staffReason: 'Three spam traps in Tuesday’s send',
          rule: null,
        },
      }),
    ];
    const [row] = (await page()).rows;
    expect(row).toMatchObject({
      workspace: 'Daniel Mensah’s workspace',
      owner: 'Daniel Mensah',
      pause: {
        by: 'staff',
        who: 'Rosa Medina',
        at: expect.any(String),
        reason: 'Three spam traps in Tuesday’s send',
      },
    });
  });

  it('says the rule’s pause by the count that crossed its level, with its numbers', async () => {
    const rule = (sent: number, bounced: number, complained: number) =>
      held(ids.bird, {
        pause: {
          heldBy: 'rule',
          since: iso(2),
          operatorId: null,
          staffReason: null,
          rule: { sent, bounced, complained },
        },
      });
    const read = async () => (await page()).rows[0]?.pause;
    flowsSaid.items = [rule(400, 22, 0)];
    expect(await read()).toMatchObject({ by: 'rule', on: 'bounced', n: 22, sent: 400 });
    // 2 in 300 marked as spam is many times its level of 0.1%; 5 in 300 bounced is under its level of 5%.
    flowsSaid.items = [rule(300, 5, 2)];
    expect(await read()).toMatchObject({ by: 'rule', on: 'complained', n: 2, sent: 300 });
    // The bigger share of its own level decides: 100 in 1,000 bounced is twice its level, 1 in 1,000 marked as spam
    // is once its level.
    flowsSaid.items = [rule(1000, 100, 1)];
    expect(await read()).toMatchObject({ on: 'bounced', n: 100 });
    // A rule that kept no numbers still says it was the rule, never more.
    flowsSaid.items = [
      held(ids.bird, {
        pause: { heldBy: 'rule', since: iso(2), operatorId: null, staffReason: null, rule: null },
      }),
    ];
    expect(await read()).toMatchObject({ by: 'rule', on: 'bounced', n: 0, sent: 0 });
  });

  it('says a pause by Reach with no operator or words as a pause by no one in particular, never a blank row', async () => {
    flowsSaid.items = [
      held(ids.fern, {
        pause: { heldBy: 'reach', since: iso(1), operatorId: null, staffReason: null, rule: null },
      }),
    ];
    expect((await page()).rows[0]?.pause).toMatchObject({ by: 'staff', who: '', reason: '' });
  });

  it('gives one workspace’s own row, listed or not, and answers 404 for one that is not there', async () => {
    const quiet = await page(`?accountId=${ids.quill}`);
    expect(quiet.rows).toHaveLength(1);
    expect(quiet.rows[0]).toMatchObject({
      workspaceId: ids.quill,
      sent: 0,
      owner: 'Tomás Ruiz',
      held: none,
    });
    expect(quiet.rows[0]?.days).toHaveLength(7);
    expect((await call('GET', `${LIST}?accountId=${uuidv7()}`)).statusCode).toBe(404);
    // Every other workspace is left out of one's own row, whatever it sent.
    counted.items = [
      { accountId: ids.kettle, day: '2026-11-25', sent: 10, bounced: 0, complained: 0 },
    ];
    expect((await page(`?accountId=${ids.quill}`)).rows.map((r) => r.workspaceId)).toEqual([
      ids.quill,
    ]);
  });

  it('carries counts and names only: no address, however the workspace was made', async () => {
    counted.items = [
      { accountId: ids.kettle, day: '2026-11-25', sent: 10, bounced: 1, complained: 0 },
    ];
    const body = (await call('GET', LIST)).body;
    expect(body).not.toMatch(/@(kettlecrumb|fernwoodyoga|quillstudio|bluebird|reach)\.example/);
  });

  describe('Pause and Resume', () => {
    const post = (
      action: 'pause' | 'resume',
      accountId = ids.fern,
      who: object = owner,
      reason = 'Checked their list',
    ) =>
      call('POST', `/v1/ext/reach/admin/workspaces/${accountId}/sending/${action}`, who, {
        reason,
      });

    it('asks flows, which holds the pause, with the reason; the Owner only', async () => {
      const paused = await post('pause');
      expect(paused.statusCode, paused.body).toBe(200);
      expect(paused.json()).toEqual({ pausedAt: '2026-11-25T15:00:00.000Z', told: 1 });
      expect(flowsSaid.paused).toEqual([{ accountId: ids.fern, reason: 'Checked their list' }]);
      const resumed = await post('resume', ids.fern, owner, 'They fixed it');
      expect(resumed.json()).toEqual({ resumed: true });
      expect(flowsSaid.resumed).toEqual([{ accountId: ids.fern, reason: 'They fixed it' }]);
    });

    it('refuses Support and a member on the route, and asks flows nothing', async () => {
      for (const who of [support, member]) {
        expect((await post('pause', ids.fern, who)).statusCode).toBe(403);
        expect((await post('resume', ids.fern, who)).statusCode).toBe(403);
      }
      expect(flowsSaid.paused).toEqual([]);
      expect(flowsSaid.resumed).toEqual([]);
    });

    it('asks for a reason, and answers 404 for a workspace flows does not know', async () => {
      expect((await post('pause', ids.fern, owner, '   ')).statusCode).toBe(400);
      expect((await post('pause', uuidv7())).statusCode).toBe(404);
      expect((await post('resume', MINIMAL.account.id)).statusCode).toBe(404);
      expect(flowsSaid.paused).toEqual([]);
    });
  });
});

describe('the sending health with flows and channels not there (C-130)', () => {
  let t: TestApp;
  beforeAll(async () => {
    const p = product(false);
    t = await createProductTestApp({
      product: p,
      modules: [...buffcoreModules(p), channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());

  it('says nothing was sent, lists nobody, still gives one workspace’s blank row, and can’t pause', async () => {
    const asOwner = (method: 'GET' | 'POST', url: string, payload?: object) =>
      t.server.inject({ method, url, headers: actAs(owner), ...(payload ? { payload } : {}) });
    const got = (await asOwner('GET', LIST)).json() as Page;
    expect(got.rows).toEqual([]);
    expect(got.timeZone).toBe('America/New_York');
    const own = (await asOwner('GET', `${LIST}?accountId=${MINIMAL.account.id}`)).json() as Page;
    expect(own.rows[0]).toMatchObject({ workspaceId: MINIMAL.account.id, sent: 0 });
    // `flows` holds the pause: without it there is no pause to make or lift.
    for (const action of ['pause', 'resume']) {
      const res = await asOwner(
        'POST',
        `/v1/ext/reach/admin/workspaces/${MINIMAL.account.id}/sending/${action}`,
        { reason: 'Because' },
      );
      expect(res.statusCode).toBe(404);
    }
  });
});

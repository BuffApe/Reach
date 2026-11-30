// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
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
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BalanceEntryEntity, SiteProfileEntity } from './entity.ts';
import extension from './server.ts';
import { answer, channelsActivity } from './test/channels-activity.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';
import { idAt } from './test/ids.ts';
import { madeAt, newestFirst } from './workspaces.ts';

// C-128: Reach's staff see every workspace on Reach, and one workspace's balance. The list answers
// in the route's order, searches a name or an owner's email, and is an audited read of contact data;
// with `channels` not there its lines and times are none. Only an operator holds these routes.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
    channels: STAND_IN_GRANT,
  },
});

const LIST = '/v1/ext/reach/admin/workspaces';
const MAYA = MINIMAL.account.id;
const day = (n: number) => new Date(Date.now() - n * 86_400_000);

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

describe("Reach's staff read the workspaces (C-128)", () => {
  let t: TestApp;
  // An account's ID says when it joined (a UUIDv7), so each is made at its day.
  const ids = { kettle: idAt(day(20)), quill: idAt(day(3)), fern: idAt(day(10)) };
  const read = (url: string, who: object = owner) =>
    t.server.inject({ method: 'GET', url, headers: actAs(who as never) });
  const list = async (query = '') =>
    (await read(`${LIST}${query}`)).json() as {
      items: Row[];
      nextCursor: string | null;
      total: number;
    };

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), channelsActivity, extension],
    });
    const em = t.app.orm.em.fork();
    for (const [key, name, email, joined] of [
      ['kettle', 'Priya Raman', 'priya@kettlecrumb.example', day(20)],
      ['quill', 'Tomás Ruiz', 'tomas@quillstudio.example', day(3)],
      ['fern', 'Daniel Mensah', 'dan@fernwoodyoga.example', day(10)],
    ] as const) {
      const user = uuidv7();
      em.create(User, {
        id: user,
        name,
        email,
        emailVerified: true,
        locale: 'en',
        createdAt: joined,
        updatedAt: joined,
      });
      em.create(Account, {
        id: ids[key],
        displayId: `RCH-${key.toUpperCase()}`,
        kind: 'personal',
        defaultLocale: 'en',
        createdAt: joined,
      });
      em.create(AccountMember, {
        accountId: ids[key],
        userId: user,
        role: 'owner',
        isPrimary: true,
      });
    }
    // Kettle & Crumb has a business name and a ledger: $20 added on top of the starter, $1.50 spent.
    em.create(SiteProfileEntity, {
      accountId: ids.kettle,
      businessName: 'Kettle & Crumb',
      line: 'Bakery',
      tone: 'Warm',
      questions: [],
      source: 'questions',
    });
    for (const [kind, what, amountCents, reference] of [
      ['credit', 'starter', 200, 'starter'],
      ['credit', 'topup', 2000, 'checkout-1'],
      ['draw', 'update', -150, 'send-1'],
      ['hold', 'update', -40, 'hold-1'],
    ] as const) {
      em.create(BalanceEntryEntity, { accountId: ids.kettle, kind, what, amountCents, reference });
    }
    await em.flush();
  });
  afterAll(() => t?.close());
  beforeEach(() => {
    answer.items = [];
  });

  it('refuses a member and answers an operator, on each route', async () => {
    for (const url of [LIST, `${LIST}/${ids.kettle}/balance`]) {
      expect((await read(url, member)).statusCode).toBe(403);
      expect((await read(url)).statusCode).toBe(200);
    }
  });

  it('puts the newest activity first, then the quiet ones newest joined first, with lines and times from channels', async () => {
    answer.items = [
      { accountId: ids.kettle, lines: 2, lastSent: day(1).toISOString(), lastReceived: null },
      { accountId: ids.fern, lines: 1, lastSent: null, lastReceived: day(5).toISOString() },
    ];
    const { items } = await list();
    expect(items.map((r) => r.id)).toEqual([ids.kettle, ids.fern, ids.quill, MAYA]);
    expect(items[0]).toMatchObject({ lines: 2, lastSent: answer.items[0]?.lastSent });
    expect(items[0]?.lastReceived).toBeUndefined();
    expect(items[1]).toMatchObject({ lines: 1, lastReceived: answer.items[1]?.lastReceived });
    expect(items[1]?.lastSent).toBeUndefined();
    // The quiet ones carry only when they joined.
    expect(items[2]?.lastSent).toBeUndefined();
    expect(items[2]?.joinedAt).toBeDefined();
  });

  it('lists the workspaces the quiet way with nothing from channels: newest joined first', async () => {
    const { items, total } = await list();
    expect(total).toBe(4);
    // Nothing sent or received anywhere here, so the order is when each joined, newest first.
    expect(items.map((r) => r.owner.email)).toEqual([
      'tomas@quillstudio.example',
      'dan@fernwoodyoga.example',
      'priya@kettlecrumb.example',
      'member@example.test',
    ]);
    const kettle = items.find((r) => r.id === ids.kettle) as Row;
    expect(kettle).toMatchObject({
      name: 'Kettle & Crumb',
      lines: 0,
      owner: { name: 'Priya Raman' },
    });
    // The balance is every entry added up, a hold included; none yet is the starter credit it starts with.
    expect(kettle.balanceCents).toBe(200 + 2000 - 150 - 40);
    expect(items.find((r) => r.id === ids.quill)).toMatchObject({
      name: 'Tomás Ruiz’s workspace',
      balanceCents: 200,
    });
  });

  it('searches a name or an email in any case, and the total stays whole', async () => {
    expect((await list('?q=KETTLE')).items.map((r) => r.id)).toEqual([ids.kettle]);
    expect((await list('?q=fernwood')).items.map((r) => r.id)).toEqual([ids.fern]);
    const none = await list('?q=nothing-like-it');
    expect(none.items).toEqual([]);
    expect(none.total).toBe(4);
  });

  it('pages by the place in the list, so no row is twice', async () => {
    const first = await list('?limit=3');
    const second = await list(`?limit=3&cursor=${first.nextCursor}`);
    expect(first.nextCursor).not.toBeNull();
    expect(second.nextCursor).toBeNull();
    const all = [...first.items, ...second.items].map((r) => r.id);
    expect(all).toEqual((await list()).items.map((r) => r.id));
    expect(new Set(all).size).toBe(4);
    // A cursor that isn't a number starts at the top.
    expect((await list('?cursor=x')).items).toHaveLength(4);
  });

  it('is an audited read of contact data', async () => {
    const found = () => t.app.orm.em.fork().find(AuditLog, { action: 'reach.list_workspaces' });
    const before = (await found()).length;
    await list();
    expect((await found()).length).toBe(before + 1);
  });

  it('gives a workspace’s entries newest first, holds left out', async () => {
    const { entries } = (await read(`${LIST}/${ids.kettle}/balance`)).json() as {
      entries: { kind: string; what: string; cents: number }[];
    };
    expect(entries.map((e) => [e.kind, e.what, e.cents]).sort()).toEqual(
      [
        ['credit', 'starter', 200],
        ['credit', 'topup', 2000],
        ['draw', 'update', 150],
      ].sort(),
    );
  });

  it('shows the starter credit for a workspace with no ledger, and nothing for one that is not there', async () => {
    const quill = (await read(`${LIST}/${ids.quill}/balance`)).json();
    expect(quill.entries).toMatchObject([{ kind: 'credit', what: 'starter', cents: 200 }]);
    expect(Date.parse(quill.entries[0].at)).toBeLessThan(Date.now() - 2 * 86_400_000);
    expect((await read(`${LIST}/${MAYA}/balance`)).json().entries).toHaveLength(1);
    expect((await read(`${LIST}/${uuidv7()}/balance`)).json()).toEqual({ entries: [] });
    // Reading writes nothing: the ledger still starts at the first look by the workspace.
    expect(await t.app.orm.em.fork().count(BalanceEntryEntity, { accountId: ids.quill })).toBe(0);
  });
});

it('reads when an account was made from its ID', () => {
  const at = new Date('2026-11-05T10:30:00.000Z');
  expect(madeAt(idAt(at)).toISOString()).toBe(at.toISOString());
});

describe('with no channels installed', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());

  it('lists the workspaces with no addresses and no times, by when they joined', async () => {
    const res = await t.server.inject({ method: 'GET', url: LIST, headers: actAs(owner) });
    expect(res.statusCode).toBe(200);
    expect(res.json().items).toMatchObject([{ id: MAYA, lines: 0 }]);
    expect(res.json().items[0].lastSent).toBeUndefined();
  });
});

describe('the route’s order', () => {
  const row = (id: string, joinedAt: string, lastSent?: string, lastReceived?: string) =>
    ({
      id,
      name: id,
      owner: { name: '', email: '' },
      lines: 0,
      balanceCents: 0,
      joinedAt,
      ...(lastSent ? { lastSent } : {}),
      ...(lastReceived ? { lastReceived } : {}),
    }) as Parameters<typeof newestFirst>[0];
  const order = (rows: ReturnType<typeof row>[]) => [...rows].sort(newestFirst).map((r) => r.id);

  it('puts the later of a workspace’s last send and receive first, whichever it was', () => {
    expect(
      order([
        row('a', '2026-01-01T00:00:00Z', '2026-11-01T00:00:00Z'),
        row('b', '2026-01-01T00:00:00Z', '2026-10-01T00:00:00Z', '2026-11-02T00:00:00Z'),
      ]),
    ).toEqual(['b', 'a']);
  });

  it('puts the workspaces with no activity after those with some, newest joined first', () => {
    expect(
      order([
        row('old', '2026-01-01T00:00:00Z'),
        row('busy', '2025-01-01T00:00:00Z', '2026-11-01T00:00:00Z'),
        row('new', '2026-06-01T00:00:00Z'),
      ]),
    ).toEqual(['busy', 'new', 'old']);
  });

  it('settles a tie by id, the same way every time', () => {
    const at = '2026-11-01T00:00:00Z';
    expect(order([row('a', at, at), row('b', at, at)])).toEqual(['b', 'a']);
    expect(order([row('b', at), row('a', at)])).toEqual(['b', 'a']);
  });
});

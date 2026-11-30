// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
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
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BalanceEntryEntity, RefundEntity } from './entity.ts';
import { feeOf } from './money-list.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

// C-129: Reach's staff see the money that comes in: every top-up across workspaces (or one
// workspace's own), what went back of each and what waits on Stripe, and a period's totals.
const failedPayments = {
  items: [] as { id: string; accountId: string; amountCents: number; createdAt: string }[],
  off: false,
};
const listFailed = route({
  method: 'GET',
  path: '/v1/ext/topup/admin/checkouts/failed',
  response: z.object({
    items: z.array(
      z.object({
        id: zId,
        accountId: zId,
        amountCents: z.number().int(),
        createdAt: z.string(),
      }),
    ),
  }),
  roles: ['owner'],
  name: 'list_failed_checkouts',
  description: 'A stand-in for the topup package: the payments that failed.',
  closedBecause: 'A test double',
});
const topup = defineExtension({
  key: 'topup',
  description: 'A stand-in for the topup package, answering what Reach asks of it.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['topup.list_failed_checkouts'],
  routes: [handle(listFailed, async () => ({ items: failedPayments.items }))],
});

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
    channels: STAND_IN_GRANT,
    topup: { package: 'topup-extension', reads: [], hosts: [] },
  },
});

const MAYA = MINIMAL.account.id;
const JUNIPER = uuidv7();
const URL = '/v1/ext/reach/admin/topups';
const ago = (days: number) => new Date(Date.now() - days * 86_400_000);

interface Item {
  id: string;
  workspaceId: string;
  amountCents: number;
  status: string;
  feeCents: number;
  refundedCents: number;
  refundedBy?: string | null;
  beyondCents?: number;
  waiting?: { key: string; cents: number; by: string };
  refundFailed?: { cents: number; by: string };
  balanceCents: number;
  heldCents: number;
}

describe("Reach's staff read the money (C-129)", () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), topup, channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());
  beforeEach(async () => {
    failedPayments.items = [];
    const em = t.app.orm.em.fork();
    await em.nativeDelete(RefundEntity, {});
    await em.nativeDelete(BalanceEntryEntity, {});
  });

  const read = (query = '', who: object = owner) =>
    t.server.inject({ method: 'GET', url: `${URL}${query}`, headers: actAs(who as never) });
  // The last 7 days unless a test asks for another period: the days these rows were made on.
  const list = async (query = '?period=week') =>
    (await read(query)).json() as {
      timeZone: string;
      range: { from: string; to: string };
      totals: Record<string, number>;
      items: Item[];
    };
  /** A ledger entry on a day. */
  const entry = (
    accountId: string,
    kind: 'credit' | 'draw' | 'reversal',
    what: 'starter' | 'topup' | 'update',
    cents: number,
    reference: string,
    createdAt = new Date(),
  ) => {
    const em = t.app.orm.em.fork();
    em.create(BalanceEntryEntity, {
      accountId,
      kind,
      what,
      amountCents: cents,
      reference,
      createdAt,
    });
    return em.flush();
  };
  const refund = (over: Record<string, unknown>) => {
    const em = t.app.orm.em.fork();
    em.create(RefundEntity, {
      accountId: MAYA,
      topup: 'L1',
      pressKey: uuidv7(),
      cents: 1000,
      source: 'reach',
      state: 'went',
      byName: 'Rosa Medina',
      createdAt: new Date(),
      ...over,
    } as never);
    return em.flush();
  };

  it('is the operator’s alone, and an audited read of contact data', async () => {
    expect((await read('', member)).statusCode).toBe(403);
    const before = await t.app.orm.em.fork().count(AuditLog, { action: 'reach.list_topups' });
    expect((await read()).statusCode).toBe(200);
    expect(await t.app.orm.em.fork().count(AuditLog, { action: 'reach.list_topups' })).toBe(
      before + 1,
    );
  });

  it('lists every workspace’s top-ups newest first, each with its balance and Stripe’s fee on it', async () => {
    await entry(MAYA, 'credit', 'starter', 200, 'starter', ago(20));
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L1', ago(3));
    await entry(JUNIPER, 'credit', 'topup', 4000, 'line:L2', ago(1));
    // A refund that failed put money back as a credit: that is not a top-up.
    await entry(JUNIPER, 'credit', 'topup', 1000, 'refund-failed:x', ago(0.5));
    await entry(MAYA, 'draw', 'update', -150, 'send:a', ago(2));
    const { items, timeZone } = await list();
    expect(timeZone).toBe('America/New_York');
    expect(items.map((item) => item.id)).toEqual(['L2', 'L1']);
    expect(items[0]).toMatchObject({
      workspaceId: JUNIPER,
      amountCents: 4000,
      status: 'paid',
      feeCents: feeOf(4000),
      refundedCents: 0,
      heldCents: 0,
      balanceCents: 5000,
    });
    expect(items[1]).toMatchObject({ workspaceId: MAYA, balanceCents: 2050, feeCents: 88 });
    expect(items.map((item) => item.status)).not.toContain('failed');
  });

  it('says what went back: by whom, from Stripe’s Dashboard, beyond the balance, and what failed', async () => {
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L1', ago(3));
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L3', ago(2));
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L4', ago(1));
    await refund({ topup: 'L1', cents: 700, takenCents: 700, settledAt: ago(2.5) });
    // Stripe's Dashboard gave $20.00 back where $5.80 was left: Reach paid the rest.
    await refund({
      topup: 'L3',
      cents: 2000,
      takenCents: 580,
      source: 'stripe',
      byName: null,
      settledAt: ago(1.5),
    });
    await refund({
      topup: 'L4',
      cents: 1000,
      takenCents: 1000,
      state: 'failed',
      failedAt: ago(0.5),
    });
    const { items } = await list();
    const of = (id: string) => items.find((item) => item.id === id) as Item;
    expect(of('L1')).toMatchObject({ refundedCents: 700, refundedBy: 'Rosa Medina' });
    expect(of('L1').beyondCents).toBeUndefined();
    expect(of('L3')).toMatchObject({ refundedCents: 2000, refundedBy: null, beyondCents: 1420 });
    // A refund that went and then failed is not given back: the top-up is paid again, and says so.
    expect(of('L4')).toMatchObject({
      refundedCents: 0,
      refundFailed: { cents: 1000, by: 'Rosa Medina' },
    });
    expect(of('L4').refundedBy).toBeUndefined();
  });

  it('gives a row waiting on Stripe its key, and holds it from the workspace’s other rows', async () => {
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L1', ago(2));
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L2', ago(1));
    await refund({ topup: 'L1', pressKey: 'press-1', cents: 1200, state: 'waiting' });
    const { items } = await list();
    const of = (id: string) => items.find((item) => item.id === id) as Item;
    // Its own press is not held against itself; the other row has $12.00 less to give.
    expect(of('L1')).toMatchObject({
      waiting: { key: 'press-1', cents: 1200, by: 'Rosa Medina' },
      heldCents: 0,
    });
    expect(of('L2').heldCents).toBe(1200);
    expect(of('L2').waiting).toBeUndefined();
  });

  it('lists the payments that failed beside the paid ones, with no fee and nothing to give back', async () => {
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L1', ago(2));
    failedPayments.items = [
      { id: uuidv7(), accountId: JUNIPER, amountCents: 5000, createdAt: ago(1).toISOString() },
    ];
    const { items } = await list();
    expect(items.map((item) => item.status)).toEqual(['failed', 'paid']);
    expect(items[0]).toMatchObject({
      workspaceId: JUNIPER,
      amountCents: 5000,
      feeCents: 0,
      refundedCents: 0,
      heldCents: 0,
    });
    // One workspace's own list leaves the others' out, failed ones included.
    expect((await list(`?accountId=${MAYA}`)).items.map((item) => item.status)).toEqual(['paid']);
  });

  it('counts a period’s totals in the zone: paid, given back, the cost of sends and the markup', async () => {
    await entry(MAYA, 'credit', 'topup', 2000, 'line:L1', ago(2));
    await entry(JUNIPER, 'credit', 'topup', 4000, 'line:L2', ago(0.1));
    await entry(MAYA, 'credit', 'topup', 9000, 'line:OLD', ago(60));
    // $1.20 was charged for sends, of which $0.20 was Reach's markup; a send taken back is not charged.
    await entry(MAYA, 'draw', 'update', -100, 'send:a', ago(1));
    await entry(MAYA, 'draw', 'update', -50, 'send:b', ago(1));
    await entry(MAYA, 'reversal', 'update', 30, 'send:b', ago(1));
    await entry(MAYA, 'draw', 'update', -4000, 'send:old', ago(60));
    await refund({ topup: 'L1', cents: 500, takenCents: 500, settledAt: ago(1) });
    await refund({ topup: 'OLD', cents: 800, takenCents: 800, settledAt: ago(59) });
    const { totals, range } = await list('?period=week');
    expect(Date.parse(range.to) - Date.parse(range.from)).toBeGreaterThan(6 * 86_400_000);
    expect(totals).toEqual({
      paid: 2,
      paidCents: 6000,
      refundedCents: 500,
      chargedCents: 120,
      costCents: 100,
      markupCents: 20,
    });
    // One workspace's own totals are its own.
    const own = (await list(`?period=week&accountId=${JUNIPER}`)).totals;
    expect(own).toMatchObject({ paid: 1, paidCents: 4000, refundedCents: 0, chargedCents: 0 });
  });

  it('lists a period’s top-ups, and a workspace’s own from the first whatever the period', async () => {
    await entry(MAYA, 'credit', 'topup', 2000, 'line:NEW', ago(0.1));
    await entry(MAYA, 'credit', 'topup', 1000, 'line:OLD', ago(45));
    expect((await list('?period=week')).items.map((item) => item.id)).toEqual(['NEW']);
    expect((await list(`?accountId=${MAYA}`)).items.map((item) => item.id)).toEqual(['NEW', 'OLD']);
  });

  it('says the newest of a top-up’s refunds when there are several, and leaves a name out that Stripe gave none', async () => {
    await entry(MAYA, 'credit', 'topup', 5000, 'line:L1', ago(3));
    await refund({ cents: 300, takenCents: 300, settledAt: ago(2), byName: 'Older' });
    await refund({ cents: 400, takenCents: 400, settledAt: ago(1), byName: 'Newer' });
    await refund({ cents: 200, takenCents: 200, settledAt: null, byName: 'Undated' });
    await refund({ state: 'waiting', cents: 100, pressKey: 'old', createdAt: ago(2) });
    await refund({
      state: 'waiting',
      cents: 150,
      pressKey: 'new',
      createdAt: ago(1),
      byName: null,
    });
    await refund({ state: 'failed', cents: 50, failedAt: ago(2), byName: 'Older' });
    await refund({ state: 'failed', cents: 60, failedAt: ago(1), byName: null });
    await refund({ state: 'failed', cents: 70, failedAt: null });
    const [row] = (await list()).items;
    expect(row).toMatchObject({
      refundedCents: 900,
      refundedBy: 'Newer',
      waiting: { key: 'new', cents: 150, by: '' },
      refundFailed: { cents: 60, by: '' },
    });
  });

  it('names no workspace it does not know, and lists nothing when there is nothing', async () => {
    expect((await list()).items).toEqual([]);
    expect((await list()).totals).toMatchObject({ paid: 0, paidCents: 0, chargedCents: 0 });
    await entry(JUNIPER, 'credit', 'topup', 2000, 'line:L2', ago(1));
    // Its owner is nobody on file here: the row still reads, with the workspace unnamed.
    const [row] = (await list()).items;
    expect(row).toMatchObject({ id: 'L2', balanceCents: 2000, owner: '' });
  });

  it('reads a credit that carries no line id as its own reference', async () => {
    await entry(MAYA, 'credit', 'topup', 2000, 'manual-1', ago(1));
    expect((await list()).items.map((item) => item.id)).toEqual(['manual-1']);
  });
});

describe('the staff read the money with no topup package (C-129)', () => {
  it('lists the paid top-ups and no failed ones', async () => {
    const alone = defineProduct({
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
    const t = await createProductTestApp({
      product: alone,
      modules: [...buffcoreModules(alone), channelsEvent, extension],
    });
    try {
      const em = t.app.orm.em.fork();
      em.create(BalanceEntryEntity, {
        accountId: MAYA,
        kind: 'credit',
        what: 'topup',
        amountCents: 2000,
        reference: 'line:L1',
        createdAt: new Date(),
      });
      await em.flush();
      const answer = await t.server.inject({
        method: 'GET',
        url: `${URL}?period=week`,
        headers: actAs(owner as never),
      });
      expect(answer.statusCode).toBe(200);
      expect((answer.json() as { items: Item[] }).items.map((item) => item.status)).toEqual([
        'paid',
      ]);
    } finally {
      await t.close();
    }
  });
});

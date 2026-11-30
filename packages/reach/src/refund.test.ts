// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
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
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BalanceEntryEntity, RefundEntity } from './entity.ts';
import { balanceOf, spend } from './ledger.ts';
import { deleteReach, exportReach } from './privacy.ts';
import { settleLineRefund } from './refund-events.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';
import { creditPaidLine } from './topup.ts';

// C-129: money given back. A balance never goes below zero, whoever gives it back: Reach's own
// refund is one entry that Stripe's event settles and never doubles, a refund in Stripe's Dashboard
// stops at $0.00, a refund that failed after it went puts the money back, and a press Stripe
// hasn't answered holds its amount so two refunds together can't take more than the balance holds.
// Stripe is a stand-in for BuffCore's `payments.refund_line` (no live call, no real money).
type Answer = 'refunded' | 'already_refunded' | 'disputed' | 'silent' | 'garbage';
const refundLine = route({
  method: 'POST',
  path: '/v1/ext/payments/lines/refund',
  body: z.object({ lineId: zId, amount: z.number().int(), idempotencyKey: z.string() }),
  response: z.unknown(),
  name: 'refund_line',
  action: { risk: 'high' },
  description: 'A stand-in for BuffCore payments: give a paid line back, once for each key.',
  closedBecause: 'A test double',
});
const stripe = {
  asked: [] as { amount: number; idempotencyKey: string }[],
  answer: 'refunded' as Answer,
  meanwhile: undefined as (() => Promise<unknown>) | undefined,
};
const payments = defineExtension({
  key: 'payments',
  description: 'A stand-in for BuffCore payments, answering what Reach asks of it.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['payments.refund_line'],
  routes: [
    handle(refundLine, async ({ body }) => {
      stripe.asked.push({ amount: body.amount, idempotencyKey: body.idempotencyKey });
      // Stripe's own event can arrive while it is still being asked.
      await stripe.meanwhile?.();
      if (stripe.answer === 'silent') throw new Error('Stripe did not answer');
      if (stripe.answer === 'garbage') return { nonsense: true };
      if (stripe.answer === 'refunded') return { status: 'refunded' };
      return { status: 'refused', why: stripe.answer };
    }),
  ],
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
    payments: { package: '@buffcore/payments', reads: [], hosts: [] },
  },
});

const ACCOUNT = MINIMAL.account.id;
const THE_LINE = uuidv7();
const topupUrl = (id: string) => `/v1/ext/reach/admin/topups/${id}/refund`;

describe('money given back (C-129)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), payments, channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());
  beforeEach(async () => {
    stripe.asked = [];
    stripe.answer = 'refunded';
    stripe.meanwhile = undefined;
    const em = t.app.orm.em.fork();
    await em.nativeDelete(RefundEntity, {});
    await em.nativeDelete(BalanceEntryEntity, {});
  });

  /** A workspace with its $2.00 starter credit and a paid top-up of `cents`, less what it spent since. */
  const paid = async (cents: number, spent = 0, lineId = THE_LINE) => {
    await creditPaidLine(t.app.ctx(), ACCOUNT, {
      lineId,
      lineType: 'topup',
      amount: cents,
      currency: 'usd',
    });
    if (spent > 0) await spend(t.app.ctx(), ACCOUNT, 'update', spent, `spent:${uuidv7()}`);
  };
  const press = (cents: number, key = uuidv7(), who: object = owner, lineId = THE_LINE) =>
    t.server.inject({
      method: 'POST',
      url: topupUrl(lineId),
      headers: actAs(who as never),
      payload: { key, cents, reason: 'Asked by the owner' },
    });
  const balance = () => balanceOf(t.app.ctx(), ACCOUNT);
  const entries = (kind: string) =>
    t.app.orm.em.fork().find(BalanceEntryEntity, { accountId: ACCOUNT, kind: kind as never });
  const event = (amount: number, eventId = uuidv7()) =>
    settleLineRefund(t.app.ctx(), { eventId, lineId: THE_LINE, amount, currency: 'usd' });

  it('takes a refund from the balance as one entry once Stripe accepts it, and Stripe’s event settles that entry', async () => {
    await paid(2000); // $20.00 + the $2.00 starter
    const key = uuidv7();
    const gone = await press(1400, key);
    expect(gone.json()).toEqual({ status: 'refunded', refundedCents: 1400, balanceCents: 800 });
    expect((await entries('refund')).map((e) => e.amountCents)).toEqual([-1400]);
    // Stripe's `payments.line_refunded` for the same press: settled, never a second entry.
    expect(await event(1400)).toBe('settled');
    expect((await entries('refund')).map((e) => e.amountCents)).toEqual([-1400]);
    expect(await balance()).toBe(800);
    // The press told again gives nothing twice and doesn't ask Stripe again.
    expect((await press(1400, key)).json()).toMatchObject({
      status: 'refunded',
      refundedCents: 1400,
    });
    expect(stripe.asked).toHaveLength(1);
    expect(stripe.asked[0]).toEqual({ amount: 1400, idempotencyKey: key });
    const rows = await t.app.orm.em.fork().find(RefundEntity, { accountId: ACCOUNT });
    expect(rows.find((r) => r.pressKey === key)).toMatchObject({
      source: 'reach',
      state: 'went',
      confirmed: true,
      takenCents: 1400,
      reason: 'Asked by the owner',
    });
  });

  it('writes the one refund entry even when Stripe’s event comes first', async () => {
    await paid(2000);
    stripe.answer = 'silent';
    const key = uuidv7();
    expect((await press(1000, key)).json()).toMatchObject({
      status: 'unavailable',
      canRetry: true,
    });
    expect(await balance()).toBe(2200);
    // The event tells that the press did go: it settles the waiting press into its one entry.
    expect(await event(1000)).toBe('settled');
    expect(await balance()).toBe(1200);
    stripe.answer = 'refunded';
    expect((await press(1000, key)).json()).toMatchObject({
      status: 'refunded',
      refundedCents: 1000,
    });
    expect((await entries('refund')).map((e) => e.amountCents)).toEqual([-1000]);
  });

  it('stops a refund made in Stripe at $0.00, as one entry of what the balance held', async () => {
    await paid(2000, 1400); // $22.00 less $14.00 spent: $8.00 is left of the $20.00 paid
    expect(await balance()).toBe(800);
    const id = uuidv7();
    expect(await event(2000, id)).toBe('outside');
    expect(await balance()).toBe(0);
    expect((await entries('refund')).map((e) => e.amountCents)).toEqual([-800]);
    // The same event told twice is one refund.
    expect(await event(2000, id)).toBe('outside');
    expect((await entries('refund')).map((e) => e.amountCents)).toEqual([-800]);
    const [row] = await t.app.orm.em.fork().find(RefundEntity, { accountId: ACCOUNT });
    // Reach paid the rest: what went back beyond what the balance held.
    expect(row).toMatchObject({ source: 'stripe', cents: 2000, takenCents: 800, byName: null });
  });

  it('puts the money back as a credit when a refund fails after it went, and it can go again', async () => {
    await paid(2000);
    expect((await press(1000)).json()).toMatchObject({ status: 'refunded' });
    expect(await balance()).toBe(1200);
    // BuffCore's correction: a negative amount.
    expect(await event(-1000)).toBe('failed');
    expect(await balance()).toBe(2200);
    const back = await entries('credit');
    expect(back.map((e) => e.amountCents).sort((a, b) => a - b)).toEqual([200, 1000, 2000]);
    const [row] = await t.app.orm.em.fork().find(RefundEntity, { accountId: ACCOUNT });
    expect(row?.state).toBe('failed');
    // Its top-up has all of its $20.00 to give back again.
    expect((await press(2000)).json()).toMatchObject({ status: 'refunded', refundedCents: 2000 });
    // A failure told twice, or for a refund Reach never saw, adds nothing.
    expect(await event(-1000)).toBe('ignored');
    expect(await event(-500)).toBe('ignored');
  });

  it('holds what a press waiting on Stripe asked for, so two refunds together never pass the balance', async () => {
    await paid(2000, 700); // $15.00 left of the $20.00 paid
    expect(await balance()).toBe(1500);
    stripe.answer = 'silent';
    const first = uuidv7();
    expect((await press(1000, first)).json()).toEqual({
      status: 'unavailable',
      canRetry: true,
      balanceCents: 1500,
    });
    // $5.00 is all that is left to give: a second $10.00 would pass the balance if the first went.
    expect((await press(1000)).json()).toEqual({
      status: 'too-much',
      mostCents: 500,
      balanceCents: 1500,
    });
    expect(stripe.asked).toHaveLength(1);
    stripe.answer = 'refunded';
    expect((await press(500)).json()).toMatchObject({ status: 'refunded', refundedCents: 500 });
    // The first press is retried as itself: the same press, fitting the same rule.
    expect((await press(1000, first)).json()).toMatchObject({
      status: 'refunded',
      refundedCents: 1000,
    });
    expect(await balance()).toBe(0);
    expect((await entries('refund')).map((e) => e.amountCents).sort((a, b) => a - b)).toEqual([
      -1000, -500,
    ]);
  });

  it('offers no retry once a press no longer fits, and doesn’t ask Stripe', async () => {
    await paid(2000, 700); // $15.00 left
    stripe.answer = 'silent';
    const first = uuidv7();
    await press(1000, first);
    // Sends spent money meanwhile: $10.00 is no longer there.
    await spend(t.app.ctx(), ACCOUNT, 'update', 900, `spent:${uuidv7()}`);
    expect(await balance()).toBe(600);
    const again = await press(1000, first);
    expect(again.json()).toEqual({ status: 'unavailable', canRetry: false, balanceCents: 600 });
    expect(stripe.asked).toHaveLength(1);
  });

  it('changes nothing when Stripe refuses, and lets the press go', async () => {
    await paid(2000);
    for (const why of ['already_refunded', 'disputed'] as const) {
      stripe.answer = why;
      const refused = (await press(2000)).json();
      expect(refused).toEqual({
        status: 'refused',
        why: why === 'disputed' ? 'disputed' : 'already-refunded',
        balanceCents: 2200,
      });
    }
    expect(await t.app.orm.em.fork().count(RefundEntity, { accountId: ACCOUNT })).toBe(0);
    expect(await entries('refund')).toHaveLength(0);
    // Nothing stays held: all of it can still go back.
    stripe.answer = 'refunded';
    expect((await press(2000)).json()).toMatchObject({ status: 'refunded', refundedCents: 2000 });
  });

  it('never gives back more than was left of the top-up or of the balance', async () => {
    await paid(2000, 1900); // $3.00 left
    expect((await press(301)).json()).toMatchObject({ status: 'too-much', mostCents: 300 });
    expect((await press(300)).json()).toMatchObject({ status: 'refunded', refundedCents: 300 });
    expect((await press(1)).json()).toMatchObject({ status: 'too-much', mostCents: 0 });
    expect(await balance()).toBe(0);
    expect(stripe.asked).toHaveLength(1);
  });

  it('says Stripe didn’t answer, nothing more, when it answers nonsense, and keeps the press waiting', async () => {
    await paid(2000);
    stripe.answer = 'garbage';
    const key = uuidv7();
    expect((await press(500, key)).json()).toMatchObject({ status: 'unavailable', canRetry: true });
    const [row] = await t.app.orm.em.fork().find(RefundEntity, { accountId: ACCOUNT });
    expect(row).toMatchObject({ state: 'waiting', cents: 500 });
    expect(await balance()).toBe(2200);
  });

  it('asks why first: a refund can’t be undone, so a new one with no reason is refused and Stripe isn’t asked', async () => {
    await paid(2000);
    const ask = (key: string, reason?: string) =>
      t.server.inject({
        method: 'POST',
        url: topupUrl(THE_LINE),
        headers: actAs(owner as never),
        payload: { key, cents: 500, ...(reason === undefined ? {} : { reason }) },
      });
    for (const reason of ['', '   ', undefined]) {
      const res = await ask(uuidv7(), reason);
      expect(res.statusCode).toBe(400);
      expect(res.body).toMatch(/Say why first/);
    }
    expect(stripe.asked).toHaveLength(0);
    expect(await t.app.orm.em.fork().count(RefundEntity, { accountId: ACCOUNT })).toBe(0);
    expect(await balance()).toBe(2200);
    // A retry is the press already held, with the reason it was held with: it needs none of its own.
    stripe.answer = 'garbage';
    const key = uuidv7();
    expect((await press(500, key)).json()).toMatchObject({ status: 'unavailable', canRetry: true });
    stripe.answer = 'refunded';
    expect((await ask(key)).json()).toMatchObject({ status: 'refunded', refundedCents: 500 });
    const [row] = await t.app.orm.em.fork().find(RefundEntity, { accountId: ACCOUNT });
    expect(row).toMatchObject({ reason: 'Asked by the owner', state: 'went' });
  });

  it('is the Owner role’s alone, and finds nothing for a top-up that isn’t there', async () => {
    await paid(2000);
    expect((await press(500, uuidv7(), member)).statusCode).toBe(403);
    expect((await press(500, uuidv7(), owner, uuidv7())).statusCode).toBe(404);
    expect(stripe.asked).toHaveLength(0);
  });

  it('leaves a payment that is not a Stripe line (the simulator’s) to say it is unavailable', async () => {
    await creditPaidLine(t.app.ctx(), ACCOUNT, {
      lineId: THE_LINE,
      lineType: 'topup',
      amount: 2000,
      currency: 'usd',
    });
    const em = t.app.orm.em.fork();
    const credit = await em.findOneOrFail(BalanceEntryEntity, { what: 'topup' });
    credit.reference = THE_LINE;
    await em.flush();
    expect((await press(500)).json()).toMatchObject({ status: 'unavailable', canRetry: false });
    expect(stripe.asked).toHaveLength(0);
    // Stripe can't have refunded it, but an event naming it is still read by the same top-up.
    expect(await event(500)).toBe('outside');
    expect(await balance()).toBe(1700);
  });

  it('writes the one entry when Stripe’s event arrives while Stripe is still being asked', async () => {
    await paid(2000);
    stripe.meanwhile = async () => {
      expect(await event(700)).toBe('settled');
    };
    expect((await press(700)).json()).toEqual({
      status: 'refunded',
      refundedCents: 700,
      balanceCents: 1500,
    });
    expect((await entries('refund')).map((e) => e.amountCents)).toEqual([-700]);
  });

  it('takes nothing at $0.00, and a failure of what took nothing gives nothing back', async () => {
    await paid(2000, 2200);
    expect(await balance()).toBe(0);
    expect(await event(500)).toBe('outside');
    expect(await entries('refund')).toHaveLength(0);
    expect(await event(-500)).toBe('failed');
    expect(await balance()).toBe(0);
  });

  it('reads only a refund in dollars on a top-up Reach knows, and nothing else', async () => {
    await paid(2000);
    expect(
      await settleLineRefund(t.app.ctx(), {
        eventId: uuidv7(),
        lineId: THE_LINE,
        amount: 100,
        currency: 'eur',
      }),
    ).toBe('ignored');
    expect(await event(0)).toBe('ignored');
    expect(
      await settleLineRefund(t.app.ctx(), {
        eventId: uuidv7(),
        lineId: uuidv7(),
        amount: 100,
        currency: 'usd',
      }),
    ).toBe('ignored');
    expect(await balance()).toBe(2200);
  });

  it('shows a refund on the owner’s own record as money that left, and in the export', async () => {
    await paid(2000);
    await press(1400);
    const mine = await t.server.inject({
      method: 'GET',
      url: '/v1/ext/reach/balance',
      headers: actAs(member as never),
    });
    expect(mine.json().entries[0]).toMatchObject({ kind: 'draw', what: 'refund', cents: 1400 });
    const people = { accountId: ACCOUNT, userIds: [MINIMAL.member.id], subjects: {} };
    const exported = (await exportReach(t.app.ctx(), people)).json['reach/refunds.json'];
    expect(exported).toMatchObject([
      { topup: THE_LINE, cents: 1400, takenCents: 1400, source: 'reach', state: 'went' },
    ]);
    await deleteReach(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect(await t.app.orm.em.fork().count(RefundEntity, { accountId: ACCOUNT })).toBe(0);
  });
});

describe('money given back, with no payments to ask (C-129)', () => {
  it('says Stripe didn’t answer, and changes nothing, when payments isn’t there', async () => {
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
      await t.app.orm.em.fork().nativeDelete(BalanceEntryEntity, {});
      await creditPaidLine(t.app.ctx(), ACCOUNT, {
        lineId: THE_LINE,
        lineType: 'topup',
        amount: 2000,
        currency: 'usd',
      });
      const asked = await t.server.inject({
        method: 'POST',
        url: topupUrl(THE_LINE),
        headers: actAs(owner as never),
        payload: { key: uuidv7(), cents: 500, reason: 'Asked by the owner' },
      });
      expect(asked.json()).toMatchObject({ status: 'unavailable', canRetry: true });
      expect(await balanceOf(t.app.ctx(), ACCOUNT)).toBe(2200);
    } finally {
      await t.close();
    }
  });
});

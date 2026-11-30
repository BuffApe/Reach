// @vitest-environment node
// The gate's cost check (C-062), against a real `contacts` and a stand-in for `reach` that offers the
// same three keys with the same answers: the cost is said before it is spent, held while the message
// waits, taken when it goes and given back when it does not. Made-up people and fake money only.
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle, notFound } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { atMostCents, centsTaken, PRICE } from './cost.ts';
import { GateDecisionEntity } from './entity.ts';
import { MARKUP_PERCENT } from './markup.ts';
import flows from './server.ts';
import { CLEAN_EMAILS } from './vocabulary.ts';

/** What the stand-in's ledger holds; each test sets what it needs. */
const bank = {
  balance: 0,
  freeLeft: null as number | null,
  holds: new Map<string, { id: string; cents: number; settled: number | null }>(),
  reserved: 0,
  /** The call a rule holds for a person: it answers `{ waiting }` instead of running. */
  waiting: null as 'balance' | 'reserve' | 'settle' | null,
};
const held = (call: 'balance' | 'reserve' | 'settle') =>
  bank.waiting === call ? { waiting: { itemId: 'item-1', displayId: 'A-1' } } : null;
const rule = (name: string, method: 'GET' | 'POST', path: string, risk: 'low' | 'high') =>
  route({
    method,
    path: `/v1/ext/reach/balance${path}`,
    ...(method === 'POST' ? { body: z.unknown() } : {}),
    response: z.unknown(),
    name,
    action: { risk },
    description: 'A stand-in for the reach package: the balance Reach holds money from.',
    closedBecause: 'A test double',
  });
const getBalance = route({
  method: 'GET',
  path: '/v1/ext/reach/balance',
  response: z.unknown(),
  name: 'get_balance',
  description: 'A stand-in for the reach package: what is left to spend.',
  closedBecause: 'A test double',
});
const reserveBalance = rule('reserve_balance', 'POST', '/reserve', 'low');
const settleBalance = rule('settle_balance', 'POST', '/settle', 'high');

const reserveBody = z.object({
  cents: z.number(),
  what: z.literal('update'),
  toSelf: z.boolean(),
  reference: z.string(),
});
const reach = (offers: string[]) =>
  defineExtension({
    key: 'reach',
    description: 'A stand-in for the reach package, answering what the gate asks of it.',
    requires: { buffcore: BUFFCORE_VERSION },
    reads: [],
    hosts: [],
    offers,
    routes: [
      handle(
        getBalance,
        async () => held('balance') ?? { balanceCents: bank.balance, freeLeft: bank.freeLeft },
      ),
      handle(reserveBalance, async ({ body }) => {
        const waiting = held('reserve');
        if (waiting) return waiting;
        const asked = reserveBody.parse(body);
        const kept = bank.holds.get(asked.reference);
        if (kept) {
          return {
            status: 'reserved',
            reservationId: kept.id,
            heldCents: kept.cents,
            balanceCents: bank.balance,
          };
        }
        const free = asked.toSelf && (bank.freeLeft ?? 0) > 0;
        if (!free && asked.cents > bank.balance) {
          return {
            status: 'short',
            balanceCents: bank.balance,
            neededCents: asked.cents - bank.balance,
          };
        }
        const cents = free ? 0 : asked.cents;
        if (free) bank.freeLeft = (bank.freeLeft ?? 0) - 1;
        bank.balance -= cents;
        bank.reserved += 1;
        const hold = { id: uuidv7(), cents, settled: null };
        bank.holds.set(asked.reference, hold);
        return {
          status: 'reserved',
          reservationId: hold.id,
          heldCents: cents,
          balanceCents: bank.balance,
        };
      }),
      handle(settleBalance, async ({ body }) => {
        const waiting = held('settle');
        if (waiting) return waiting;
        const asked = z.object({ reservationId: zId, cents: z.number() }).parse(body);
        const hold = [...bank.holds.values()].find((one) => one.id === asked.reservationId);
        if (!hold) throw notFound();
        if (hold.settled === null) {
          hold.settled = Math.min(asked.cents, hold.cents);
          bank.balance += hold.cents - hold.settled;
        }
        return { drawnCents: hold.settled, balanceCents: bank.balance };
      }),
    ],
  });

const KEYS = ['reach.get_balance', 'reach.reserve_balance', 'reach.settle_balance'];
const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  reach: { package: 'reach-extension', reads: [], hosts: [] },
};
const { reach: _reach, ...withoutReach } = grant;
const product = (extensions: typeof grant | typeof withoutReach) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions,
  });

const LINK = 'https://example.com/u/abc123';
/** Noon in New York, so quiet hours never hold what these tests are about. */
const DAY = '2026-07-15T16:00:00.000Z';
const email = (ref: string, over: object = {}) => ({
  ref,
  channel: 'email',
  body: `News from us. Unsubscribe: ${LINK}`,
  unsubscribeLink: LINK,
  ...over,
});

interface Cost {
  metered: boolean;
  emails: number;
  atMostCents: number;
  balanceCents: number | null;
  held: boolean;
  shortCents: number;
  text: string;
}
interface Answer {
  send: number;
  hold: number;
  cost: Cost | null;
  people: { result: string; check: string; reason: string; text: string }[];
}

describe('the price', () => {
  it('is one for every email: what it costs us plus 20%, in thousandths of a cent', () => {
    // $0.10 per 1,000 is 0.01 of a cent; with 20% it is 0.012 of a cent: 12 thousandths.
    expect(PRICE.email).toBe(12);
    expect(PRICE.text).toBeNull();
    expect(MARKUP_PERCENT).toBe(20);
  });

  it('prices a known send: 1,000 emails at $0.10 plus 20% is $0.12', () => {
    expect(centsTaken(0, 1000, PRICE.email as number)).toBe(12);
    expect(atMostCents(1000, PRICE.email as number)).toBe(12);
  });

  it('takes a cent each time the running total reaches one, and not before', () => {
    // 83 emails come to 0.996 of a cent: nothing leaves yet; the 84th reaches a cent, and it does.
    expect(centsTaken(0, 83, 12)).toBe(0);
    expect(centsTaken(0, 84, 12)).toBe(1);
    expect(centsTaken(83, 1, 12)).toBe(1);
    expect(centsTaken(84, 1, 12)).toBe(0);
    expect(centsTaken(0, 1000, 12)).toBe(12);
    expect(centsTaken(0, 0, 12)).toBe(0);
  });

  it('shows an at-most that is never less than what is taken, whatever the running total holds', () => {
    for (let before = 0; before < 400; before += 1) {
      for (const emails of [1, 2, 9, 10, 50, 83, 84, 100, 167, 250, 999]) {
        expect(centsTaken(before, emails, 12)).toBeLessThanOrEqual(atMostCents(emails, 12));
      }
    }
    // Never zero for an email that goes: one email is shown as at most a cent.
    expect(atMostCents(1, 12)).toBe(1);
    expect(atMostCents(84, 12)).toBe(2);
  });
});

describe('the cost check', () => {
  let t: TestApp;
  let bare: TestApp;
  let missing: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product: product(grant),
      modules: [...buffcoreModules(product(grant)), contacts, reach(KEYS), flows],
    });
    bare = await createProductTestApp({
      product: product(withoutReach),
      modules: [...buffcoreModules(product(withoutReach)), contacts, flows],
    });
    // Reach is there but does not offer the hold: the cost cannot be held, so nothing goes.
    missing = await createProductTestApp({
      product: product(grant),
      modules: [...buffcoreModules(product(grant)), contacts, reach(['reach.get_balance']), flows],
    });
    // A marketing email waits for the business's postal address (C-063); these tests are about its cost.
    for (const app of [t, bare, missing]) {
      const saved = await app.server.inject({
        method: 'PUT',
        url: '/v1/ext/flows/postal-address',
        headers: actAs(member),
        payload: { address: '12 Test Street\nExampleville' },
      });
      expect(saved.statusCode, saved.body).toBe(200);
    }
    // These tests send more than a new workspace may in a day (C-096), and are about the cost: each workspace
    // has already sent clean for a while.
    for (const app of [t, bare, missing]) {
      const em = app.app.orm.em.fork();
      for (let i = 0; i < CLEAN_EMAILS; i += 1) {
        em.create(GateDecisionEntity, {
          accountId: MINIMAL.account.id,
          messageRef: `earlier-${i}`,
          contactId: uuidv7(),
          checkName: 'cost',
          result: 'send',
          reason: 'costSent',
          detail: { channel: 'email' },
          at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        });
      }
      await em.flush();
    }
  });
  afterAll(async () => {
    await t?.close();
    await bare?.close();
    await missing?.close();
  });
  beforeEach(() => {
    bank.balance = 199;
    bank.freeLeft = null;
    bank.holds.clear();
    bank.reserved = 0;
    bank.waiting = null;
  });

  const call = (app: TestApp, url: string, payload: object, extra = {}) =>
    app.server.inject({
      method: 'POST',
      url,
      headers: { ...actAs(member), ...extra },
      payload,
    });
  let n = 0;
  /** A made-up person who agreed to email. */
  const person = async (app: TestApp = t) => {
    n += 1;
    const made = await call(app, '/v1/ext/contacts/people', {
      name: `Person ${n}`,
      email: `cost${n}@example.com`,
    });
    const id = (made.json() as { person: { id: string } }).person.id;
    await call(app, `/v1/ext/contacts/people/${id}/consent`, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
    });
    return id;
  };
  const people = async (count: number, app: TestApp = t) => {
    const made: string[] = [];
    for (let i = 0; i < count; i += 1) made.push(await person(app));
    return made;
  };
  const gate = async (
    message: object,
    who: string[],
    over: { hold?: boolean; toSelf?: boolean; app?: TestApp; extra?: object } = {},
  ) => {
    const res = await call(
      over.app ?? t,
      '/v1/ext/flows/gate/check',
      { message, people: who, at: DAY, hold: over.hold ?? false, toSelf: over.toSelf ?? false },
      over.extra,
    );
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as Answer;
  };
  const settle = (ref: string, who: string[], app: TestApp = t) =>
    call(app, '/v1/ext/flows/gate/settle', { ref, people: who });
  const taken = (ref: string) =>
    t.app.orm.em
      .fork()
      .count(GateDecisionEntity, { messageRef: ref, checkName: 'cost', reason: 'costTaken' });
  /** The rows that say a send went out but added nothing to the running total (fatigue counts them). */
  const sentFree = (ref: string, app: TestApp = t) =>
    app.app.orm.em
      .fork()
      .count(GateDecisionEntity, { messageRef: ref, checkName: 'cost', reason: 'costSent' });

  it('says what a send costs before it is spent, and takes nothing for a look', async () => {
    const who = await people(3);
    const out = await gate(email('look-1'), who);
    expect(out).toMatchObject({ send: 3, hold: 0 });
    expect(out.cost).toEqual({
      metered: true,
      emails: 3,
      atMostCents: 1,
      balanceCents: 199,
      held: false,
      shortCents: 0,
      text: 'It takes at most $0.01 from your balance of $1.99. Nothing is taken until it goes.',
    });
    expect(out.people[0]).toMatchObject({ result: 'send', check: 'cost', reason: 'costWithin' });
    expect(bank.balance).toBe(199);
    expect(bank.reserved).toBe(0);
    // A bigger one shows a bigger most: 1,000 emails are 12 cents at most.
    expect(atMostCents(1000, 12)).toBe(12);
  });

  it('says it in the language of the call', async () => {
    const who = await people(1);
    const out = await gate(email('look-es'), who, { extra: { 'accept-language': 'es' } });
    expect(out.cost?.text).toContain('Toma como máximo');
  });

  it('holds the most it can take while the message waits, once for the same message', async () => {
    const who = await people(2);
    const first = await gate(email('held-1'), who, { hold: true });
    expect(first.cost).toMatchObject({ held: true, atMostCents: 1, shortCents: 0 });
    expect(first.cost?.text).toContain('held from your balance');
    expect(first.people.map((one) => one.reason)).toEqual(['costHeld', 'costHeld']);
    expect(bank.balance).toBe(198);
    // Asking again for the same message does not hold it twice.
    await gate(email('held-1'), who, { hold: true });
    expect(bank.balance).toBe(198);
    expect(bank.reserved).toBe(1);
  });

  it('takes a cent only when the running total reaches one, and gives the rest back', async () => {
    const hold = async (ref: string) => {
      const [one] = await people(1);
      await gate(email(ref), [one as string], { hold: true });
      return one as string;
    };
    const made = (count: number) => Array.from({ length: count }, () => uuidv7());
    // 83 emails come to 0.996 of a cent: the cent held is given back whole.
    await hold('total-1');
    let res = await settle('total-1', made(83));
    expect(res.json()).toEqual({ settled: true, emails: 83, takenCents: 0, balanceCents: 199 });
    expect(await taken('total-1')).toBe(83);
    // The 84th reaches a cent, and it leaves the balance.
    await hold('total-2');
    res = await settle('total-2', made(1));
    expect(res.json()).toEqual({ settled: true, emails: 1, takenCents: 1, balanceCents: 198 });
    // The next one adds to the same total: nothing leaves.
    await hold('total-3');
    res = await settle('total-3', made(1));
    expect(res.json()).toMatchObject({ takenCents: 0, balanceCents: 198 });
    expect(await taken('total-3')).toBe(1);
  });

  it('never takes more than was held, and settling again changes nothing', async () => {
    await gate(email('cap-1'), await people(1), { hold: true });
    // 200 emails would be 2 cents, but one cent was held and shown as the most.
    const first = await settle(
      'cap-1',
      Array.from({ length: 200 }, () => uuidv7()),
    );
    expect(first.json()).toMatchObject({ takenCents: 1, balanceCents: 198 });
    const again = await settle(
      'cap-1',
      Array.from({ length: 200 }, () => uuidv7()),
    );
    expect(again.json()).toMatchObject({ emails: 0, takenCents: 1, balanceCents: 198 });
    expect(await taken('cap-1')).toBe(200);
    // Each person it went to is kept once, as part of the total: nothing is kept twice.
    expect(await sentFree('cap-1')).toBe(0);
  });

  it('gives the whole hold back when it does not go', async () => {
    await gate(email('back-1'), await people(2), { hold: true });
    expect(bank.balance).toBe(198);
    const res = await settle('back-1', []);
    expect(res.json()).toEqual({ settled: true, emails: 0, takenCents: 0, balanceCents: 199 });
    expect(await taken('back-1')).toBe(0);
  });

  it('holds the whole send, never part of it, when it costs more than the balance', async () => {
    bank.balance = 1;
    const who = await people(84);
    const out = await gate(email('short-1'), who, { hold: true });
    // 84 emails are at most 2 cents; one is there: all of them wait, and nothing is held.
    expect(out).toMatchObject({ send: 0, hold: 84 });
    expect(out.cost).toMatchObject({ held: false, atMostCents: 2, shortCents: 1, balanceCents: 1 });
    expect(out.people.every((one) => one.check === 'cost' && one.reason === 'costShort')).toBe(
      true,
    );
    expect(out.cost?.text).toBe(
      'It would take at most $0.02 and your balance is $0.01, $0.01 short. It waits whole and goes after you add money and confirm.',
    );
    expect(bank.balance).toBe(1);
    expect(bank.reserved).toBe(0);
    // A look says the same without holding anything, and one the balance covers goes.
    const look = await gate(email('short-2'), who);
    expect(look).toMatchObject({ send: 0, hold: 84 });
    const covered = await gate(email('short-3'), who.slice(0, 83));
    expect(covered).toMatchObject({ send: 83, hold: 0 });
  });

  it('holds everything at $0.00 with its reason, receipts and sign-in codes too', async () => {
    bank.balance = 0;
    const [one] = await people(1);
    const marketing = await gate(email('zero-1'), [one as string], { hold: true });
    expect(marketing).toMatchObject({ send: 0, hold: 1 });
    expect(marketing.people[0]).toMatchObject({
      result: 'hold',
      check: 'cost',
      reason: 'costZero',
    });
    expect(marketing.cost?.text).toBe(
      'Your balance is $0.00, so this waits, receipts and sign-in codes too. It goes after you add money and confirm.',
    );
    for (const contentType of ['receipt', 'login-code'] as const) {
      const out = await gate(
        {
          ref: `zero-${contentType}`,
          channel: 'email',
          transactional: true,
          contentType,
          body: 'Your code is 123456.',
        },
        [one as string],
        { hold: true },
      );
      expect(out.people[0]).toMatchObject({ result: 'hold', check: 'cost', reason: 'costZero' });
    }
  });

  it('counts only the people still to be sent to', async () => {
    const [agreed] = await people(1);
    const made = await call(t, '/v1/ext/contacts/people', {
      name: 'Silent',
      email: 's@example.com',
    });
    const silent = (made.json() as { person: { id: string } }).person.id;
    const out = await gate(email('count-1'), [agreed as string, silent]);
    expect(out.cost?.emails).toBe(1);
    expect(out.people.map((one) => one.reason)).toEqual(['costWithin', 'consentUnknown']);
    // Nobody left to send to: nothing to cost, and nothing is asked of the balance.
    const none = await gate(email('count-2'), [silent], { hold: true });
    expect(none.cost).toBeNull();
    expect(bank.reserved).toBe(0);
  });

  it('is free to her own address while the first sends last, and adds nothing to the total', async () => {
    bank.freeLeft = 5;
    const [self] = await people(1);
    const look = await gate(email('free-1'), [self as string], { toSelf: true });
    expect(look.people[0]?.reason).toBe('costFree');
    expect(look.cost).toMatchObject({ held: false, shortCents: 0 });
    expect(look.cost?.text).toBe('It costs nothing: the first sends to your own address are free.');
    const held = await gate(email('free-2'), [self as string], { toSelf: true, hold: true });
    expect(held.people[0]?.reason).toBe('costFree');
    expect(held.cost?.held).toBe(false);
    expect(bank.balance).toBe(199);
    const res = await settle('free-2', [self as string]);
    expect(res.json()).toEqual({ settled: true, emails: 0, takenCents: 0, balanceCents: 199 });
    expect(await taken('free-2')).toBe(0);
    // It still went out, so it is kept for fatigue, once however often it is settled.
    expect(await sentFree('free-2')).toBe(1);
    await settle('free-2', [self as string]);
    expect(await sentFree('free-2')).toBe(1);
    // Not free once they are used up: the same send is priced like any other.
    bank.freeLeft = 0;
    const paid = await gate(email('free-3'), [self as string], { toSelf: true });
    expect(paid.people[0]?.reason).toBe('costWithin');
  });

  it('holds a text, which has no price yet, instead of sending it unpriced', async () => {
    const [one] = await people(1);
    await call(t, `/v1/ext/contacts/people/${one}/consent`, {
      channel: 'text',
      state: 'agreed',
      source: 'owner',
    });
    const out = await gate(
      { ref: 'text-1', channel: 'text', body: 'Sale today. Reply STOP to opt out.' },
      [one as string],
    );
    expect(out.people[0]).toMatchObject({ result: 'hold', check: 'cost', reason: 'costNoPrice' });
    expect(out.cost).toMatchObject({ metered: false, atMostCents: 0 });
  });

  it('is not metered without Reach, and settling says so', async () => {
    const [one] = await people(1, bare);
    const out = await gate(email('bare-1'), [one as string], { hold: true, app: bare });
    expect(out.people[0]).toMatchObject({ result: 'send', reason: 'costNotMetered' });
    expect(out.cost).toMatchObject({ metered: false, held: false, balanceCents: null });
    const res = await settle('bare-1', [one as string], bare);
    expect(res.json()).toEqual({ settled: true, emails: 0, takenCents: 0, balanceCents: null });
    // Nothing was taken, and it still went out: kept for fatigue, once.
    expect(await sentFree('bare-1', bare)).toBe(1);
    await settle('bare-1', [one as string], bare);
    expect(await sentFree('bare-1', bare)).toBe(1);
  });

  it('holds everyone when the money cannot be held, instead of sending unpaid', async () => {
    const [one] = await people(1, missing);
    const out = await gate(email('missing-1'), [one as string], { hold: true, app: missing });
    expect(out.people[0]).toMatchObject({ result: 'hold', reason: 'costUnchecked' });
    expect(out.cost?.text).toBe(
      'Your balance could not be checked, so this waits instead of going unpaid.',
    );
  });

  it('holds everyone while a call to the balance waits for a person, and settles again later', async () => {
    const [one] = await people(1);
    bank.waiting = 'balance';
    const asking = await gate(email('wait-1'), [one as string]);
    expect(asking.people[0]).toMatchObject({ result: 'hold', reason: 'costUnchecked' });
    bank.waiting = 'reserve';
    const holding = await gate(email('wait-2'), [one as string], { hold: true });
    expect(holding.people[0]).toMatchObject({ result: 'hold', reason: 'costUnchecked' });
    expect(holding.cost).toMatchObject({ metered: true, held: false });
    // A settle the balance will not take yet changes nothing: the hold stays and the call can be made again.
    bank.waiting = null;
    await gate(email('wait-3'), [one as string], { hold: true });
    bank.waiting = 'settle';
    const waiting = await settle('wait-3', [one as string]);
    expect(waiting.json()).toEqual({
      settled: false,
      emails: 0,
      takenCents: 0,
      balanceCents: null,
    });
    expect(await taken('wait-3')).toBe(0);
    bank.waiting = null;
    const done = await settle('wait-3', [one as string]);
    expect(done.json()).toMatchObject({
      settled: true,
      emails: 1,
      takenCents: 0,
      balanceCents: 199,
    });
  });

  it('prices a send to her own address like any other when the free ones were never counted', async () => {
    const [one] = await people(1);
    bank.freeLeft = null;
    const out = await gate(email('self-1'), [one as string], { toSelf: true });
    expect(out.people[0]?.reason).toBe('costWithin');
  });

  it('refuses to settle a message that was never checked with a hold', async () => {
    const res = await settle('never-1', [uuidv7()]);
    expect(res.statusCode).toBe(404);
    const odd = await call(t, '/v1/ext/flows/gate/settle', { ref: '', people: [] });
    expect(odd.statusCode).toBe(400);
  });
});

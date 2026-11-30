// @vitest-environment node
import { uuidv7 } from '@buffcore/db';
import { insertEvents } from '@buffcore/modules/events';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition from './app.ts';

/**
 * C-094, C-129: what BuffCore's payments says reaches the workspace's balance. A paid top-up line
 * credits once; a line given back takes the balance down once (a delivery told again changes
 * nothing, and a refund can't take it below zero); a refund that failed puts the money back.
 * The events are the ones `payments` declares, written as it writes them: no Stripe, no live call.
 */

const MAYA = MINIMAL.account.id;
const LINE = uuidv7();

describe('Stripe’s paid and refunded lines reach the balance (C-129)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp(composition);
  });
  afterAll(() => t?.close());

  /** What `payments` says of a line, as one event about it. */
  const say = async (
    name: 'payments.line_paid' | 'payments.line_refunded',
    props: Record<string, string | number>,
    id = uuidv7(),
  ) => {
    await insertEvents(t.app.ctx(), [
      {
        id,
        name,
        at: new Date(),
        accountId: MAYA,
        subject: { type: 'payments_line', id: LINE },
        props: { lineId: LINE, currency: 'usd', ...props },
        surface: 'api',
        appVersion: '1',
        platform: 'api',
        locale: 'en',
      },
    ]);
    await drainJobs(t.app);
  };
  const paid = (amount: number, id?: string) =>
    say('payments.line_paid', { lineType: 'topup', accountId: MAYA, amount }, id);
  const refunded = (amount: number, id?: string) => say('payments.line_refunded', { amount }, id);
  const balance = async () =>
    (
      await t.server.inject({
        method: 'GET',
        url: '/v1/ext/reach/balance',
        headers: actAs(member),
      })
    ).json() as { balanceCents: number; entries: { kind: string; what: string; cents: number }[] };

  it('credits a paid top-up line once, however often it is told', async () => {
    await paid(2000);
    expect((await balance()).balanceCents).toBe(2200);
    await paid(2000);
    expect((await balance()).balanceCents).toBe(2200);
    expect((await balance()).entries.filter((e) => e.what === 'topup')).toHaveLength(1);
  });

  it('takes a refund from the balance once: the same delivery told again changes nothing', async () => {
    const id = uuidv7();
    await refunded(1400, id);
    expect((await balance()).balanceCents).toBe(800);
    await refunded(1400, id);
    const now = await balance();
    expect(now.balanceCents).toBe(800);
    // Money given back to a card is money that left: a workspace reads it as a draw.
    expect(now.entries[0]).toMatchObject({ kind: 'draw', what: 'refund', cents: 1400 });
  });

  it('puts the money back when a refund fails after it went, and the balance is whole again', async () => {
    await refunded(-1400);
    expect((await balance()).balanceCents).toBe(2200);
  });

  it('stops a refund bigger than what is left at $0.00', async () => {
    await refunded(2000);
    expect((await balance()).balanceCents).toBe(200);
    // Stripe gave $20.00 back again, where $2.00 was left: the balance stops at nothing.
    await refunded(2000);
    expect((await balance()).balanceCents).toBe(0);
  });
});

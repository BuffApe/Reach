// @vitest-environment node
// A new workspace's daily limit in the gate (C-096), against a real `contacts`. What went out is the gate's own
// rows, the ones `gate_settle` keeps for each person a message went to. Made-up people, words and addresses only.
import { randomUUID } from 'node:crypto';
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GateDecisionEntity } from './entity.ts';
import newWorkspaceLimit from './migrations/0013-new-workspace-limit.ts';
import { SendPauseEntity } from './results-entity.ts';
import flows from './server.ts';
import { CLEAN_EMAILS, DAY_MS, NEW_DAILY_LIMIT } from './vocabulary.ts';

const product = () =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions: {
      contacts: {
        package: 'contacts-extension',
        reads: ['contact'],
        hosts: ['connect.stripe.com', 'api.stripe.com'],
        places: ['api.stripe.com'],
      },
      flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
    },
  });

interface Said {
  result: 'send' | 'skip' | 'hold';
  check: string;
  reason: string;
  text: string;
  until: string | null;
  checks: { check: string; result: string; reason: string }[];
}
interface Answer {
  send: number;
  hold: number;
  people: Said[];
}

const LINK = 'https://example.com/u/abc123';
/** Noon in New York, so quiet hours never hold what these tests are about. */
const DAY = '2026-07-15T16:00:00.000Z';
const HOUR_MS = 60 * 60 * 1000;
const ACCOUNT = MINIMAL.account.id;

const email = (over: object = {}) => ({
  ref: 'update-1',
  channel: 'email',
  body: `News from us. Unsubscribe: ${LINK}`,
  unsubscribeLink: LINK,
  ...over,
});

describe("a new workspace's daily limit", () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product: product(),
      modules: [...buffcoreModules(product()), contacts, flows],
    });
    const saved = await call('PUT', '/v1/ext/flows/postal-address', {
      address: '12 Test Street\nExampleville, EX 00000',
    });
    expect(saved.statusCode, saved.body).toBe(200);
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(async () => {
    const em = t.app.orm.em.fork();
    await em.nativeDelete(GateDecisionEntity, {});
    await em.nativeDelete(SendPauseEntity, {});
  });

  const call = (method: 'POST' | 'PUT', url: string, payload: object, extra = {}) =>
    t.server.inject({ method, url, headers: { ...actAs(member), ...extra }, payload });
  let n = 0;
  /** A made-up person who agreed to email. */
  const person = async () => {
    n += 1;
    const made = await call('POST', '/v1/ext/contacts/people', {
      name: `Person ${n}`,
      email: `daily${n}@example.com`,
    });
    const id = (made.json() as { person: { id: string } }).person.id;
    const done = await call('POST', `/v1/ext/contacts/people/${id}/consent`, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
    });
    expect(done.statusCode, done.body).toBe(200);
    return id;
  };
  /**
   * What `gate_settle` kept: `count` emails went out, the first `hoursAgo` hours before the send, a second
   * apart. They went to made-up people unless `to` names one.
   */
  const went = async (
    count: number,
    over: {
      hoursAgo?: number;
      channel?: string;
      accountId?: string;
      ref?: string;
      to?: string;
    } = {},
  ) => {
    const em = t.app.orm.em.fork();
    for (let i = 0; i < count; i += 1) {
      em.create(GateDecisionEntity, {
        accountId: over.accountId ?? ACCOUNT,
        messageRef: over.ref ?? `went-${randomUUID()}`,
        contactId: i === 0 && over.to ? over.to : randomUUID(),
        checkName: 'cost',
        result: 'send',
        reason: 'costSent',
        detail: { channel: over.channel ?? 'email' },
        at: new Date(Date.parse(DAY) - (over.hoursAgo ?? 2) * HOUR_MS + i * 1000),
      });
    }
    await em.flush();
  };
  const gate = async (message: object, people: string[], extra = {}) => {
    const res = await call('POST', '/v1/ext/flows/gate/check', { message, people, at: DAY }, extra);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as Answer;
  };

  it('sends an email while there is room, and says nothing about the limit', async () => {
    await went(NEW_DAILY_LIMIT - 1);
    const answer = await gate(email(), [await person()]);
    expect(answer.send).toBe(1);
    expect(answer.people[0]?.checks.map((one) => one.check)).not.toContain('daily');
  });

  it('holds the email once the limit went out in the last 24 hours, until the oldest leaves them', async () => {
    await went(NEW_DAILY_LIMIT, { hoursAgo: 2 });
    const answer = await gate(email({ ref: 'over' }), [await person()]);
    expect(answer).toMatchObject({ send: 0, hold: 1 });
    expect(answer.people[0]).toMatchObject({
      result: 'hold',
      check: 'daily',
      reason: 'dailyAtLimit',
      // Two hours ago, plus a day: the first of them leaves the last 24 hours then.
      until: new Date(Date.parse(DAY) - 2 * HOUR_MS + DAY_MS).toISOString(),
    });
    expect(answer.people[0]?.text).toBe(
      'Your business is new, so for now it sends up to 50 emails a day, and 50 emails have gone out in the last 24 hours. This one waits and goes out as soon as there is room.',
    );
  });

  it('holds past the limit, in order, when one call has more people than there is room for', async () => {
    await went(NEW_DAILY_LIMIT - 2);
    const people = [await person(), await person(), await person()];
    const answer = await gate(email({ ref: 'three' }), people);
    expect(answer).toMatchObject({ send: 2, hold: 1 });
    expect(answer.people.map((one) => one.result)).toEqual(['send', 'send', 'hold']);
    expect(answer.people[2]?.reason).toBe('dailyAtLimit');
  });

  it('counts only the last 24 hours, only emails, and only this workspace', async () => {
    await went(NEW_DAILY_LIMIT, { hoursAgo: 25 });
    await went(NEW_DAILY_LIMIT, { channel: 'text' });
    await went(NEW_DAILY_LIMIT, { accountId: randomUUID() });
    expect((await gate(email({ ref: 'old' }), [await person()])).send).toBe(1);
  });

  it("counts the earlier copies of the same update, but not a person's own, asked again", async () => {
    const same = await person();
    await went(NEW_DAILY_LIMIT, { ref: 'update-2', to: same });
    // The person's own row is the one being asked again: 49 others, so there is room.
    expect((await gate(email({ ref: 'update-2' }), [same])).send).toBe(1);
    // Everyone else under the same update sees all fifty.
    expect((await gate(email({ ref: 'update-2' }), [await person()])).hold).toBe(1);
  });

  it('leaves a receipt alone, and so does it leave a person who is already held for something else', async () => {
    await went(NEW_DAILY_LIMIT);
    const receipt = await gate(
      {
        ref: 'receipt',
        channel: 'email',
        transactional: true,
        contentType: 'receipt',
        body: 'Thanks',
      },
      [await person()],
    );
    expect(receipt.send).toBe(1);
    const stopped = await gate(email({ ref: 'no-link', unsubscribeLink: undefined, body: 'Hi' }), [
      await person(),
    ]);
    expect(stopped.people[0]?.check).toBe('content');
  });

  it('ends once it has sent clean emails for a while: no limit after CLEAN_EMAILS', async () => {
    await went(CLEAN_EMAILS - NEW_DAILY_LIMIT - 1, { hoursAgo: 72 });
    await went(NEW_DAILY_LIMIT, { hoursAgo: 2 });
    // One short of CLEAN_EMAILS: still new, and the last day is full.
    expect((await gate(email({ ref: 'almost' }), [await person()])).hold).toBe(1);
    await went(1, { hoursAgo: 71 });
    // CLEAN_EMAILS sent, so it is not new any more, whatever went in the last day.
    expect((await gate(email({ ref: 'graduated' }), [await person()])).send).toBe(1);
  });

  it('starts again after a pause on bounces is resumed: what went before does not count as clean', async () => {
    await went(CLEAN_EMAILS, { hoursAgo: 72 });
    await went(NEW_DAILY_LIMIT, { hoursAgo: 2 });
    expect((await gate(email({ ref: 'before' }), [await person()])).send).toBe(1);
    const em = t.app.orm.em.fork();
    em.create(SendPauseEntity, {
      accountId: ACCOUNT,
      pausedAt: null,
      pausedBy: null,
      reason: null,
      resumedFor: randomUUID(),
      resumedAt: new Date(Date.parse(DAY) - 48 * HOUR_MS),
    });
    await em.flush();
    // The rows from 72 hours ago are before the resume: the workspace is new again, and the day is full.
    expect((await gate(email({ ref: 'after' }), [await person()])).hold).toBe(1);
  });

  it('says why in Spanish', async () => {
    await went(NEW_DAILY_LIMIT);
    const spanish = await call(
      'POST',
      '/v1/ext/flows/gate/check',
      { message: email({ ref: 'es' }), people: [await person()], at: DAY },
      { 'accept-language': 'es' },
    );
    expect((spanish.json() as Answer).people[0]?.text).toBe(
      'Tu negocio es nuevo, así que por ahora envía hasta 50 correos al día, y en las últimas 24 horas salieron 50 correos. Este espera y sale en cuanto haya lugar.',
    );
  });

  it('has a migration that goes down and up again, and a table that holds what the check writes', async () => {
    const em = t.app.orm.em.fork();
    const write = (check: string, reason: string) =>
      em.execute(
        `insert into flows_gate_decision (id, account_id, message_ref, contact_id, check_name, result, reason, detail, at)
         values (gen_random_uuid(), ?, 'round-trip', ?, ?, 'hold', ?, '{}', now())`,
        [ACCOUNT, ACCOUNT, check, reason],
      );
    await write('daily', 'dailyAtLimit');
    await write('consent', 'consentAgreed');
    await em.execute(newWorkspaceLimit.down);
    // Going back drops what the check wrote, keeps every other decision, and refuses the check again.
    expect(
      await em.execute(`select reason from flows_gate_decision where message_ref = 'round-trip'`),
    ).toEqual([{ reason: 'consentAgreed' }]);
    await expect(write('daily', 'dailyAtLimit')).rejects.toThrow();
    await em.execute(newWorkspaceLimit.up);
    await write('daily', 'dailyAtLimit');
    await em.execute(`delete from flows_gate_decision where message_ref = 'round-trip'`);
  });
});

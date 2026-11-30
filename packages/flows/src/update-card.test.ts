// @vitest-environment node
// The update's card (C-014), against a real `contacts` and stand-ins for `channels` and `reach`: before it goes she
// sees who it reaches, each check the gate runs and what it costs against her balance. The states are the card's:
// a draft waiting, blocked by a check, too many never agreed, and not enough balance. A look takes nothing and keeps
// no decision. Made-up people and fake money only.
import { defineProduct } from '@buffcore/config';
import { route } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { GateDecisionEntity, PostalAddressEntity } from './entity.ts';
import flows from './server.ts';
import { UpdateAudienceEntity, UpdateEntity } from './update-entity.ts';

const HELLO = '01928c6e-0000-7000-8000-0000000000a1';
const APP = 'https://app.example.test';

/** What the stand-in's ledger holds and how often it was asked; each test sets what it needs. */
const bank = { balance: 100, asked: 0, reserved: 0 };

const channels = defineExtension({
  key: 'channels',
  description: 'A stand-in for the sending part, for tests: it lists one email line.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/lines',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.unknown(),
        name: 'list_lines',
        description: 'A test stand-in that lists the one line the test gives it.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({
        items: [
          {
            id: HELLO,
            kind: 'email',
            capabilities: 'both',
            status: 'active',
            address: 'hello@lumen.example',
          },
        ],
        nextCursor: null,
      }),
    ),
  ],
});

/** A stand-in for `reach`: the balance, and a hold it must never be asked for by a look. */
const reach = defineExtension({
  key: 'reach',
  description: 'A stand-in for the reach package: the balance, and a hold a look never asks for.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['reach.get_balance', 'reach.reserve_balance'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/reach/balance',
        response: z.unknown(),
        name: 'get_balance',
        description: 'A stand-in for the reach package: what is left to spend.',
        closedBecause: 'A test double',
      }),
      async () => {
        bank.asked += 1;
        return { balanceCents: bank.balance, freeLeft: null };
      },
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/reach/balance/reserve',
        body: z.unknown(),
        response: z.unknown(),
        name: 'reserve_balance',
        action: { risk: 'low' },
        description: 'A stand-in for the reach package: a hold on the balance.',
        closedBecause: 'A test double',
      }),
      async () => {
        bank.reserved += 1;
        return { status: 'short', balanceCents: bank.balance, neededCents: 1 };
      },
    ),
  ],
});

/** The AI has no fixture for these updates, so each draft is her own words in plain form: what the card reads. */
const ai: AiConfig = {
  classes: { flows: { providers: ['anthropic'] } },
  profiles: {
    'flows.write_newsletter': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 700, timeoutMs: 20_000 },
    },
    'flows.sentence_to_recipe': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 700, timeoutMs: 20_000 },
    },
  },
  fixtures: {},
};

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  reach: { package: 'reach-extension', reads: [], hosts: [] },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
};
const { reach: _reach, ...withoutReach } = grant;
const product = (extensions: typeof grant | typeof withoutReach) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys', 'ai'],
    extensions,
  });

interface Card {
  total: number;
  agreed: number;
  fatigued: number;
  limit: number;
  reach: number;
  tooMany: boolean;
  share: number;
  checks: { check: string; status: string; text: string | null; found: string[] }[];
  cost: {
    metered: boolean;
    emails: number;
    atMostCents: number;
    balanceCents: number | null;
    held: boolean;
    shortCents: number;
    text: string;
  };
  address: string | null;
  ready: boolean;
}

describe('the update card', () => {
  let t: TestApp; // contacts, channels, reach, flows
  let alone: TestApp; // contacts, channels, flows: no reach
  beforeAll(async () => {
    t = await createProductTestApp({
      product: product(grant),
      modules: [...buffcoreModules(product(grant), { ai }), contacts, channels, reach, flows],
    });
    (t.app.env as { APE_APP_URL: string }).APE_APP_URL = APP;
    alone = await createProductTestApp({
      product: product(withoutReach),
      modules: [...buffcoreModules(product(withoutReach), { ai }), contacts, channels, flows],
    });
    (alone.app.env as { APE_APP_URL: string }).APE_APP_URL = APP;
  });
  afterAll(async () => {
    await t?.close();
    await alone?.close();
  });

  type Method = 'GET' | 'POST' | 'PUT';
  const call = (app: TestApp, method: Method, url: string, payload?: object, language?: string) =>
    app.server.inject({
      method,
      url,
      headers: { ...actAs(member), ...(language ? { 'accept-language': language } : {}) },
      ...(payload ? { payload } : {}),
    });
  const ok = async <T>(app: TestApp, method: Method, url: string, payload?: object) => {
    const res = await call(app, method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as T;
  };
  const card = (id: string, app: TestApp = t, language?: string) =>
    call(app, 'GET', `/v1/ext/flows/updates/${id}/card`, undefined, language);
  const look = async (id: string, app: TestApp = t) => {
    const res = await card(id, app);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as Card;
  };
  const update = async (app: TestApp = t) =>
    (
      await ok<{ update: { id: string } }>(app, 'POST', '/v1/ext/flows/updates', {
        intent: 'Tell my beta users the CSV export is live.',
      })
    ).update.id;
  const status = (answer: Card, check: string) =>
    answer.checks.find((one) => one.check === check)?.status;

  /** A beta user, with their yes to email and, when `agreed`, to product updates. */
  async function person(name: string, agreed: boolean, topic = true) {
    const email = `${name.toLowerCase().replace(' ', '.')}.${uuidv7().slice(-6)}@example.com`;
    const made = await ok<{ person: { id: string } }>(t, 'POST', '/v1/ext/contacts/people', {
      name,
      email,
      tags: ['beta user'],
    });
    const say = (extra: object) =>
      ok(t, 'POST', `/v1/ext/contacts/people/${made.person.id}/consent`, {
        channel: 'email',
        state: 'agreed',
        source: 'owner',
        evidence: 'beta-users.csv',
        ...extra,
      });
    if (agreed) {
      await say({});
      if (topic) await say({ topic: 'updates' });
    }
    return made.person.id;
  }

  const ids: string[] = [];
  /** Her people: five who agreed to product updates and one who never answered (a sixth of them, under a quarter). */
  async function people(agreed: number, silent: number) {
    ids.length = 0;
    for (let n = 0; n < agreed; n += 1) ids.push(await person(`Agreed ${n}`, true));
    for (let n = 0; n < silent; n += 1) await person(`Silent ${n}`, false);
  }

  beforeEach(async () => {
    const em = t.app.orm.em.fork();
    await em.nativeDelete(UpdateAudienceEntity, {});
    await em.nativeDelete(UpdateEntity, {});
    await em.nativeDelete(GateDecisionEntity, {});
    bank.balance = 100;
    bank.asked = 0;
    bank.reserved = 0;
    await call(t, 'PUT', '/v1/ext/flows/postal-address', { address: '12 Rue de Rivoli\nParis' });
  });

  // The people are made once: each test only changes what it is about (the postal address, the subject, the balance).
  beforeAll(async () => {
    await people(5, 1);
  });

  it('waits for her yes with every check passing, who it reaches, and the most it can cost', async () => {
    const answer = await look(await update());
    expect(answer).toMatchObject({
      total: 6,
      agreed: 5,
      fatigued: 0,
      limit: 5,
      reach: 5,
      tooMany: false,
      share: 0.25,
      address: '12 Rue de Rivoli\nParis',
      ready: true,
    });
    expect(answer.checks.map((one) => [one.check, one.status])).toEqual([
      ['consent', 'pass'],
      ['quiet-hours', 'pass'],
      ['fatigue', 'pass'],
      ['spam', 'pass'],
      ['content', 'pass'],
      ['postal', 'pass'],
    ]);
    // Five emails at 0.012 of a cent are at most one cent, from a balance of a dollar: nothing is short.
    expect(answer.cost).toMatchObject({
      metered: true,
      emails: 5,
      atMostCents: 1,
      balanceCents: 100,
      held: false,
      shortCents: 0,
    });
    expect(answer.cost.text).not.toBe('');
  });

  it('is blocked until the postal address is saved, and says so in plain words', async () => {
    const id = await update();
    await t.app.orm.em.fork().nativeDelete(PostalAddressEntity, {});
    const answer = await look(id);
    expect(status(answer, 'postal')).toBe('blocked');
    expect(answer.checks.find((one) => one.check === 'postal')?.text).toMatch(/address/i);
    expect(answer.address).toBeNull();
    expect(answer.ready).toBe(false);
    // The cost is still said: it is the fix that is missing, not the money.
    expect(answer.cost.atMostCents).toBe(1);
  });

  it('is blocked by spam signals in the subject and the words, and says which', async () => {
    const id = await update();
    await ok(t, 'PUT', `/v1/ext/flows/updates/${id}`, {
      subject: 'FREE MONEY!! Act now',
      body: 'Win big at https://bit.ly/abc',
    });
    const answer = await look(id);
    const spam = answer.checks.find((one) => one.check === 'spam');
    expect(spam?.status).toBe('blocked');
    expect(spam?.found).toEqual(['subject', 'words', 'links']);
    expect(answer.ready).toBe(false);
  });

  it('warns about the people already at their weekly limit, skips them and goes on', async () => {
    const id = await update();
    const row = await t.app.orm.em.fork().findOneOrFail(UpdateEntity, { id });
    const em = t.app.orm.em.fork();
    // The first person got five emails this week from five other messages: their limit.
    for (let n = 0; n < 5; n += 1) {
      em.create(GateDecisionEntity, {
        accountId: row.accountId,
        messageRef: `earlier-${n}`,
        contactId: ids[0] as string,
        checkName: 'cost',
        result: 'send',
        reason: 'costSent',
        detail: { channel: 'email' },
        at: new Date(),
      });
    }
    await em.flush();
    const answer = await look(id);
    expect(answer).toMatchObject({ agreed: 5, fatigued: 1, reach: 4, ready: true });
    expect(status(answer, 'fatigue')).toBe('warning');
    expect(answer.cost.emails).toBe(4);
  });

  it('uses the workspace’s saved limit in the preview', async () => {
    const id = await update();
    const em = t.app.orm.em.fork();
    const { accountId } = await em.findOneOrFail(UpdateEntity, { id });
    for (const messageRef of ['earlier-a', 'earlier-b']) {
      em.create(GateDecisionEntity, {
        accountId,
        messageRef,
        contactId: ids[0] as string,
        checkName: 'cost',
        result: 'send',
        reason: 'costSent',
        detail: { channel: 'email' },
        at: new Date(),
      });
    }
    await em.flush();
    expect(await look(id)).toMatchObject({ limit: 5, fatigued: 0, reach: 5 });
    try {
      await ok(t, 'PUT', '/v1/ext/flows/weekly-limit', { limit: 2 });
      expect(await look(id)).toMatchObject({ limit: 2, fatigued: 1, reach: 4 });
    } finally {
      await ok(t, 'PUT', '/v1/ext/flows/weekly-limit', { limit: 5 });
    }
  });

  it('says when the balance is short of the cost, and by how much', async () => {
    bank.balance = 0;
    const answer = await look(await update());
    expect(answer.cost).toMatchObject({ metered: true, atMostCents: 1, shortCents: 1 });
    // At $0.00 the gate's sentence says every message waits, and by how much it is short is `shortCents`.
    expect(answer.cost.text).toMatch(/\$0\.00.*waits/);
    expect(answer.ready).toBe(false);
    // Every check is fine: it is the money.
    expect(answer.checks.every((one) => one.status === 'pass')).toBe(true);
  });

  it('shows the cost as not metered without reach, and goes on', async () => {
    const mine = await ok<{ update: { id: string } }>(alone, 'POST', '/v1/ext/flows/updates', {
      intent: 'Tell my beta users the CSV export is live.',
    });
    await ok(alone, 'PUT', '/v1/ext/flows/postal-address', { address: '12 Rue de Rivoli' });
    const answer = await look(mine.update.id, alone);
    expect(answer.cost).toMatchObject({ metered: false, balanceCents: null, shortCents: 0 });
    // Nobody in this workspace agreed to anything (its own contacts are empty), so nobody is reached.
    expect(answer.reach).toBe(0);
  });

  it('takes nothing and keeps no decision: a look is not a send', async () => {
    const id = await update();
    const em = t.app.orm.em.fork();
    const before = await em.count(GateDecisionEntity, {});
    await look(id);
    await look(id);
    expect(await em.count(GateDecisionEntity, {})).toBe(before);
    expect(bank.asked).toBeGreaterThan(0);
    expect(bank.reserved).toBe(0);
  });

  it('says the gate sentences in her language', async () => {
    const id = await update();
    await t.app.orm.em.fork().nativeDelete(PostalAddressEntity, {});
    const res = await card(id, t, 'es');
    const spanish = (res.json() as Card).checks.find((one) => one.check === 'postal')?.text;
    const english = (await look(id)).checks.find((one) => one.check === 'postal')?.text;
    expect(spanish).toBeTruthy();
    expect(spanish).not.toBe(english);
  });

  it("answers 404 for an update that is not this workspace's, and for one that is not there", async () => {
    const em = t.app.orm.em.fork();
    const stranger = em.create(UpdateEntity, {
      accountId: uuidv7(),
      intent: 'Not hers',
      note: '',
      subject: 'Not hers',
      body: 'Not hers',
      lineId: null,
      channel: 'email',
      topic: 'updates',
      whenKind: 'later',
      templateId: null,
      flowId: null,
      status: 'draft',
      createdAt: new Date(),
    });
    await em.flush();
    expect((await card(stranger.id)).statusCode).toBe(404);
    expect((await card(uuidv7())).statusCode).toBe(404);
  });

  // Last: it adds people, and every test above counts on the six it starts with.
  it('is not sent at all when too many never agreed, and takes nothing', async () => {
    // Five of her ten have not agreed: more than a quarter.
    await people(0, 4);
    const answer = await look(await update());
    expect(answer).toMatchObject({ total: 10, agreed: 5, reach: 0, tooMany: true, ready: false });
    expect(status(answer, 'consent')).toBe('blocked');
    expect(answer.cost).toMatchObject({ emails: 0, atMostCents: 0, shortCents: 0 });
    expect(bank.reserved).toBe(0);
  });
});

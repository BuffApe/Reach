// @vitest-environment node
// Schedule, send and undo (C-015), against a real `contacts` and stand-ins for `channels` and `reach`: she approves
// an update, its money is held whole, each person gets it once at their own 10 am (or now), Undo stops whoever it
// has not reached and gives the money back, the provider being down waits and retries without sending twice, and a
// balance that is short holds the whole update until a top-up and one tap. No live sends: the stand-in keeps what it
// is asked to send. Made-up people and fake money only.
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { AppError, BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { GateDecisionEntity, PostalAddressEntity } from './entity.ts';
import { FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { advance } from './flow-run.ts';
import updateDelivery from './migrations/0011-update-delivery.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import flows from './server.ts';
import { seedStranger } from './test/members.ts';
import { UpdateAudienceEntity, UpdateEntity } from './update-entity.ts';
import { finish } from './update-finish.ts';
import { sendTimeOf, tomorrowOf } from './update-time.ts';

const HELLO = '01928c6e-0000-7000-8000-0000000000a1';
const OTHER = '01928c6e-0000-7000-8000-0000000000a2';
const APP = 'https://app.example.test';

/** What `channels` was asked to send, and whether its provider is down. */
const out = {
  sent: [] as {
    to: string;
    lineId: string;
    body: string;
    personId?: string;
    unsubscribe?: string | undefined;
  }[],
};
const provider = { down: false, refuse: 0 };
/** Lines the stand-in lists: a test may pause one. */
const lines = { other: 'active' };

/** The sending part's stand-in; without `canSend` it lists lines but offers no send, as an older `channels` would. */
const channelsWith = (canSend: boolean) =>
  defineExtension({
    key: 'channels',
    description:
      'A stand-in for the sending part, for tests: it lists two email lines and keeps what it is asked to send.',
    requires: { buffcore: BUFFCORE_VERSION },
    reads: ['content', 'contact'],
    hosts: [],
    offers: canSend ? ['channels.list_lines', 'channels.send'] : ['channels.list_lines'],
    routes: [
      handle(
        route({
          method: 'GET',
          path: '/v1/ext/channels/lines',
          query: z.object({ limit: z.coerce.number().optional() }),
          response: z.unknown(),
          name: 'list_lines',
          description: 'A test stand-in that lists the two lines the test gives it.',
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
            {
              id: OTHER,
              kind: 'email',
              capabilities: 'both',
              status: lines.other,
              address: 'news@lumen.example',
            },
          ],
          nextCursor: null,
        }),
      ),
      handle(
        route({
          method: 'POST',
          path: '/v1/ext/channels/send',
          body: z.object({
            lineId: zId,
            to: z.string(),
            subject: z.string(),
            body: z.string(),
            personId: zId.optional(),
            unsubscribe: z.string().optional(),
          }),
          response: z.unknown(),
          name: 'send',
          action: { risk: 'high' },
          description:
            'A test stand-in that keeps what it is asked to send, or fails as a provider that is down does.',
          carries: ['content', 'contact'],
          closedBecause: 'A test stand-in',
        }),
        async ({ body }) => {
          if (provider.down) throw new Error('The email provider is down');
          if (provider.refuse) {
            throw new AppError({
              code: 'bad_request',
              status: provider.refuse as 400,
              messageKey: 'channels.errors.paused',
            });
          }
          out.sent.push({
            to: body.to,
            lineId: body.lineId,
            body: body.body,
            personId: body.personId,
            unsubscribe: body.unsubscribe,
          });
          return { message: { id: uuidv7(), status: 'sent' } };
        },
      ),
    ],
  });
const channels = channelsWith(true);

/** A stand-in for `reach` with a ledger: the balance, and holds that are taken from or given back. */
const bank = {
  balance: 100,
  holds: new Map<string, number>(),
  settled: [] as number[],
  /** The settle call is held for a person. */
  waiting: false,
};
const available = () => bank.balance - [...bank.holds.values()].reduce((sum, one) => sum + one, 0);
const reach = defineExtension({
  key: 'reach',
  description: 'A stand-in for the reach package: a balance with holds that are settled.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['reach.get_balance', 'reach.reserve_balance', 'reach.settle_balance'],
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
      async () => ({ balanceCents: available(), freeLeft: null }),
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/reach/balance/reserve',
        body: z.object({ cents: z.number(), reference: z.string() }).passthrough(),
        response: z.unknown(),
        name: 'reserve_balance',
        action: { risk: 'low' },
        description: 'A stand-in for the reach package: a hold on the balance.',
        closedBecause: 'A test double',
      }),
      async ({ body }) => {
        if (body.cents > available()) {
          return {
            status: 'short',
            balanceCents: available(),
            neededCents: body.cents - available(),
          };
        }
        bank.holds.set(body.reference, body.cents);
        return {
          status: 'reserved',
          reservationId: body.reference,
          heldCents: body.cents,
          balanceCents: available(),
        };
      },
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/reach/balance/settle',
        body: z.object({ reservationId: z.string(), cents: z.number() }),
        response: z.unknown(),
        name: 'settle_balance',
        action: { risk: 'low' },
        description: 'A stand-in for the reach package: take from a hold and give back the rest.',
        closedBecause: 'A test double',
      }),
      async ({ body }) => {
        // A call a rule holds for a person answers `waiting` instead of running.
        if (bank.waiting) return { waiting: { itemId: 'item-1', displayId: 'A-1' } };
        const held = bank.holds.get(body.reservationId) ?? 0;
        const drawn = Math.min(body.cents, held);
        bank.holds.delete(body.reservationId);
        bank.balance -= drawn;
        bank.settled.push(drawn);
        return { drawnCents: drawn, balanceCents: available() };
      },
    ),
  ],
});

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

interface View {
  update: { id: string; status: string; when: string };
  copies: Record<'scheduled' | 'retrying' | 'sent' | 'skipped' | 'failed' | 'undone', number>;
}

/** The zone where it is this hour of the day right now, so a test never lands in anyone's quiet hours. */
function zoneAt(hourNow: number): string {
  const offset0 = (hourNow - new Date().getUTCHours() + 24) % 24;
  const offset = offset0 > 12 ? offset0 - 24 : offset0;
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}

describe('schedule, send and undo', () => {
  let t: TestApp;
  let alone: TestApp;
  let bare: TestApp;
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
    // A `channels` that lists lines but cannot send, without reach: what sends is not there.
    bare = await createProductTestApp({
      product: product(withoutReach),
      modules: [
        ...buffcoreModules(product(withoutReach), { ai }),
        contacts,
        channelsWith(false),
        flows,
      ],
    });
    (bare.app.env as { APE_APP_URL: string }).APE_APP_URL = APP;
  });
  afterAll(async () => {
    await t?.close();
    await alone?.close();
    await bare?.close();
  });

  type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const call = (app: TestApp, method: Method, url: string, payload?: object, who = member) =>
    app.server.inject({
      method,
      url,
      headers: actAs(who),
      ...(payload ? { payload } : {}),
    });
  const ok = async <T>(app: TestApp, method: Method, url: string, payload?: object) => {
    const res = await call(app, method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as T;
  };
  const start = async (app: TestApp = t) =>
    (
      await ok<View>(app, 'POST', '/v1/ext/flows/updates', {
        intent: 'Tell my beta users the CSV export is live.',
      })
    ).update.id;
  const view = (id: string, app: TestApp = t) =>
    ok<View>(app, 'GET', `/v1/ext/flows/updates/${id}`);
  const send = (id: string, app: TestApp = t) =>
    call(app, 'POST', `/v1/ext/flows/updates/${id}/send`, {});
  const undo = (id: string, app: TestApp = t) =>
    call(app, 'POST', `/v1/ext/flows/updates/${id}/undo`, {});
  const release = (id: string, app: TestApp = t) =>
    call(app, 'POST', `/v1/ext/flows/updates/${id}/release`, {});
  const copies = (id: string, app: TestApp = t) =>
    app.app.orm.em
      .fork()
      .find(UpdateDeliveryEntity, { updateId: id }, { orderBy: { createdAt: 'asc' } });

  /** Their time comes: move the waiting runs to now, then run the worker. */
  const timeComes = async (app: TestApp = t) => {
    await app.app.orm.em
      .fork()
      .execute(
        `update buffcore_jobs set run_at = now() where name = 'flows.run' and state = 'waiting'`,
      );
    await drainJobs(app.app);
  };

  let n = 0;
  /** A beta user who agreed to email and to product updates, in a zone where it is noon right now. */
  async function person(app: TestApp = t, zone = zoneAt(12), agreed = true) {
    n += 1;
    const made = await ok<{ person: { id: string } }>(app, 'POST', '/v1/ext/contacts/people', {
      name: `Sender ${n}`,
      email: `send${n}.${uuidv7().slice(-6)}@example.com`,
      tags: ['beta user'],
      zone,
    });
    if (agreed) {
      for (const extra of [{}, { topic: 'updates' }]) {
        await ok(app, 'POST', `/v1/ext/contacts/people/${made.person.id}/consent`, {
          channel: 'email',
          state: 'agreed',
          source: 'owner',
          evidence: 'beta-users.csv',
          ...extra,
        });
      }
    }
    return made.person.id;
  }

  /** A person who leaves her beta users (the tag the audience is made of), so later tests are about the same five. */
  const leave = (id: string) =>
    ok(t, 'DELETE', `/v1/ext/contacts/people/${id}/tags/${encodeURIComponent('beta user')}`);

  beforeEach(async () => {
    for (const app of [t, alone, bare]) {
      const em = app.app.orm.em.fork();
      await em.nativeDelete(UpdateDeliveryEntity, {});
      await em.nativeDelete(UpdateAudienceEntity, {});
      await em.nativeDelete(UpdateEntity, {});
      await em.nativeDelete(RunStepEntity, {});
      await em.nativeDelete(RunEntity, {});
      await em.nativeDelete(StepEntity, {});
      await em.nativeDelete(FlowEntity, {});
      await em.nativeDelete(GateDecisionEntity, {});
      await em.execute(`delete from buffcore_jobs where name like 'flows.%'`);
      await call(app, 'PUT', '/v1/ext/flows/postal-address', {
        address: '12 Rue de Rivoli\nParis',
      });
    }
    out.sent.length = 0;
    provider.down = false;
    provider.refuse = 0;
    lines.other = 'active';
    bank.balance = 100;
    bank.holds.clear();
    bank.settled.length = 0;
    bank.waiting = false;
  });

  // Her people are made once; every test is about what happens to them.
  const ids: string[] = [];
  beforeAll(async () => {
    for (let k = 0; k < 4; k += 1) ids.push(await person());
    // One an hour behind the others, so its 10 am tomorrow is not theirs (and it is never night for any of them).
    ids.push(await person(t, zoneAt(11)));
    // One more who never answered: a sixth of them, under the quarter that stops an update.
    await person(t, zoneAt(12), false);
  });

  describe('Send tomorrow', () => {
    it('holds the whole cost, and puts a copy and a run on each person at their own 10 am', async () => {
      const id = await start();
      const sent = await send(id);
      expect(sent.statusCode, sent.body).toBe(200);
      const answer = sent.json() as View;
      expect(answer.update.status).toBe('scheduled');
      expect(answer.copies).toMatchObject({ scheduled: 5, sent: 0 });
      // Five emails at 0.012 of a cent are at most one cent, held once for all of them.
      expect([...bank.holds.values()]).toEqual([1]);
      const rows = await copies(id);
      expect(rows).toHaveLength(5);
      for (const row of rows) {
        expect(row.status).toBe('scheduled');
        expect(row.lineId).toBe(HELLO);
        expect(row.scheduledAt.getTime()).toBeGreaterThan(Date.now());
      }
      // The one an hour behind has its own 10 am: each person's own clock.
      expect(new Set(rows.map((row) => row.scheduledAt.getTime())).size).toBeGreaterThan(1);
      // Nothing has gone: it waits for their time.
      await drainJobs(t.app);
      expect(out.sent).toHaveLength(0);
      const flows_ = await t.app.orm.em.fork().find(FlowEntity, { source: 'update' });
      expect(flows_.map((one) => one.state)).toEqual(['on']);
    });

    it('sends to each person once, at their time, on her line, with their own link, then settles and says sent', async () => {
      const id = await start();
      await send(id);
      await timeComes();
      expect(out.sent).toHaveLength(5);
      expect(new Set(out.sent.map((one) => one.lineId))).toEqual(new Set([HELLO]));
      expect(new Set(out.sent.map((one) => one.to)).size).toBe(5);
      for (const one of out.sent) {
        // The words, her signature and postal address, and the person's own link at the foot.
        expect(one.body).toContain('CSV export');
        expect(one.body).toContain('12 Rue de Rivoli');
        expect(one.body).toMatch(new RegExp(`${APP}/\\S+`));
        // And the mailbox's own button (C-139): the API's one-click address, off Product updates.
        expect(one.unsubscribe).toMatch(
          new RegExp(
            `^${t.app.env.APE_API_URL.replace(/\/$/, '')}/v1/ext/contacts/pages/[^/]+/unsubscribe\\?topic=updates$`,
          ),
        );
      }
      // Each person's link is their own.
      expect(
        new Set(out.sent.map((one) => /https:\/\/app\.example\.test\/\S+/.exec(one.body)?.[0]))
          .size,
      ).toBe(5);
      const done = await view(id);
      expect(done.update.status).toBe('sent');
      expect(done.copies).toMatchObject({ sent: 5, scheduled: 0 });
      // Settled once: five emails are a fraction of a cent, so nothing is taken and the hold is given back.
      expect(bank.holds.size).toBe(0);
      expect(bank.settled).toEqual([0]);
      const rows = await copies(id);
      expect(rows.every((row) => row.status === 'sent' && row.messageId && row.cost === 12)).toBe(
        true,
      );
    });

    it('does not let a second tap schedule it again once it is out', async () => {
      const id = await start();
      await send(id);
      expect((await send(id)).statusCode).toBe(409);
      expect(await copies(id)).toHaveLength(5);
      await timeComes();
      expect((await send(id)).statusCode).toBe(409);
      expect(out.sent).toHaveLength(5);
    });

    it('never sends a person their copy twice when the worker runs a step again', async () => {
      const id = await start();
      await send(id);
      await timeComes();
      expect(out.sent).toHaveLength(5);
      // A retry that finds the run where it was: the copy is kept as sent, so the step ends and sends nothing.
      const em = t.app.orm.em.fork();
      const run = await em.findOneOrFail(RunEntity, { subjectId: ids[0] as string });
      Object.assign(run, { state: 'running', position: 0, endedAt: null });
      await em.nativeDelete(RunStepEntity, { runId: run.id });
      await em.flush();
      await advance(
        { ...t.app.ctx({ actor: member, locale: 'en' }), em, extension: 'flows' } as never,
        { run: run.id, position: 0, why: 'start' },
      ).catch(() => undefined);
      expect(out.sent).toHaveLength(5);
      // And the table itself refuses a second row for a person and an update.
      await expect(
        t.app.orm.em.fork().insert(UpdateDeliveryEntity, {
          id: uuidv7(),
          accountId: member.accountIds?.[0] as string,
          updateId: id,
          contactId: ids[0] as string,
          lineId: HELLO,
          channel: 'email',
          scheduledAt: new Date(),
          status: 'scheduled',
          cost: 0,
          attempts: 0,
          createdAt: new Date(),
        } as never),
      ).rejects.toThrow();
    });

    it('goes from the line she chose on the update, never another', async () => {
      const id = await start();
      await ok(t, 'PUT', `/v1/ext/flows/updates/${id}`, { lineId: OTHER });
      await send(id);
      await timeComes();
      expect(new Set(out.sent.map((one) => one.lineId))).toEqual(new Set([OTHER]));
    });

    it('skips a person when her line has been paused by the time it goes, and sends nothing from another line', async () => {
      const id = await start();
      await ok(t, 'PUT', `/v1/ext/flows/updates/${id}`, { lineId: OTHER });
      await send(id);
      lines.other = 'paused';
      await timeComes();
      expect(out.sent).toHaveLength(0);
      expect((await view(id)).copies.skipped).toBe(5);
    });

    it('waits for the morning where it is night for a person, and still sends it to them', async () => {
      const night = await person(t, zoneAt(23));
      const id = await start();
      await send(id);
      await timeComes();
      expect(out.sent.some((one) => one.personId === night)).toBe(false);
      const rows = await copies(id);
      const waiting = rows.find((row) => row.contactId === night);
      expect(waiting?.status).toBe('scheduled');
      expect(waiting?.scheduledAt.getTime()).toBeGreaterThan(Date.now());
      expect(out.sent).toHaveLength(5);
      // The update is not finished while one is still waiting for their morning.
      expect((await view(id)).update.status).toBe('sending');
      await leave(night);
    });
  });

  describe('Send now', () => {
    it('goes at once to everyone, each still checked for their own night', async () => {
      const id = await start();
      await ok(t, 'PUT', `/v1/ext/flows/updates/${id}`, { when: 'now' });
      const answer = (await (await send(id)).json()) as View;
      expect(answer.update.status).toBe('scheduled');
      await drainJobs(t.app);
      expect(out.sent).toHaveLength(5);
      expect((await view(id)).update.status).toBe('sent');
    });
  });

  describe('Undo', () => {
    it('stops everyone it has not reached, gives the held money back, and ends their runs without sending', async () => {
      const id = await start();
      await send(id);
      expect(bank.holds.size).toBe(1);
      const undone = (await (await undo(id)).json()) as View;
      expect(undone.update.status).toBe('undone');
      expect(undone.copies).toMatchObject({ undone: 5, scheduled: 0 });
      expect(bank.holds.size).toBe(0);
      expect(bank.balance).toBe(100);
      const flows_ = await t.app.orm.em.fork().find(FlowEntity, { source: 'update' });
      expect(flows_.map((one) => one.state)).toEqual(['draft']);
      // Their time comes, and nothing goes.
      await timeComes();
      expect(out.sent).toHaveLength(0);
    });

    it('can be sent again after an undo, as a new round: each person gets it once, and only then', async () => {
      const id = await start();
      await send(id);
      await undo(id);
      await ok(t, 'PUT', `/v1/ext/flows/updates/${id}`, {
        subject: 'The CSV export is live, really',
      });
      const again = (await (await send(id)).json()) as View;
      expect(again.update.status).toBe('scheduled');
      expect(bank.holds.size).toBe(1);
      await timeComes();
      // The first round's runs ended without sending; the second's sent: five emails, not ten.
      expect(out.sent).toHaveLength(5);
      expect((await view(id)).update.status).toBe('sent');
    });

    it('keeps what it has already reached charged and stops the rest', async () => {
      const id = await start();
      await send(id);
      // Two of them have it: finish theirs, then undo before the others' time.
      const em = t.app.orm.em.fork();
      const rows = await em.find(
        UpdateDeliveryEntity,
        { updateId: id },
        { orderBy: { createdAt: 'asc' } },
      );
      await em.nativeUpdate(
        UpdateDeliveryEntity,
        { id: { $in: rows.slice(0, 2).map((row) => row.id) } },
        { status: 'sent' },
      );
      const undone = (await (await undo(id)).json()) as View;
      expect(undone.copies).toMatchObject({ sent: 2, undone: 3 });
      expect(bank.holds.size).toBe(0);
      // Sending it again leaves those two alone: they are never sent a second copy.
      await send(id);
      await timeComes();
      expect(out.sent).toHaveLength(3);
    });

    it('is refused for a draft and for an update that has already gone to everyone', async () => {
      const id = await start();
      expect((await undo(id)).statusCode).toBe(409);
      await send(id);
      await timeComes();
      expect((await undo(id)).statusCode).toBe(409);
      expect(out.sent).toHaveLength(5);
    });
  });

  describe('when the provider is down', () => {
    it('waits and tries again, says so, and sends each person exactly once when it comes back', async () => {
      const id = await start();
      await send(id);
      provider.down = true;
      await timeComes();
      expect(out.sent).toHaveLength(0);
      const down = await view(id);
      expect(down.update.status).toBe('retrying');
      expect(down.copies).toMatchObject({ retrying: 5 });
      // The money is still held, not taken; and a failed try left no half-written record.
      expect(bank.holds.size).toBe(1);
      const rows = await copies(id);
      expect(
        rows.every((row) => row.attempts === 1 && row.scheduledAt.getTime() > Date.now()),
      ).toBe(true);
      // Back up: their next try comes, and every copy goes once.
      provider.down = false;
      await timeComes();
      expect(out.sent).toHaveLength(5);
      expect(new Set(out.sent.map((one) => one.to)).size).toBe(5);
      expect((await view(id)).update.status).toBe('sent');
    });

    it('can still be undone while it is trying again', async () => {
      const id = await start();
      await send(id);
      provider.down = true;
      await timeComes();
      expect((await undo(id)).statusCode).toBe(200);
      provider.down = false;
      await timeComes();
      expect(out.sent).toHaveLength(0);
      expect(bank.holds.size).toBe(0);
    });

    it('stops trying after a day, and says so on each person', async () => {
      const id = await start();
      await send(id);
      provider.down = true;
      await timeComes();
      const em = t.app.orm.em.fork();
      await em.nativeUpdate(
        UpdateDeliveryEntity,
        { updateId: id },
        { firstFailedAt: new Date(Date.now() - 25 * 3_600_000) },
      );
      await timeComes();
      const rows = await copies(id);
      expect(rows.every((row) => row.status === 'failed')).toBe(true);
      const steps = await em.find(RunStepEntity, { reason: 'gaveUp' });
      expect(steps).toHaveLength(5);
      expect(out.sent).toHaveLength(0);
      // Nothing went, so everything held is given back.
      expect(bank.holds.size).toBe(0);
      expect(bank.balance).toBe(100);
    });
  });

  describe('what changes between approving it and its time', () => {
    it('skips a person who has no address then, or who is gone, and sends to the rest', async () => {
      // Two more of her people, who are gone from her list by the time it goes.
      const first = await person();
      const second = await person();
      const id = await start();
      await send(id);
      const em = t.app.orm.em.fork();
      await em.execute(`delete from contacts_address where contact_id = ?`, [first]);
      await em.execute(`delete from contacts_contact where id = ?`, [second]);
      await timeComes();
      expect(out.sent).toHaveLength(5);
      const rows = await copies(id);
      expect(rows.filter((row) => row.status === 'skipped')).toHaveLength(2);
      const reasons = (await em.find(RunStepEntity, { result: 'skipped' })).map(
        (one) => one.reason,
      );
      expect(reasons.sort()).toEqual(['noAddress', 'noPerson']);
      expect((await view(id)).update.status).toBe('sent');
      await leave(first);
    });

    it('skips a person who stopped it in the meantime, and says why', async () => {
      const stopper = await person();
      const id = await start();
      await send(id);
      await ok(t, 'POST', `/v1/ext/contacts/people/${stopper}/consent`, {
        channel: 'email',
        state: 'stopped',
        source: 'owner',
        evidence: 'wrote back',
      });
      await timeComes();
      expect(out.sent.some((one) => one.personId === stopper)).toBe(false);
      expect(out.sent).toHaveLength(5);
      const steps = await t.app.orm.em.fork().find(RunStepEntity, { reason: 'gateSkipped' });
      expect(steps).toHaveLength(1);
      await leave(stopper);
    });

    it('holds a person it cannot send to without waiting for them, when the postal address was taken away', async () => {
      const id = await start();
      await send(id);
      await t.app.orm.em.fork().nativeDelete(PostalAddressEntity, {});
      await timeComes();
      expect(out.sent).toHaveLength(0);
      expect((await view(id)).copies.skipped).toBe(5);
      const held = await t.app.orm.em.fork().find(RunStepEntity, { reason: 'gateHeld' });
      expect(held).toHaveLength(5);
      // Nobody got it, so everything held is given back.
      expect(bank.holds.size).toBe(0);
    });

    it('skips for good a person its provider refuses, without trying again', async () => {
      const id = await start();
      await send(id);
      provider.refuse = 400;
      await timeComes();
      expect(out.sent).toHaveLength(0);
      expect((await view(id)).copies.skipped).toBe(5);
      provider.refuse = 401;
      const again = await start();
      await send(again);
      await timeComes();
      const reasons = (await t.app.orm.em.fork().find(RunStepEntity, { result: 'skipped' })).map(
        (one) => one.reason,
      );
      expect(reasons).toContain('noAccess');
    });

    it('skips a person when what sends is not there, and says which package', async () => {
      const mine = await person(bare);
      const id = await start(bare);
      await send(id, bare);
      await timeComes(bare);
      expect(out.sent.some((one) => one.personId === mine)).toBe(false);
      const steps = await bare.app.orm.em.fork().find(RunStepEntity, { reason: 'missing' });
      expect(steps).toHaveLength(1);
      expect((await view(id, bare)).copies.skipped).toBe(1);
    });
  });

  describe('where it stands on the card', () => {
    it('says what was taken once it is sent, and nothing is short while it is scheduled', async () => {
      const id = await start();
      await send(id);
      const scheduled = await ok<{ cost: { shortCents: number } }>(
        t,
        'GET',
        `/v1/ext/flows/updates/${id}/card`,
      );
      expect(scheduled.cost.shortCents).toBe(0);
      await timeComes();
      // What the settlement took, as the gate kept it (a few emails are a fraction of a cent, so none).
      const done = await ok<{ cost: { atMostCents: number; shortCents: number } }>(
        t,
        'GET',
        `/v1/ext/flows/updates/${id}/card`,
      );
      expect(done.cost).toMatchObject({ atMostCents: 0, shortCents: 0 });
      const listed = await ok<{ updates: { id: string; status: string }[] }>(
        t,
        'GET',
        '/v1/ext/flows/updates',
      );
      expect(listed.updates.find((one) => one.id === id)?.status).toBe('sent');
    });

    it('keeps each copy in her export and deletes it with the account', async () => {
      const id = await start();
      await send(id);
      await timeComes();
      const em = t.app.orm.em.fork();
      const accountId = member.accountIds?.[0] as string;
      const exported = (await exportFlows({ em } as never, { accountId } as never))
        .json as unknown as Record<string, { updateId: string; status: string; cost: number }[]>;
      const mine = exported['flows/update-deliveries.json']?.filter((one) => one.updateId === id);
      expect(mine).toHaveLength(5);
      expect(mine?.every((one) => one.status === 'sent' && one.cost === 12)).toBe(true);
      await deleteFlows({ em } as never, { accountId } as never);
      await em.flush();
      expect(await em.count(UpdateDeliveryEntity, { accountId })).toBe(0);
    });
  });

  describe('held for balance', () => {
    it('holds the whole update when the balance is short: nothing is scheduled, sent or taken', async () => {
      bank.balance = 0;
      const id = await start();
      const answer = (await (await send(id)).json()) as View;
      expect(answer.update.status).toBe('held');
      expect(answer.copies).toMatchObject({ scheduled: 0, sent: 0 });
      expect(await copies(id)).toHaveLength(0);
      expect(bank.holds.size).toBe(0);
      await timeComes();
      expect(out.sent).toHaveLength(0);
    });

    it('goes only after a top-up and one tap, and not before', async () => {
      bank.balance = 0;
      const id = await start();
      await send(id);
      // Still short: the tap is refused and it stays held.
      const refused = await release(id);
      expect(refused.statusCode).toBe(409);
      expect((await view(id)).update.status).toBe('held');
      bank.balance = 100;
      // The top-up alone sends nothing: it waits for her tap.
      await drainJobs(t.app);
      expect(out.sent).toHaveLength(0);
      const released = (await (await release(id)).json()) as View;
      expect(released.update.status).toBe('scheduled');
      await drainJobs(t.app);
      expect(out.sent).toHaveLength(5);
      expect((await view(id)).update.status).toBe('sent');
    });

    it('is refused to release when it is not held, and can be undone while held', async () => {
      const id = await start();
      expect((await release(id)).statusCode).toBe(409);
      bank.balance = 0;
      await send(id);
      const undone = (await (await undo(id)).json()) as View;
      expect(undone.update.status).toBe('undone');
    });
  });

  describe('what blocks it', () => {
    it('sends nothing and holds nothing when the postal address is missing', async () => {
      const id = await start();
      await t.app.orm.em.fork().nativeDelete(PostalAddressEntity, {});
      expect((await send(id)).statusCode).toBe(409);
      expect(bank.holds.size).toBe(0);
      expect(await copies(id)).toHaveLength(0);
    });

    it('sends nothing when too many of her people never agreed', async () => {
      const silent: string[] = [];
      for (let k = 0; k < 4; k += 1) silent.push(await person(t, zoneAt(12), false));
      const id = await start();
      expect((await send(id)).statusCode).toBe(409);
      expect(out.sent).toHaveLength(0);
      // Nothing was held, and it is still a draft she can change.
      expect(bank.holds.size).toBe(0);
      await ok(t, 'PUT', `/v1/ext/flows/updates/${id}`, { subject: 'Still a draft' });
      for (const one of silent) await leave(one);
    });

    it('sends nothing when the line it goes from is gone or not on', async () => {
      const id = await start();
      await ok(t, 'PUT', `/v1/ext/flows/updates/${id}`, { lineId: OTHER });
      lines.other = 'paused';
      expect((await send(id)).statusCode).toBe(409);
      // An update with no line at all (the workspace had none when it was started) is the same.
      await t.app.orm.em
        .fork()
        .execute(`update flows_update set line_id = null where id = ?`, [id]);
      expect((await send(id)).statusCode).toBe(409);
      expect(bank.holds.size).toBe(0);
      expect(await copies(id)).toHaveLength(0);
    });

    it('sends nothing more when everyone already has it, after an undo', async () => {
      const id = await start();
      await send(id);
      await t.app.orm.em
        .fork()
        .nativeUpdate(UpdateDeliveryEntity, { updateId: id }, { status: 'sent' });
      await undo(id);
      expect((await send(id)).statusCode).toBe(409);
      expect(bank.holds.size).toBe(0);
    });

    it('cannot be changed while it is scheduled: Undo first', async () => {
      const id = await start();
      await send(id);
      const changed = await call(t, 'PUT', `/v1/ext/flows/updates/${id}`, { subject: 'Not now' });
      expect(changed.statusCode).toBe(409);
    });
  });

  describe("the workspace's own", () => {
    it('answers 404 to another workspace for send, undo and release', async () => {
      const id = await start();
      const stranger = { kind: 'member', id: uuidv7(), accountIds: [uuidv7()] } as typeof member;
      // Another workspace's Owner, a real member of a workspace of their own.
      await seedStranger(t, stranger);
      for (const action of ['send', 'undo', 'release']) {
        const res = await call(t, 'POST', `/v1/ext/flows/updates/${id}/${action}`, {}, stranger);
        expect(res.statusCode, action).toBe(404);
      }
      expect((await view(id)).update.status).toBe('draft');
    });
  });

  describe('without reach', () => {
    it('sends without metering, and says sent', async () => {
      const mine = await person(alone);
      const id = await start(alone);
      const answer = (await (await send(id, alone)).json()) as View;
      expect(answer.update.status).toBe('scheduled');
      await timeComes(alone);
      expect(out.sent.some((one) => one.personId === mine)).toBe(true);
      expect((await view(id, alone)).update.status).toBe('sent');
    });
  });

  describe('closing it', () => {
    it('says sent only once the balance has settled, and settles again when it can', async () => {
      const id = await start();
      await send(id);
      // The balance would not answer (a call held for a person): the money is not settled, so it is not sent yet.
      bank.waiting = true;
      // The job that closes it fails, and waits to try again.
      await expect(timeComes()).rejects.toThrow('would not settle');
      expect(out.sent).toHaveLength(5);
      expect((await view(id)).update.status).toBe('scheduled');
      expect(bank.holds.size).toBe(1);
      bank.waiting = false;
      await t.app.orm.em
        .fork()
        .execute(`update buffcore_jobs set run_at = now() where name = 'flows.update_finish'`);
      await drainJobs(t.app);
      expect((await view(id)).update.status).toBe('sent');
      expect(bank.holds.size).toBe(0);
    });

    it('does nothing for an update that is not there', async () => {
      const em = t.app.orm.em.fork();
      await finish({ em } as never, { update: uuidv7() });
      expect(await em.count(UpdateEntity, {})).toBe(0);
    });
  });

  describe('the time', () => {
    it("is the person's own next 10 am where tomorrow has already begun for them", () => {
      // 11 pm in UTC on the 20th: it is already the 21st at noon on the far side of the date line, and 10 am there
      // that day has gone by, so their ten is the next one: never in the past, never another hour.
      const now = new Date('2026-11-20T23:00:00Z');
      const at = sendTimeOf('Pacific/Kiritimati', tomorrowOf(now), now);
      expect(at.toISOString()).toBe('2026-11-21T20:00:00.000Z');
      expect(sendTimeOf('Europe/London', tomorrowOf(now), now).toISOString()).toBe(
        '2026-11-21T10:00:00.000Z',
      );
    });
  });

  describe('the migration', () => {
    it('takes the table down and brings it up again', async () => {
      const em = t.app.orm.em.fork();
      await em.nativeDelete(UpdateDeliveryEntity, {});
      await em.execute(updateDelivery.down);
      const gone = await em.execute<{ n: number }[]>(
        `select count(*)::int as n from information_schema.tables where table_name = 'flows_update_delivery'`,
      );
      expect(gone[0]?.n).toBe(0);
      await em.execute(updateDelivery.up);
      const back = await em.execute<{ n: number }[]>(
        `select count(*)::int as n from information_schema.tables where table_name = 'flows_update_delivery'`,
      );
      expect(back[0]?.n).toBe(1);
    });
  });
});

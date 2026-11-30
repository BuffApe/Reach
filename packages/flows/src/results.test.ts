// @vitest-environment node
// Results and pause on bounces (C-016), against a real `contacts` and a stand-in for `channels` that keeps the messages
// it is asked to send and lets a test say what a provider reported about them. The results of a sent update are rolled
// up from those messages; more bounces or spam marks than the workspace's threshold pause sending for the whole
// workspace (updates and marketing flows wait, receipts still go), and Resume lifts it. No live sends, made-up people.
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { AuditLog } from '@buffcore/modules/audit';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { GateDecisionEntity } from './entity.ts';
import { FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import updateResults from './migrations/0012-update-results.ts';
import reachPause from './migrations/0015-reach-pause.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import { SendPauseEntity, UpdateResultEntity } from './results-entity.ts';
import flows from './server.ts';
import { seedStranger } from './test/members.ts';
import { UpdateAudienceEntity, UpdateEntity } from './update-entity.ts';
import { PAUSE_MIN_SENT } from './update-vocabulary.ts';

const HELLO = '01928c6e-0000-7000-8000-0000000000a1';
const APP = 'https://app.example.test';
const LINK = 'https://example.com/u/abc123';

interface Kept {
  id: string;
  lineId: string;
  direction: 'in' | 'out';
  peer: string;
  status: string;
  createdAt: string;
  personId?: string;
}
/** What the stand-in `channels` holds: every message sent or come in, and whatever a provider said of each. */
const mail = { all: [] as Kept[], sent: [] as { to: string; body: string }[] };
/** A page of `list_messages` asked for: the stand-in counts how often `channels` was asked. */
const asked = { pages: 0 };
const said = (id: string, status: string) => {
  const one = mail.all.find((m) => m.id === id);
  if (one) one.status = status;
};

const channels = defineExtension({
  key: 'channels',
  description: 'A stand-in for the sending part: one email line, and the messages it keeps.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.send', 'channels.list_messages'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/lines',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.unknown(),
        name: 'list_lines',
        description: 'A test stand-in that lists the one line.',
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
        }),
        response: z.unknown(),
        name: 'send',
        action: { risk: 'high' },
        description: 'A test stand-in that keeps what it is asked to send.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        const id = uuidv7();
        mail.sent.push({ to: body.to, body: body.body });
        mail.all.push({
          id,
          lineId: body.lineId,
          direction: 'out',
          peer: body.to,
          status: 'sent',
          createdAt: new Date().toISOString(),
          ...(body.personId ? { personId: body.personId } : {}),
        });
        return { message: { id, status: 'sent' } };
      },
    ),
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/messages',
        query: z.object({
          lineId: zId.optional(),
          direction: z.enum(['in', 'out']).optional(),
          limit: z.coerce.number().default(25),
          cursor: z.string().optional(),
        }),
        response: z.unknown(),
        name: 'list_messages',
        description: 'A test stand-in that pages the messages it keeps, newest first.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ query }) => {
        asked.pages += 1;
        const found = mail.all
          .filter((m) => (query.direction ? m.direction === query.direction : true))
          .filter((m) => (query.lineId ? m.lineId === query.lineId : true))
          .filter((m) => (query.cursor ? m.id < query.cursor : true))
          .sort((a, b) => (a.id < b.id ? 1 : -1));
        const items = found.slice(0, query.limit);
        return {
          items,
          nextCursor: found.length > items.length ? (items.at(-1)?.id ?? null) : null,
        };
      },
    ),
  ],
});

/** The address the host sets for Reach's support (C-130); a stand-in `reach` says it, as the real one does. */
const SUPPORT = 'support@buffape.com';
/** The pushes the stand-in `conversations` was asked to send to a workspace's owner when Reach's team paused it. */
const pushes: { accountId: string; ref: string }[] = [];

const reach = defineExtension({
  key: 'reach',
  description: 'A stand-in for Reach: where a workspace writes to its team, as the host sets it.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['reach.get_support'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/reach/support',
        response: z.object({ email: z.string() }),
        name: 'get_support',
        description: 'A test stand-in that says the support address.',
        closedBecause: 'A test stand-in',
      }),
      async () => ({ email: SUPPORT }),
    ),
  ],
});

const conversations = defineExtension({
  key: 'conversations',
  description:
    'A stand-in for the team inbox: it keeps the pushes it is asked to send to an owner.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['conversations.alert_paused_by_reach'],
  routes: [
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/conversations/admin/alert-paused-by-reach',
        body: z.object({ accountId: zId, ref: z.string() }),
        response: z.object({ ok: z.literal(true), told: z.number() }),
        roles: ['owner'],
        name: 'alert_paused_by_reach',
        action: { risk: 'low' },
        description: 'A test stand-in that keeps the push it is asked for.',
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        pushes.push(body);
        return { ok: true as const, told: 1 };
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
  conversations: { package: 'conversations-extension', reads: [], hosts: [] },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
};
const product = () =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys', 'ai'],
    extensions: grant,
  });

/** The zone where it is this hour of the day right now, so a test never lands in anyone's quiet hours. */
function zoneAt(hourNow: number): string {
  const offset0 = (hourNow - new Date().getUTCHours() + 24) % 24;
  const offset = offset0 > 12 ? offset0 - 24 : offset0;
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}

interface Results {
  subject: string;
  sent: number;
  sentAt: string | null;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  replied: number;
  updatedAt: string | null;
  paused: null | {
    updateId: string;
    sent: number;
    bounced: number;
    complained: number;
    stopped: number;
    flows: string[];
    rule: { bouncedN: number; bouncedPer: number; complaintsN: number; complaintsPer: number };
    waiting: null | { subject: string; updates: number; people: number; atMostCents: number };
  };
}
type Tile = {
  tile: null | { kind: 'paused' | 'gaveUp'; updateId: string } | { kind: 'paused-by-reach' };
};

describe('results and pause on bounces', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product: product(),
      modules: [
        ...buffcoreModules(product(), { ai }),
        contacts,
        channels,
        reach,
        conversations,
        flows,
      ],
    });
    (t.app.env as { APE_APP_URL: string }).APE_APP_URL = APP;
    // Another workspace's Owner, a real member of a workspace of their own.
    await seedStranger(t, stranger);
  });
  afterAll(async () => {
    await t?.close();
  });

  const stranger = { kind: 'member', id: uuidv7(), accountIds: [uuidv7()] } as typeof member;
  type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
  const call = (method: Method, url: string, payload?: object, who = member) =>
    t.server.inject({ method, url, headers: actAs(who), ...(payload ? { payload } : {}) });
  const ok = async <T>(method: Method, url: string, payload?: object) => {
    const res = await call(method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as T;
  };
  const em = () => t.app.orm.em.fork();
  const results = (id: string) => ok<Results>('GET', `/v1/ext/flows/updates/${id}/results`);
  const tile = () => ok<Tile>('GET', '/v1/ext/flows/home-tile');
  const sending = () =>
    ok<{ updates: unknown[]; paused: { updateId: string } | null }>('GET', '/v1/ext/flows/updates');
  /** The numbers are a few minutes old: the next read goes to `channels` again. */
  const age = () =>
    em().execute(`update flows_update_result set updated_at = now() - interval '1 hour'`);

  let n = 0;
  /** The people a test made: each leaves her beta users (the tag the audience is made of) before the next test. */
  const kept: string[] = [];
  async function person(agreed = true) {
    n += 1;
    const made = await ok<{ person: { id: string } }>('POST', '/v1/ext/contacts/people', {
      name: `Reader ${n}`,
      email: `read${n}.${uuidv7().slice(-6)}@example.com`,
      tags: ['beta user'],
      zone: zoneAt(12),
    });
    if (agreed) {
      for (const extra of [{}, { topic: 'updates' }]) {
        await ok('POST', `/v1/ext/contacts/people/${made.person.id}/consent`, {
          channel: 'email',
          state: 'agreed',
          source: 'owner',
          evidence: 'beta-users.csv',
          ...extra,
        });
      }
    }
    kept.push(made.person.id);
    return { id: made.person.id, email: `read${n}` };
  }
  const start = async () =>
    (
      await ok<{ update: { id: string } }>('POST', '/v1/ext/flows/updates', {
        intent: 'Tell my beta users the CSV export is live.',
      })
    ).update.id;
  const sendNow = async (id: string) => {
    await ok('PUT', `/v1/ext/flows/updates/${id}`, { when: 'now' });
    const res = await call('POST', `/v1/ext/flows/updates/${id}/send`, {});
    expect(res.statusCode, res.body).toBe(200);
    await drainJobs(t.app);
  };
  const copies = (id: string) =>
    em().find(UpdateDeliveryEntity, { updateId: id }, { orderBy: { createdAt: 'asc' } });

  /**
   * An update that went out to `count` people who are not in her list, with a message for each (made up straight into
   * the tables: the rule only reads what `channels` says of each), `bad` of which bounced and `spam` marked it as spam.
   */
  async function wentOut(count: number, bad: number, spam = 0) {
    const id = await start();
    const fork = em();
    const update = await fork.findOneOrFail(UpdateEntity, { id });
    update.status = 'sent';
    update.holdRef = null;
    for (let k = 0; k < count; k += 1) {
      const messageId = uuidv7();
      mail.all.push({
        id: messageId,
        lineId: HELLO,
        direction: 'out',
        peer: `gone${k}@example.com`,
        status: k < bad ? 'bounced' : k < bad + spam ? 'complained' : 'delivered',
        createdAt: new Date().toISOString(),
      });
      fork.create(UpdateDeliveryEntity, {
        accountId: update.accountId,
        updateId: id,
        contactId: uuidv7(),
        lineId: HELLO,
        channel: 'email',
        scheduledAt: new Date(),
        status: 'sent',
        messageId,
        cost: 12,
        attempts: 0,
        firstFailedAt: null,
        outcome: null,
        replied: false,
        createdAt: new Date(),
      });
    }
    await fork.flush();
    return id;
  }

  beforeEach(async () => {
    for (const id of kept.splice(0)) {
      await ok('DELETE', `/v1/ext/contacts/people/${id}/tags/${encodeURIComponent('beta user')}`);
    }
    const fork = em();
    await fork.nativeDelete(UpdateResultEntity, {});
    await fork.nativeDelete(SendPauseEntity, {});
    await fork.nativeDelete(UpdateDeliveryEntity, {});
    await fork.nativeDelete(UpdateAudienceEntity, {});
    await fork.nativeDelete(UpdateEntity, {});
    await fork.nativeDelete(RunStepEntity, {});
    await fork.nativeDelete(RunEntity, {});
    await fork.nativeDelete(StepEntity, {});
    await fork.nativeDelete(FlowEntity, {});
    await fork.nativeDelete(GateDecisionEntity, {});
    await fork.execute(`delete from buffcore_jobs where name like 'flows.%'`);
    await call('PUT', '/v1/ext/flows/postal-address', { address: '12 Rue de Rivoli\nParis' });
    mail.all.length = 0;
    mail.sent.length = 0;
    asked.pages = 0;
    pushes.length = 0;
  });

  describe('the results', () => {
    it("roll up what channels says of the update's own emails, and replies as a count", async () => {
      const people = [await person(), await person(), await person(), await person()];
      const id = await start();
      await sendNow(id);
      const rows = await copies(id);
      expect(rows.filter((row) => row.status === 'sent')).toHaveLength(4);
      // A provider reports on three of the four emails; another email on the same line is not this update's.
      const [a, b, c] = rows.map((row) => row.messageId as string);
      said(a as string, 'delivered');
      said(b as string, 'bounced');
      said(c as string, 'opened');
      mail.all.push({
        id: uuidv7(),
        lineId: HELLO,
        direction: 'out',
        peer: 'other@example.com',
        status: 'bounced',
        createdAt: new Date().toISOString(),
      });
      // The person whose email was delivered wrote back to the line.
      const first = mail.all.find((m) => m.id === a) as Kept;
      mail.all.push({
        id: uuidv7(),
        lineId: HELLO,
        direction: 'in',
        peer: first.peer.toUpperCase(),
        status: 'received',
        createdAt: new Date().toISOString(),
      });
      const got = await results(id);
      expect(got).toMatchObject({
        sent: 4,
        delivered: 2,
        opened: 1,
        clicked: 0,
        bounced: 1,
        complained: 0,
        replied: 1,
      });
      expect(got.sentAt).not.toBeNull();
      expect(got.updatedAt).not.toBeNull();
      expect(got.paused).toBeNull();
      expect(people).toHaveLength(4);
    });

    it('count an opened or clicked email as delivered, and a click as an open', async () => {
      await person();
      const id = await start();
      await sendNow(id);
      for (const row of await copies(id)) said(row.messageId as string, 'clicked');
      expect(await results(id)).toMatchObject({ sent: 1, delivered: 1, opened: 1, clicked: 1 });
    });

    it('are read again from channels only when a few minutes old', async () => {
      await person();
      const id = await start();
      await sendNow(id);
      await results(id);
      const first = asked.pages;
      expect(first).toBeGreaterThan(0);
      await results(id);
      expect(asked.pages).toBe(first);
      await age();
      await results(id);
      expect(asked.pages).toBeGreaterThan(first);
    });

    it('are empty for a draft that has sent nothing, and ask channels for nothing', async () => {
      const draft = await start();
      expect(await results(draft)).toMatchObject({ sent: 0, sentAt: null, updatedAt: null });
      expect(asked.pages).toBe(0);
    });

    it('name the people behind a count, and count the rest', async () => {
      for (let k = 0; k < 3; k += 1) await person();
      const id = await start();
      await sendNow(id);
      const rows = await copies(id);
      for (const row of rows.slice(0, 2)) said(row.messageId as string, 'bounced');
      said(rows[2]?.messageId as string, 'complained');
      const bounced = await ok<{ total: number; people: { id: string; name: string }[] }>(
        'GET',
        `/v1/ext/flows/updates/${id}/results/people?kind=bounced`,
      );
      expect(bounced.total).toBe(2);
      expect(bounced.people.map((one) => one.id).sort()).toEqual(
        rows
          .slice(0, 2)
          .map((row) => row.contactId)
          .sort(),
      );
      expect(bounced.people.every((one) => one.name.startsWith('Reader'))).toBe(true);
      const spam = await ok<{ total: number }>(
        'GET',
        `/v1/ext/flows/updates/${id}/results/people?kind=complained`,
      );
      expect(spam.total).toBe(1);
      const replied = await ok<{ total: number }>(
        'GET',
        `/v1/ext/flows/updates/${id}/results/people?kind=replied`,
      );
      expect(replied.total).toBe(0);
    });
  });

  describe('the results, from many messages', () => {
    it('read every page of messages channels has', async () => {
      // 120 emails are two pages of a hundred: all of them are counted.
      const id = await wentOut(120, 0);
      expect(await results(id)).toMatchObject({ sent: 120, delivered: 120 });
      expect(asked.pages).toBeGreaterThanOrEqual(3);
    });

    it("leave an email channels does not know or has not reported on out of the counts, and never take back a delivery on a late 'sent'", async () => {
      const id = await wentOut(3, 0);
      const [first] = mail.all.slice(-3) as [Kept];
      // The last of the three is not in `channels` any more; the first has not been reported on yet.
      mail.all.pop();
      said(first.id, 'sent');
      expect(await results(id)).toMatchObject({ sent: 3, delivered: 1 });
      said(first.id, 'delivered');
      await age();
      expect(await results(id)).toMatchObject({ sent: 3, delivered: 2 });
      said(first.id, 'sent');
      await age();
      expect(await results(id)).toMatchObject({ delivered: 2 });
    });
  });

  describe('the pause rule', () => {
    it('pauses sending above 5 in 100 bounced, and says why', async () => {
      // 4 of 60 is 6.7 in 100: above the rule.
      const id = await wentOut(60, 4);
      const got = await results(id);
      expect(got).toMatchObject({ sent: 60, bounced: 4, delivered: 56 });
      expect(got.paused).toMatchObject({
        updateId: id,
        sent: 60,
        bounced: 4,
        complained: 0,
        stopped: 4,
        rule: { bouncedN: 5, bouncedPer: 100, complaintsN: 1, complaintsPer: 1000 },
        // Nothing she approved waits, so Resume lets only her flows go on.
        waiting: null,
      });
      expect((await sending()).paused).toEqual({ by: 'rule', updateId: id });
    });

    it('does not pause at the threshold, only above it', async () => {
      // 3 of 60 is exactly 5 in 100.
      const id = await wentOut(60, 3);
      expect((await results(id)).paused).toBeNull();
      expect((await sending()).paused).toBeNull();
    });

    it('pauses above 1 in 1,000 marked as spam', async () => {
      const id = await wentOut(60, 0, 1);
      expect(await results(id)).toMatchObject({
        complained: 1,
        paused: { complained: 1, stopped: 1 },
      });
    });

    it('waits for enough to have gone before it says anything', async () => {
      const id = await wentOut(PAUSE_MIN_SENT - 1, PAUSE_MIN_SENT - 1);
      expect((await results(id)).paused).toBeNull();
    });

    it('stops a new update going, but she can still draft one', async () => {
      await person();
      await wentOut(60, 4);
      await tile();
      const draft = await start();
      expect(draft).toBeTruthy();
      const res = await call('POST', `/v1/ext/flows/updates/${draft}/send`, {});
      expect(res.statusCode).toBe(409);
      expect(res.body).toMatch(/paused/i);
      const card = await ok<{ ready: boolean; paused: { sent: number } | null }>(
        'GET',
        `/v1/ext/flows/updates/${draft}/card`,
      );
      expect(card.paused).toMatchObject({ sent: 60 });
      expect(card.ready).toBe(false);
    });

    it('holds an update that is waiting to go, and lets it go after Resume', async () => {
      const mine = [await person(), await person()];
      const id = await start();
      await ok('POST', `/v1/ext/flows/updates/${id}/send`, {});
      const bad = await wentOut(60, 4);
      await tile();
      await em().execute(
        `update buffcore_jobs set run_at = now() where name = 'flows.run' and state = 'waiting'`,
      );
      await drainJobs(t.app);
      // Nothing went while it was paused; its copies still wait.
      expect(mail.sent).toHaveLength(0);
      expect((await copies(id)).map((row) => row.status)).toEqual(['scheduled', 'scheduled']);
      // Results say what Resume lets go: that update, to its two people, and the most it takes (SEND-02).
      const { subject } = await em().findOneOrFail(UpdateEntity, { id });
      expect((await results(bad)).paused?.waiting).toEqual({
        subject,
        updates: 1,
        people: 2,
        atMostCents: 1,
      });
      const lifted = await ok<{ paused: unknown }>('POST', '/v1/ext/flows/sending/resume', {});
      expect(lifted.paused).toBeNull();
      await em().execute(
        `update buffcore_jobs set run_at = now() where name = 'flows.run' and state = 'waiting'`,
      );
      await drainJobs(t.app);
      expect(mail.sent).toHaveLength(2);
      expect((await copies(id)).map((row) => row.status)).toEqual(['sent', 'sent']);
      expect(mine).toHaveLength(2);
      // The update that caused the pause is not judged again, so the numbers do not pause it a second time.
      await age();
      expect((await results(bad)).paused).toBeNull();
      expect((await sending()).paused).toBeNull();
    });

    it('counts what Resume lets go without the addresses Reach has stopped', async () => {
      const mine = [await person(), await person()];
      const id = await start();
      await ok('POST', `/v1/ext/flows/updates/${id}/send`, {});
      const bad = await wentOut(60, 4);
      await tile();
      // One of hers bounced an earlier email: her copy is skipped when its turn comes, so it isn't counted.
      await em().execute(
        `update flows_update_delivery set contact_id = ?, outcome = 'bounced'
          where id = (select id from flows_update_delivery where update_id = ? limit 1)`,
        [mine[0]?.id, bad],
      );
      const { subject } = await em().findOneOrFail(UpdateEntity, { id });
      expect((await results(bad)).paused?.waiting).toEqual({
        subject,
        updates: 1,
        people: 1,
        atMostCents: 1,
      });
    });

    it('never sends another email to an address that bounced or marked one as spam', async () => {
      const gone = await person();
      const kept = await person();
      const first = await start();
      await sendNow(first);
      const firstCopies = await copies(first);
      const goneCopy = firstCopies.find((row) => row.contactId === gone.id) as {
        messageId: string;
      };
      said(goneCopy.messageId, 'bounced');
      await results(first);
      // The next update reaches the same people: the one who bounced is skipped, and the run says why.
      const second = await start();
      await sendNow(second);
      const next = await copies(second);
      expect(next.find((row) => row.contactId === gone.id)?.status).toBe('skipped');
      expect(next.find((row) => row.contactId === kept.id)?.status).toBe('sent');
      const steps = await em().find(RunStepEntity, { reason: 'suppressed' });
      expect(steps).toHaveLength(1);
    });

    it('holds a marketing flow while paused, and still sends a receipt', async () => {
      const reader = await person();
      await wentOut(60, 4);
      await tile();
      const flowOn = async (steps: object[]) => {
        const made = await ok<{ flow: { id: string } }>('POST', '/v1/ext/flows/flows', {
          name: 'Welcome new people',
          steps,
        });
        await ok('PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state: 'on' });
        return made.flow.id;
      };
      const receipt = {
        kind: 'send',
        settings: {
          channel: 'email',
          subject: 'Receipt',
          body: 'Your receipt.',
          transactional: true,
          contentType: 'receipt',
        },
      };
      const news = {
        kind: 'send',
        settings: {
          channel: 'email',
          subject: 'News',
          body: `News from us. Unsubscribe: ${LINK}`,
          transactional: false,
          contentType: 'newsletter',
          unsubscribeLink: LINK,
          topic: 'newsletter',
        },
      };
      const newsFlow = await flowOn([news]);
      const receiptFlow = await flowOn([receipt]);
      const run = (flow: string) =>
        ok('POST', '/v1/ext/flows/start', { flow, subject: { kind: 'contact', id: reader.id } });
      await run(newsFlow);
      await run(receiptFlow);
      await drainJobs(t.app);
      expect(mail.sent).toHaveLength(1);
      expect(mail.sent[0]?.body).toContain('Your receipt.');
      const waiting = await em().find(RunEntity, { flowId: newsFlow });
      expect(waiting.map((one) => one.state)).toEqual(['waiting']);
      // The pause says which of her flows wait: the marketing one, not the receipt's.
      const view = await ok<{ paused: { flows: string[] } | null }>(
        'GET',
        `/v1/ext/flows/updates/${await start()}/card`,
      );
      expect(view.paused?.flows).toEqual(['Welcome new people']);
    });
  });

  describe('pausing again', () => {
    it('pauses once more for a later update after she resumed, with its own numbers', async () => {
      const first = await wentOut(60, 4);
      expect((await tile()).tile).toEqual({ kind: 'paused', updateId: first });
      await ok('POST', '/v1/ext/flows/sending/resume', {});
      const second = await wentOut(60, 6);
      expect((await tile()).tile).toEqual({ kind: 'paused', updateId: second });
      expect(await results(second)).toMatchObject({ paused: { bounced: 6, sent: 60 } });
    });

    it('names the flows that wait by their templates: a receipt goes on, a newsletter waits', async () => {
      await wentOut(60, 4);
      await tile();
      const template = async (purpose: string, name: string) =>
        (
          await ok<{ template: { id: string } }>('POST', '/v1/ext/flows/templates', {
            purpose,
            name,
            subject: 'Hello',
            body: 'Hi {first name}',
          })
        ).template.id;
      const flowFor = async (name: string, templateId: string) => {
        const made = await ok<{ flow: { id: string } }>('POST', '/v1/ext/flows/flows', {
          name,
          steps: [{ kind: 'send', settings: { channel: 'email', template: templateId } }],
        });
        await ok('PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state: 'on' });
      };
      await flowFor('Receipts', await template('transactional', 'Receipt'));
      await flowFor('Newsletter', await template('newsletter', 'News'));
      // A flow that is off, and one with no email to send, wait for nothing.
      await ok('POST', '/v1/ext/flows/flows', {
        name: 'Off',
        steps: [{ kind: 'tag', settings: { tag: 'x' } }],
      });
      const view = await ok<{ paused: { flows: string[] } | null }>(
        'GET',
        `/v1/ext/flows/updates/${await start()}/card`,
      );
      expect(view.paused?.flows).toEqual(['Newsletter']);
    });

    it('skips a person Reach stopped emailing in a marketing flow, and says why', async () => {
      const reader = await person();
      const id = await start();
      await sendNow(id);
      for (const row of await copies(id)) said(row.messageId as string, 'complained');
      await results(id);
      const made = await ok<{ flow: { id: string } }>('POST', '/v1/ext/flows/flows', {
        name: 'News',
        steps: [
          {
            kind: 'send',
            settings: {
              channel: 'email',
              subject: 'News',
              body: `News. Unsubscribe: ${LINK}`,
              transactional: false,
              contentType: 'newsletter',
              unsubscribeLink: LINK,
              topic: 'newsletter',
            },
          },
        ],
      });
      await ok('PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state: 'on' });
      mail.sent.length = 0;
      await ok('POST', '/v1/ext/flows/start', {
        flow: made.flow.id,
        subject: { kind: 'contact', id: reader.id },
      });
      await drainJobs(t.app);
      expect(mail.sent).toHaveLength(0);
      expect(await em().count(RunStepEntity, { reason: 'suppressed' })).toBe(1);
    });
  });

  describe('without channels or contacts', () => {
    it('keeps the counts it had, and names nobody', async () => {
      const bare = defineProduct({
        name: 'test',
        buffcore: BUFFCORE_VERSION,
        platforms: ['web'],
        locales: ['en', 'es'],
        features: ['api-keys', 'ai'],
        extensions: { flows: grant.flows },
      });
      const alone = await createProductTestApp({
        product: bare,
        modules: [...buffcoreModules(bare, { ai }), flows],
      });
      try {
        const go = async (method: Method, url: string, payload?: object) =>
          (
            await alone.server.inject({
              method,
              url,
              headers: actAs(member),
              ...(payload ? { payload } : {}),
            })
          ).json();
        const made = (await go('POST', '/v1/ext/flows/updates', { intent: 'Tell them.' })) as {
          update: { id: string };
        };
        const id = made.update.id;
        const fork = alone.app.orm.em.fork();
        const update = await fork.findOneOrFail(UpdateEntity, { id });
        update.status = 'sent';
        update.lineId = HELLO;
        for (let k = 0; k < 2; k += 1) {
          fork.create(UpdateDeliveryEntity, {
            accountId: update.accountId,
            updateId: id,
            contactId: uuidv7(),
            lineId: HELLO,
            channel: 'email',
            scheduledAt: new Date(),
            status: 'sent',
            messageId: uuidv7(),
            cost: 12,
            attempts: 0,
            firstFailedAt: null,
            outcome: k === 0 ? 'bounced' : 'delivered',
            replied: false,
            createdAt: new Date(),
          });
        }
        await fork.flush();
        const got = (await go('GET', `/v1/ext/flows/updates/${id}/results`)) as Results;
        // Nothing to ask: what each copy already had is what the results say.
        expect(got).toMatchObject({ sent: 2, delivered: 1, bounced: 1, replied: 0 });
        const people = (await go(
          'GET',
          `/v1/ext/flows/updates/${id}/results/people?kind=bounced`,
        )) as { total: number; people: unknown[] };
        expect(people).toEqual({ total: 1, people: [] });
      } finally {
        await alone.close();
      }
    });
  });

  describe("Home's tile", () => {
    it('is nothing when there is nothing to say', async () => {
      expect((await tile()).tile).toBeNull();
    });

    it('says sending is paused, with the update to see why on, after reading its numbers', async () => {
      const id = await wentOut(60, 4);
      expect((await tile()).tile).toEqual({ kind: 'paused', updateId: id });
      // The same for anyone asking: and it is gone once she resumes.
      await ok('POST', '/v1/ext/flows/sending/resume', {});
      expect((await tile()).tile).toBeNull();
    });

    it('says an update could not go out when the provider stayed down for a day', async () => {
      const id = await wentOut(2, 0);
      await em().execute(
        `update flows_update_delivery set status = 'failed', first_failed_at = now() - interval '1 day' where update_id = ?`,
        [id],
      );
      expect((await tile()).tile).toEqual({ kind: 'gaveUp', updateId: id });
      await em().execute(
        `update flows_update_delivery set first_failed_at = now() - interval '9 days'`,
      );
      expect((await tile()).tile).toBeNull();
    });
  });

  describe("the workspace's own", () => {
    it('answers 404 to another workspace, and its pause is its own', async () => {
      const id = await wentOut(60, 4);
      await tile();
      for (const url of [
        `/v1/ext/flows/updates/${id}/results`,
        `/v1/ext/flows/updates/${id}/results/people?kind=bounced`,
      ]) {
        expect((await call('GET', url, undefined, stranger)).statusCode, url).toBe(404);
      }
      const theirs = await call('GET', '/v1/ext/flows/home-tile', undefined, stranger);
      expect(theirs.json()).toEqual({ tile: null });
      const resumed = await call('POST', '/v1/ext/flows/sending/resume', {}, stranger);
      expect(resumed.statusCode).toBe(200);
      expect((await sending()).paused).toEqual({ by: 'rule', updateId: id });
    });

    it('answers 404 for an update that is nobody’s', async () => {
      const nobody = '01928c6e-0000-7000-8000-00000000dead';
      expect((await call('GET', `/v1/ext/flows/updates/${nobody}/results`)).statusCode).toBe(404);
    });

    it('resuming when nothing is paused changes nothing', async () => {
      const done = await ok<{ paused: unknown }>('POST', '/v1/ext/flows/sending/resume', {});
      expect(done.paused).toBeNull();
    });
  });

  describe('the export and delete', () => {
    it("hold the results and the pause rule, and go with the account's data", async () => {
      const id = await wentOut(60, 4);
      await results(id);
      const fork = em();
      const account = (await fork.findOneOrFail(UpdateEntity, { id })).accountId;
      const ctx = { em: fork } as Parameters<typeof exportFlows>[0];
      const out = await exportFlows(ctx, { accountId: account } as Parameters<
        typeof exportFlows
      >[1]);
      const kept = out.json['flows/update-results.json'];
      expect(kept.results).toHaveLength(1);
      expect(kept.results[0]).toMatchObject({ sent: 60, bounced: 4 });
      expect(kept.pause).toMatchObject({ bounced: '5 in 100', reason: { bounced: 4 } });
      // After Resume the pause is lifted and says so; an account with no results or rule exports none.
      await ok('POST', '/v1/ext/flows/sending/resume', {});
      const lifted = await exportFlows(
        { em: em() } as Parameters<typeof exportFlows>[0],
        {
          accountId: account,
        } as Parameters<typeof exportFlows>[1],
      );
      expect(lifted.json['flows/update-results.json'].pause).toMatchObject({ pausedAt: null });
      const nobody = await exportFlows(ctx, { accountId: uuidv7() } as Parameters<
        typeof exportFlows
      >[1]);
      expect(nobody.json['flows/update-results.json']).toEqual({ results: [], pause: null });
      await deleteFlows(ctx, { accountId: account } as Parameters<typeof deleteFlows>[1]);
      await fork.flush();
      expect(await em().count(UpdateResultEntity, { accountId: account })).toBe(0);
      expect(await em().count(SendPauseEntity, { accountId: account })).toBe(0);
    });
  });

  // C-130: Reach's team pauses a workspace's sending, apart from the bounce rule's pause. Only an Owner in the console
  // pauses and resumes (the Owner operator role, on the route); the team sees Reach's words and where to write, never
  // why, and can't lift it by any way round.
  describe("Reach's own pause (C-130)", () => {
    const MAYA = MINIMAL.account.id;
    const ADMIN = '/v1/ext/flows/admin';
    const WORDS = `Reach’s team paused your sending, so this update waits. Write to us at ${SUPPORT}.`;
    const WHY = 'Three spam traps in Tuesday’s send';
    const support = { ...owner, id: uuidv7(), roles: ['support'] } as typeof owner;
    const staff = (action: 'pause' | 'resume', reason = WHY, who: typeof owner = owner) =>
      call('POST', `${ADMIN}/workspaces/${MAYA}/sending/${action}`, { reason }, who);
    const pausedRow = () => em().findOneOrFail(SendPauseEntity, { accountId: MAYA });
    type Said = { by: 'rule' | 'reach'; support?: string; updateId?: string; flows?: string[] };

    it('is held by Reach with the operator and their words, which the workspace never reads', async () => {
      await person();
      const res = await staff('pause');
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json()).toMatchObject({ told: 1 });
      expect(pushes).toHaveLength(1);
      expect(pushes[0]?.accountId).toBe(MAYA);
      expect(await pausedRow()).toMatchObject({
        heldBy: 'reach',
        operatorId: owner.id,
        staffReason: WHY,
        pausedBy: null,
        reason: null,
      });
      // Everything the team reads says who and where to write, and nothing of why.
      const draft = await start();
      const tile = await call('GET', '/v1/ext/flows/home-tile');
      const list = await call('GET', '/v1/ext/flows/updates');
      const card = await call('GET', `/v1/ext/flows/updates/${draft}/card`);
      const send = await call('POST', `/v1/ext/flows/updates/${draft}/send`, {});
      const resume = await call('POST', '/v1/ext/flows/sending/resume', {});
      for (const read of [tile, list, card, send, resume]) {
        expect(read.body).not.toMatch(/traps|Tuesday/);
      }
      expect((tile.json() as Tile).tile).toEqual({ kind: 'paused-by-reach' });
      expect((list.json() as { paused: Said }).paused).toEqual({ by: 'reach', support: SUPPORT });
      expect((card.json() as { paused: Said }).paused).toMatchObject({
        by: 'reach',
        support: SUPPORT,
      });
      expect((card.json() as { ready: boolean }).ready).toBe(false);
    });

    it('refuses an update to approve, and Resume, in Reach’s words (409), and stays paused', async () => {
      await person();
      await staff('pause');
      const draft = await start();
      for (const refused of [
        await call('POST', `/v1/ext/flows/updates/${draft}/send`, {}),
        await call('POST', '/v1/ext/flows/sending/resume', {}),
      ]) {
        expect(refused.statusCode).toBe(409);
        expect((refused.json() as { message: string }).message).toBe(WORDS);
        // Never the rule's cause: nobody here bounced or marked anything.
        expect(refused.body).not.toMatch(/bounced|marked as spam/i);
      }
      expect((await pausedRow()).pausedAt).not.toBeNull();
    });

    it('says the same on Results, with no numbers, and Home’s tile and Send tab carry where to write', async () => {
      const id = await wentOut(60, 4);
      await results(id);
      await staff('pause');
      const got = await results(id);
      expect(got.paused).toEqual({
        by: 'reach',
        since: expect.any(String),
        flows: [],
        support: SUPPORT,
      });
      expect((await tile()).tile).toEqual({ kind: 'paused-by-reach' });
    });

    it('tells the owner once: pausing again only changes the words', async () => {
      await staff('pause');
      const again = await staff('pause', 'A better reason');
      expect(again.json()).toMatchObject({ told: 0 });
      expect(pushes).toHaveLength(1);
      expect(await pausedRow()).toMatchObject({ heldBy: 'reach', staffReason: 'A better reason' });
    });

    it('keeps the audit: who paused it, when and why, and who resumed it and why', async () => {
      await staff('pause');
      await staff('resume', 'Fixed their list');
      // The audit is kept between tests: this one's two lines are the last two.
      const lines = (
        await em().find(
          AuditLog,
          { action: { $in: ['flows.sending.paused', 'flows.sending.resumed'] } },
          { orderBy: { at: 'asc' } },
        )
      ).slice(-2);
      expect(lines.map((line) => line.action)).toEqual([
        'flows.sending.paused',
        'flows.sending.resumed',
      ]);
      expect(lines[0]?.detail).toMatchObject({ reason: WHY, over: null });
      expect(lines[1]?.detail).toMatchObject({ reason: 'Fixed their list', heldBy: 'reach' });
      expect(lines[0]?.actorId).toBe(owner.id);
    });

    it('lifts only when an Owner resumes it, and what the rule judged stays judged', async () => {
      await staff('pause');
      const res = await staff('resume', 'Fixed their list');
      expect(res.json()).toEqual({ resumed: true });
      expect(await pausedRow()).toMatchObject({
        pausedAt: null,
        heldBy: 'rule',
        operatorId: null,
        staffReason: null,
      });
      expect((await tile()).tile).toBeNull();
      // Nothing is paused now: Resume changes nothing, and says so.
      expect((await staff('resume')).json()).toEqual({ resumed: false });
    });

    describe("over the rule's pause", () => {
      it('takes the hold and leaves what the rule said as it was; its team still can’t lift it', async () => {
        const id = await wentOut(60, 4);
        await results(id);
        expect((await tile()).tile).toEqual({ kind: 'paused', updateId: id });
        const before = await pausedRow();
        const res = await staff('pause');
        expect(res.json()).toMatchObject({ pausedAt: before.pausedAt?.toISOString(), told: 1 });
        const after = await pausedRow();
        expect(after).toMatchObject({ heldBy: 'reach', staffReason: WHY, pausedBy: id });
        expect(after.reason).toEqual({ sent: 60, bounced: 4, complained: 0 });
        expect(after.pausedAt?.toISOString()).toBe(before.pausedAt?.toISOString());
        expect((await tile()).tile).toEqual({ kind: 'paused-by-reach' });
        expect((await call('POST', '/v1/ext/flows/sending/resume', {})).statusCode).toBe(409);
        expect(
          (
            await call(
              'GET',
              '/v1/ext/flows/admin/sending?from=2026-01-01T00:00:00Z&zone=Etc/UTC',
              undefined,
              owner,
            )
          ).json(),
        ).toMatchObject({
          items: [{ accountId: MAYA, pause: { heldBy: 'reach', rule: { sent: 60, bounced: 4 } } }],
        });
        // An Owner lifts both, and the update whose numbers did it isn't judged again.
        expect((await staff('resume')).json()).toEqual({ resumed: true });
        expect((await results(id)).paused).toBeNull();
        expect((await pausedRow()).resumedFor).toBe(id);
      });

      it('lets the rule’s own pause be lifted by the team before Reach holds it', async () => {
        const id = await wentOut(60, 4);
        await results(id);
        await ok('POST', '/v1/ext/flows/sending/resume', {});
        expect((await tile()).tile).toBeNull();
      });
    });

    describe('who may', () => {
      it('lets the Owner and Support read and only the Owner pause or resume (403 on the route)', async () => {
        const list = `${ADMIN}/sending?from=2026-01-01T00:00:00Z&zone=Etc/UTC`;
        expect((await call('GET', list, undefined, support)).statusCode).toBe(200);
        expect((await call('GET', list, undefined, owner)).statusCode).toBe(200);
        expect((await call('GET', list, undefined, member)).statusCode).toBe(403);
        for (const action of ['pause', 'resume'] as const) {
          expect((await staff(action, WHY, support)).statusCode).toBe(403);
          expect((await staff(action, WHY, member)).statusCode).toBe(403);
        }
        expect(await em().count(SendPauseEntity, { accountId: MAYA })).toBe(0);
        expect(pushes).toHaveLength(0);
      });

      it('asks for a reason, and a workspace that is not there answers 404', async () => {
        expect((await staff('pause', '   ')).statusCode).toBe(400);
        expect(await em().count(SendPauseEntity, { accountId: MAYA })).toBe(0);
        const nowhere = await call(
          'POST',
          `${ADMIN}/workspaces/${uuidv7()}/sending/pause`,
          { reason: WHY },
          owner,
        );
        expect(nowhere.statusCode).toBe(404);
      });
    });

    describe('what the console reads', () => {
      const at = (day: string, hour = 17) =>
        new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
      const decide = async (
        day: string,
        check: 'consent' | 'fatigue' | 'spam' | 'cost' | 'postal',
        result: 'hold' | 'skip' | 'send',
        reason: string,
        ref = uuidv7(),
        contactId = uuidv7(),
      ) => {
        const fork = em();
        fork.create(GateDecisionEntity, {
          accountId: MAYA,
          messageRef: ref,
          contactId,
          checkName: check,
          result,
          reason,
          detail: {},
          at: at(day),
        } as never);
        await fork.flush();
      };
      const listed = async (from: string, zone = 'America/New_York') =>
        (
          (
            await call('GET', `${ADMIN}/sending?from=${from}&zone=${zone}`, undefined, owner)
          ).json() as {
            items: {
              accountId: string;
              held: Record<string, number>;
              days: unknown[];
              waiting: unknown;
            }[];
          }
        ).items;

      it('counts what the gate held by reason and by day in the named zone, once for each message and person', async () => {
        // Noon in New York (UTC-5) on two days, so each lands on its own day there.
        await decide('2026-11-22', 'consent', 'skip', 'consentNotAgreed');
        await decide('2026-11-22', 'consent', 'hold', 'consentUnknown');
        const ref = uuidv7();
        const person = uuidv7();
        // The same message and person held by two checks counts once for each check, never twice for one.
        await decide('2026-11-23', 'cost', 'hold', 'costHeld', ref, person);
        await decide('2026-11-23', 'cost', 'hold', 'costHeld', ref, person);
        await decide('2026-11-23', 'spam', 'hold', 'spamFound');
        await decide('2026-11-23', 'fatigue', 'skip', 'fatigueAtLimit');
        // Not held, not a reason the page names, and too old: none of them count.
        await decide('2026-11-23', 'consent', 'send', 'consentAgreed');
        await decide('2026-11-23', 'postal', 'hold', 'postalMissing');
        await decide('2026-11-10', 'consent', 'hold', 'consentUnknown');
        const [row] = await listed('2026-11-20T05:00:00Z');
        expect(row).toMatchObject({
          accountId: MAYA,
          held: { consent: 2, fatigue: 1, spam: 1, cost: 1 },
          days: [
            { day: '2026-11-22', held: 2 },
            { day: '2026-11-23', held: 3 },
          ],
          waiting: null,
        });
      });

      it('says what waits: the updates with copies still to go, and to how many people, from when', async () => {
        const id = await start();
        const fork = em();
        const update = await fork.findOneOrFail(UpdateEntity, { id });
        for (const [k, due] of [at('2026-11-24'), at('2026-11-25')].entries()) {
          fork.create(UpdateDeliveryEntity, {
            accountId: update.accountId,
            updateId: id,
            contactId: uuidv7(),
            lineId: HELLO,
            channel: 'email',
            scheduledAt: due,
            status: k === 0 ? 'scheduled' : 'retrying',
            messageId: null,
            cost: 0,
            attempts: 0,
            firstFailedAt: null,
            outcome: null,
            replied: false,
            createdAt: new Date(),
          });
        }
        await fork.flush();
        const [row] = await listed('2026-11-20T05:00:00Z');
        expect(row?.waiting).toEqual({ updates: 1, people: 2, at: at('2026-11-24').toISOString() });
      });

      it('says who holds each pause: the rule with its numbers, Reach with its operator and words', async () => {
        const pause = async () =>
          (
            (
              await call(
                'GET',
                `${ADMIN}/sending?from=2026-11-20T05:00:00Z&zone=Etc/UTC`,
                undefined,
                owner,
              )
            ).json() as { items: { pause: Record<string, unknown> | null }[] }
          ).items[0]?.pause;
        const id = await wentOut(60, 4);
        await results(id);
        expect(await pause()).toMatchObject({
          heldBy: 'rule',
          operatorId: null,
          staffReason: null,
          rule: { sent: 60, bounced: 4, complained: 0 },
        });
        await staff('resume');
        // Reach's own, with no rule behind it: its operator and words, and no numbers.
        await staff('pause');
        expect(await pause()).toMatchObject({
          heldBy: 'reach',
          operatorId: owner.id,
          staffReason: WHY,
          rule: null,
        });
        await staff('resume');
      });

      it('refuses a time zone it does not know, and a time that is not one', async () => {
        const bad = await call(
          'GET',
          `${ADMIN}/sending?from=2026-11-20T05:00:00Z&zone=Mars/Base`,
          undefined,
          owner,
        );
        expect(bad.statusCode).toBe(400);
        const worse = await call(
          'GET',
          `${ADMIN}/sending?from=yesterday&zone=Etc/UTC`,
          undefined,
          owner,
        );
        expect(worse.statusCode).toBe(400);
      });
    });
  });

  describe('the migration', () => {
    it('takes Reach’s own columns down and brings them up again, a pause held by Reach becoming the rule’s', async () => {
      await call(
        'POST',
        `/v1/ext/flows/admin/workspaces/${MINIMAL.account.id}/sending/pause`,
        {
          reason: 'For the round trip',
        },
        owner,
      );
      const fork = em();
      const has = async () =>
        (
          await fork.execute<{ n: number }[]>(
            `select count(*)::int as n from information_schema.columns where table_name = 'flows_send_pause' and column_name in ('held_by', 'operator_id', 'staff_reason')`,
          )
        )[0]?.n;
      expect(await has()).toBe(3);
      await fork.execute(reachPause.down);
      expect(await has()).toBe(0);
      // The pause itself stays; what was Reach's is only a pause now.
      const kept = await fork.execute<{ n: number }[]>(
        `select count(*)::int as n from flows_send_pause where paused_at is not null`,
      );
      expect(kept[0]?.n).toBe(1);
      await fork.execute(reachPause.up);
      expect(await has()).toBe(3);
      const row = await fork.execute<{ held_by: string; staff_reason: string | null }[]>(
        `select held_by, staff_reason from flows_send_pause`,
      );
      expect(row[0]).toEqual({ held_by: 'rule', staff_reason: null });
      await fork.nativeDelete(SendPauseEntity, {});
    });

    it('takes the tables and columns down and brings them up again', async () => {
      const fork = em();
      await fork.nativeDelete(UpdateResultEntity, {});
      await fork.nativeDelete(SendPauseEntity, {});
      await fork.nativeDelete(UpdateDeliveryEntity, {});
      // 0015's columns go first and come back last: they belong to the table 0012 makes.
      await fork.execute(reachPause.down);
      await fork.execute(updateResults.down);
      const count = async (table: string) =>
        (
          await fork.execute<{ n: number }[]>(
            `select count(*)::int as n from information_schema.tables where table_name = ?`,
            [table],
          )
        )[0]?.n;
      expect(await count('flows_update_result')).toBe(0);
      expect(await count('flows_send_pause')).toBe(0);
      const columns = await fork.execute<{ n: number }[]>(
        `select count(*)::int as n from information_schema.columns where table_name = 'flows_update_delivery' and column_name in ('outcome', 'replied')`,
      );
      expect(columns[0]?.n).toBe(0);
      await fork.execute(updateResults.up);
      await fork.execute(reachPause.up);
      expect(await count('flows_update_result')).toBe(1);
      expect(await count('flows_send_pause')).toBe(1);
    });
  });
});

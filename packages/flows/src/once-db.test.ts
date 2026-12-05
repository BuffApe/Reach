// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { type RouteOutput, route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FlowEntity, RunEntity, StepEntity } from './flow-entity.ts';
import migration from './migrations/0019-once-playbooks.ts';
import type { getInvestorUpdate, getPlaybookUpdate } from './once-contract.ts';
import flows from './server.ts';
import { asTeammate, identity, seedTeam } from './test/members.ts';
import { takeNow } from './test/product-flows.ts';
import { wallet, welcomeWallet } from './test/welcome-wallet.ts';
import { UpdateEntity } from './update-entity.ts';

const LINE = '01928c6e-0000-7000-8000-0000000000b1';
const PERSONAL = '01928c6e-0000-7000-8000-0000000000b2';
const shared = {
  id: LINE,
  kind: 'email',
  capabilities: 'both',
  address: 'hello@company.example',
  status: 'active',
};
const personal = {
  ...shared,
  id: PERSONAL,
  address: 'owner@company.example',
  personal: true,
  ownerId: member.id,
};
const sent: { lineId: string; to: string; body: string; deliveryRef: string; cc?: unknown }[] = [];

const channels = defineExtension({
  key: 'channels',
  description: 'Hermetic delivery fixture.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.list_domains', 'channels.send'],
  routes: [
    ...[
      { path: 'lines', name: 'list_lines', items: [shared, personal] },
      {
        path: 'domains',
        name: 'list_domains',
        items: [{ name: 'company.example', status: 'ready' }],
      },
    ].map(({ path, name, items }) =>
      handle(
        route({
          method: 'GET',
          path: `/v1/ext/channels/${path}`,
          name,
          query: z.object({ limit: z.coerce.number().optional() }),
          response: z.unknown(),
          description:
            'List the fixture email lines or domains with their addresses and whether they are ready.',
          closedBecause: 'Test fixture.',
        }),
        async () => ({ items, nextCursor: null }),
      ),
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/channels/send',
        name: 'send',
        body: z.object({
          lineId: zId,
          to: z.string(),
          body: z.string(),
          deliveryRef: z.string(),
          cc: z.unknown().optional(),
        }),
        response: z.unknown(),
        action: { risk: 'high' },
        carries: ['contact', 'content'],
        description: 'Record the fixture email in memory and return the message identifier.',
        closedBecause: 'Test fixture.',
      }),
      async ({ body }) => {
        sent.push(body);
        return { message: { id: uuidv7(), status: 'sent' } };
      },
    ),
  ],
});

const product = defineProduct({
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
    reach: { package: 'reach-extension', reads: [], hosts: [] },
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const UPDATE = '/v1/ext/flows/playbooks';
const PEOPLE = '/v1/ext/contacts/people';
const STRIPE = '/v1/ext/contacts/stripe';

describe('C-036 playbooks', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [
        ...buffcoreModules(product, { identity }),
        contacts,
        channels,
        welcomeWallet,
        flows,
      ],
    });
    await seedTeam(t);
  });
  afterEach(() => {
    vi.useRealTimers();
    wallet.cents = 200;
  });
  afterAll(() => t?.close());
  const call = (
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
    language = 'en',
    who = member,
  ) =>
    t.server.inject({
      method,
      url,
      headers: { ...actAs(who), 'accept-language': language },
      ...(payload ? { payload } : {}),
    });
  async function ok<T>(
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    body?: object,
    language?: string,
    who?: typeof member,
  ) {
    const answer = await call(method, url, body, language, who);
    expect(answer.statusCode, answer.body).toBe(200);
    return answer.json() as T;
  }

  it('rolls the combined beta row back and forward while keeping preexisting flows', async () => {
    const em = t.app.orm.em.fork();
    await em.execute(migration.down);
    const old = em.create(FlowEntity, {
      accountId: MINIMAL.account.id,
      name: 'Beta',
      trigger: 'manual',
      triggerSettings: {},
      state: 'paused',
      source: 'playbook',
      playbook: 'beta',
      createdAt: new Date(),
    });
    await em.flush();
    await em.execute(migration.up);
    const saved = await em.refresh(old);
    expect(saved?.playbook).toBe('beta-feedback');
    await em.nativeDelete(FlowEntity, { id: old.id });
  });

  it('previews and starts a beta-only update draft with the same gate and no charge', async () => {
    const beta = await ok<{ person: { id: string } }>('POST', PEOPLE, {
      name: 'Beta Reader',
      email: 'beta@example.test',
      tags: ['beta user'],
      zone: 'UTC',
    });
    const other = await ok<{ person: { id: string } }>('POST', PEOPLE, {
      name: 'Other Reader',
      email: 'other@example.test',
      zone: 'UTC',
    });
    for (const person of [beta.person.id, other.person.id]) {
      for (const topic of [undefined, 'updates']) {
        await ok('POST', `${PEOPLE}/${person}/consent`, {
          channel: 'email',
          state: 'agreed',
          source: 'owner',
          topic,
        });
      }
    }
    const url = `${UPDATE}/launch/update`;
    const view = await ok<RouteOutput<typeof getPlaybookUpdate>>('GET', url);
    expect(view).toMatchObject({
      started: null,
      waiting: null,
      address: shared.address,
      topic: 'updates',
      card: { reach: 1, address: null, ready: false },
    });
    await ok('PUT', '/v1/ext/flows/postal-address', { address: '1 Test Street' });
    wallet.cents = 0;
    const es = await ok<RouteOutput<typeof getPlaybookUpdate>>('GET', url, undefined, 'es');
    expect(es.subject).toContain('lanzamiento');
    expect(es.card.cost.shortCents).toBe(1);
    const [one, two] = await Promise.all([
      ok<{ id: string }>('POST', url, {}, 'es'),
      ok<{ id: string }>('POST', url, {}, 'es'),
    ]);
    expect(one).toEqual(two);
    const saved = await ok<RouteOutput<typeof getPlaybookUpdate>>('GET', url);
    expect(saved.started).toEqual({ id: one.id, status: 'draft' });
    expect(saved.subject).toBe(es.subject);
    expect(sent).toEqual([]);

    const em = t.app.orm.em.fork();
    const draft = await em.findOneOrFail(UpdateEntity, { id: one.id });
    draft.status = 'held';
    await em.flush();
    const betaUrl = `${UPDATE}/beta-feedback/update`;
    expect(await ok<RouteOutput<typeof getPlaybookUpdate>>('GET', betaUrl)).toMatchObject({
      waiting: { id: one.id },
    });
    expect((await call('POST', betaUrl, {}, 'es')).json().message).toContain('pendiente');
  });

  it('turns on the two-week recipe for new beta joins only, once per person', async () => {
    const { key } = await ok<{ key: string }>('POST', '/v1/ext/contacts/events/source', {
      name: 'Fixture',
    });
    const event = (email: string, at?: string) =>
      t.server.inject({
        method: 'POST',
        url: '/v1/ext/contacts/events',
        payload: {
          key,
          name: 'beta_joined',
          person: { email, zone: 'UTC' },
          consent: { email: 'agreed' },
          ...(at ? { at } : {}),
        },
      });
    const before = await event('already-in@example.test');
    expect(before.statusCode, before.body).toBe(200);
    const { playbook } = await ok<{ playbook: { flow: string; state: string } }>(
      'PUT',
      `${UPDATE}/beta-feedback/state`,
      { state: 'on' },
    );
    expect(playbook.state).toBe('on');
    const old = await event('late-event@example.test', '2020-01-01T00:00:00Z');
    expect(old.statusCode, old.body).toBe(200);
    const joined = await event('new-beta@example.test');
    expect(joined.statusCode, joined.body).toBe(200);
    expect((await event('new-beta@example.test')).statusCode).toBe(200);
    await takeNow(t.app);
    const em = t.app.orm.em.fork();
    const runs = await em.find(RunEntity, { flowId: playbook.flow });
    expect(runs).toMatchObject([{ subjectId: joined.json().personId, state: 'waiting' }]);
    expect(await em.findOne(StepEntity, { flowId: playbook.flow, position: 0 })).toMatchObject({
      kind: 'wait',
      settings: { minutes: 20_160 },
    });
    const list = await ok<{ items: { key: string; state: string }[] }>('GET', UPDATE);
    expect(list.items.filter((item) => item.key.startsWith('beta'))).toMatchObject([
      { key: 'beta-feedback', state: 'on' },
    ]);
    expect(sent).toEqual([]);
  });

  it('delivers one email per reviewed investor, from the Owner, and carries the edition forward', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-18T15:00:00Z') });
    const url = `${UPDATE}/investor/update`;
    expect(await ok<RouteOutput<typeof getInvestorUpdate>>('GET', url)).toMatchObject({
      block: 'nobody',
    });
    const begin = await ok<{ url: string }>('POST', `${STRIPE}/begin`, {});
    const back = new URL(begin.url);
    expect(
      await ok('POST', `${STRIPE}/return`, {
        code: back.searchParams.get('code'),
        state: back.searchParams.get('state'),
      }),
    ).toMatchObject({ status: 'connected' });
    for (const name of ['Priya', 'Dana']) {
      await ok('POST', PEOPLE, {
        email: `${name.toLowerCase()}@example.test`,
        name,
        kind: 'investor',
        zone: 'UTC',
      });
    }
    const preview = await ok<RouteOutput<typeof getInvestorUpdate>>('GET', url);
    expect(preview).toMatchObject({
      from: personal.address,
      numbers: { paying: 41, revenueCents: 123000 },
      canSend: true,
      block: null,
      atMostCents: 1,
    });
    const teammate = await ok<RouteOutput<typeof getInvestorUpdate>>(
      'GET',
      url,
      undefined,
      'es',
      asTeammate,
    );
    expect(teammate).toMatchObject({ canSend: false, people: preview.people });
    expect(teammate.subject).toContain('noviembre');
    const body = { key: preview.key, body: `${preview.body}\n\nA note to carry forward.` };
    expect((await call('POST', url, body, 'es', asTeammate)).statusCode).toBe(403);
    const [first, again] = await Promise.all([ok('POST', url, body), ok('POST', url, body)]);
    expect(first).toEqual(again);
    await takeNow(t.app);
    expect(sent).toHaveLength(2);
    expect(sent.map((one) => one.to).sort()).toEqual(['dana@example.test', 'priya@example.test']);
    expect(sent.every((one) => one.lineId === PERSONAL && !one.cc && one.deliveryRef)).toBe(true);
    expect(await ok<RouteOutput<typeof getInvestorUpdate>>('GET', url)).toMatchObject({
      body: body.body,
      sent: { cents: 0 },
    });
    await ok('POST', url, body);
    await takeNow(t.app);
    expect(sent).toHaveLength(2);
    vi.setSystemTime(new Date('2026-12-18T15:00:00Z'));
    const next = await ok<RouteOutput<typeof getInvestorUpdate>>('GET', url);
    expect(next).toMatchObject({
      previous: preview.numbers,
      numbers: { paying: 42, revenueCents: 126000 },
      sent: null,
    });
    expect(next.body).toContain('A note to carry forward.');
    expect(next.body).not.toContain('In November');
  });
});

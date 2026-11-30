// @vitest-environment node
// An update's replies (C-023): which update an email was a copy of, and the replies listed by name with what each was
// taken as, asked of `conversations` by key. A stand-in `conversations` keeps the replies; without it there are none.
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import flows from './server.ts';
import { seedStranger } from './test/members.ts';
import { UpdateEntity } from './update-entity.ts';

const profile = {
  runtime: 'direct',
  candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
  instructions: 'v1',
  limits: { maxOutputTokens: 700, timeoutMs: 20_000 },
} as const;
const ai: AiConfig = {
  classes: { flows: { providers: ['anthropic'] } },
  profiles: { 'flows.write_newsletter': profile, 'flows.sentence_to_recipe': profile },
  fixtures: {},
};
const product = (...names: string[]) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys', 'ai'],
    extensions: Object.fromEntries(
      names.map((name) => [
        name,
        { package: `${name}-extension`, reads: ['content', 'contact'], hosts: [] },
      ]),
    ),
  });

const ACCOUNT = member.accountIds?.[0] as string;
const THREAD = uuidv7();
/** What the stand-in `conversations` holds for any update it is asked about: three replies, a name missing on one. */
const kept = [
  {
    id: uuidv7(),
    name: 'Priya Nair',
    peer: 'priya@example.com',
    kind: 'conversation',
    words: 'Does the export keep my tags?',
    at: '2026-11-19T15:40:00.000Z',
    threadId: THREAD,
  },
  {
    id: uuidv7(),
    name: null,
    peer: 'jon@example.com',
    kind: 'unsubscribe',
    words: 'Please unsubscribe me.',
    at: '2026-11-19T16:05:00.000Z',
    threadId: null,
  },
  {
    id: uuidv7(),
    name: 'Theo Park',
    peer: 'theo@example.com',
    kind: 'stop',
    words: 'STOP',
    at: '2026-11-20T13:10:00.000Z',
    threadId: null,
  },
];
const asked: { updateId?: string } = {};
const conversations = defineExtension({
  key: 'conversations',
  description: 'A stand-in for the inbox: it lists the replies it is told of.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['conversations.list_replies'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/conversations/replies',
        query: z.object({ updateId: zId }),
        response: z.unknown(),
        name: 'list_replies',
        description: 'A test stand-in that lists three replies.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ query }) => {
        asked.updateId = query.updateId;
        return { replies: kept };
      },
    ),
  ],
});

const stranger = { kind: 'member', id: uuidv7(), accountIds: [uuidv7()] } as typeof member;

/** An app with `flows` and whatever else, and an update of hers that sent one email. */
function app(...others: object[]) {
  const holder = { t: undefined as TestApp | undefined };
  const names = others.length ? ['flows', 'conversations'] : ['flows'];
  const t = () => holder.t as TestApp;
  const call = (url: string, who = member) =>
    t().server.inject({ method: 'GET', url, headers: actAs(who) });
  const seed = async () => {
    const em = t().app.orm.em.fork();
    const update = em.create(UpdateEntity, {
      accountId: ACCOUNT,
      intent: 'Tell my beta users the CSV export is live.',
      note: '',
      subject: 'The CSV export is live',
      body: 'It is.',
      lineId: uuidv7(),
      channel: 'email',
      topic: 'updates',
      whenKind: 'now',
      templateId: null,
      flowId: null,
      holdRef: null,
      status: 'sent',
      createdAt: new Date(),
    });
    const messageId = uuidv7();
    em.create(UpdateDeliveryEntity, {
      accountId: ACCOUNT,
      updateId: update.id,
      contactId: uuidv7(),
      lineId: update.lineId as string,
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
    await em.flush();
    return { updateId: update.id, messageId };
  };
  const start = async () => {
    holder.t = await createProductTestApp({
      product: product(...names),
      modules: [...buffcoreModules(product(...names), { ai }), flows, ...others] as never,
    });
    await seedStranger(t(), stranger);
  };
  return { start, stop: async () => t()?.close(), call, seed };
}

describe('which update an email was a copy of', () => {
  const s = app();
  beforeAll(s.start, 60_000);
  afterAll(s.stop);

  it('names the update and its subject, by the email channels kept of it', async () => {
    const { updateId, messageId } = await s.seed();
    const res = await s.call(`/v1/ext/flows/update-of-message?messageId=${messageId}`);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ update: { id: updateId, subject: 'The CSV export is live' } });
  });

  it('answers none for an email that is no update’s, and for another workspace’s', async () => {
    const { messageId } = await s.seed();
    const unknown = await s.call(`/v1/ext/flows/update-of-message?messageId=${uuidv7()}`);
    expect(unknown.json()).toEqual({ update: null });
    const theirs = await s.call(`/v1/ext/flows/update-of-message?messageId=${messageId}`, stranger);
    expect(theirs.json()).toEqual({ update: null });
  });
});

describe('an update’s replies', () => {
  const s = app(conversations);
  beforeAll(s.start, 60_000);
  afterAll(s.stop);

  it('lists each by name, with its words and what it was taken as, and falls back to the address', async () => {
    const { updateId } = await s.seed();
    const res = await s.call(`/v1/ext/flows/updates/${updateId}/replies`);
    expect(res.statusCode, res.body).toBe(200);
    expect(asked.updateId).toBe(updateId);
    expect(res.json().replies).toEqual([
      {
        id: kept[0]?.id,
        name: 'Priya Nair',
        kind: 'conversation',
        words: 'Does the export keep my tags?',
        at: '2026-11-19T15:40:00.000Z',
        threadId: THREAD,
      },
      {
        id: kept[1]?.id,
        name: 'jon@example.com',
        kind: 'unsubscribe',
        words: 'Please unsubscribe me.',
        at: '2026-11-19T16:05:00.000Z',
        threadId: null,
      },
      {
        id: kept[2]?.id,
        name: 'Theo Park',
        kind: 'stop',
        words: 'STOP',
        at: '2026-11-20T13:10:00.000Z',
        threadId: null,
      },
    ]);
  });

  it('answers 404 for an update that is not this workspace’s', async () => {
    const { updateId } = await s.seed();
    const res = await s.call(`/v1/ext/flows/updates/${updateId}/replies`, stranger);
    expect(res.statusCode).toBe(404);
  });
});

describe('an update’s replies without conversations', () => {
  const s = app();
  beforeAll(s.start, 60_000);
  afterAll(s.stop);

  it('has none to list', async () => {
    const { updateId } = await s.seed();
    const res = await s.call(`/v1/ext/flows/updates/${updateId}/replies`);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ replies: [] });
  });
});

// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { AccountMember, User } from '@buffcore/modules/identity';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GateDecisionEntity, PostalAddressEntity, WeeklyLimitEntity } from './entity.ts';
import { FlowEntity, RunEntity, RunStepEntity } from './flow-entity.ts';
import weeklyLimit from './migrations/0016-weekly-limit.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import { TEAMMATE } from './rights.ts';
import flows from './server.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: [],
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

describe('starter playbooks (C-082)', () => {
  let app: TestApp;
  const accountId = member.accountIds?.[0] as string;
  const teammateId = uuidv7();
  const other = uuidv7();
  const weekly = '/v1/ext/flows/weekly-limit';
  const summary = '/v1/ext/flows/starter-check';
  const postal = '/v1/ext/flows/postal-address';
  const em = () => app.app.orm.em.fork();

  beforeAll(async () => {
    app = await createProductTestApp({
      product,
      modules: [
        ...buffcoreModules(product, { identity: { accountRoles: { teammate: [...TEAMMATE] } } }),
        contacts,
        flows,
      ],
    });
    const db = em();
    const now = new Date();
    db.create(User, {
      id: teammateId,
      name: 'Sam Test',
      email: 'sam@example.test',
      emailVerified: true,
      locale: 'es',
      createdAt: now,
      updatedAt: now,
    });
    db.create(AccountMember, { accountId, userId: teammateId, role: 'teammate', isPrimary: true });
    await db.flush();
  });
  afterAll(() => app?.close());

  const call = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, sam = false) =>
    app.server.inject({
      method,
      url,
      headers: {
        ...actAs(sam ? { ...member, id: teammateId } : member),
        'accept-language': sam ? 'es' : 'en',
      },
      ...(payload ? { payload } : {}),
    });

  async function ok(method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, sam = false) {
    const response = await call(method, url, payload, sam);
    expect(response.statusCode, response.body).toBe(200);
    return response.json();
  }

  it('starts with the C-033 starters and will not switch either off', async () => {
    const list = await ok('GET', '/v1/ext/flows/playbooks');
    expect(
      list.items
        .filter((row: { state: string }) => row.state === 'starter')
        .map((row: { key: string }) => row.key),
    ).toEqual(['triage', 'check']);
    expect(list.on).toBe(2);
    for (const key of ['triage', 'check']) {
      const response = await call('PUT', `/v1/ext/flows/playbooks/${key}/state`, {
        state: 'off',
      });
      expect(response.statusCode).toBe(409);
    }
    const { playbook } = await ok('GET', '/v1/ext/flows/playbooks/triage', undefined, true);
    expect(playbook.name).toBe('Triaje de la bandeja');
    expect(playbook.steps.map((step: { id: string }) => step.id)).toEqual([
      'when',
      'sort',
      'file',
      'draft',
    ]);
    expect(await em().count(FlowEntity)).toBe(0);
  });

  it('counts email recipients once across retries and only current missing-word holds in this workspace', async () => {
    expect(await ok('GET', summary)).toEqual({ checked: 0, skipped: 0, held: 0, limit: 5 });
    const db = em();
    const yes = uuidv7();
    const no = uuidv7();
    const at = new Date();
    for (const [workspace, contactId, channel] of [
      [accountId, yes, 'email'],
      [accountId, yes, 'email'],
      [accountId, no, 'email'],
      [accountId, no, 'text'],
      [other, yes, 'email'],
    ] as const) {
      const skip = contactId === no;
      db.create(GateDecisionEntity, {
        accountId: workspace,
        messageRef: 'fixture',
        contactId,
        checkName: 'consent',
        result: skip ? 'skip' : 'send',
        reason: skip ? 'consentStopped' : 'consentAgreed',
        detail: { channel },
        at,
      });
    }
    for (const [workspace, state, reason] of [
      [accountId, 'held', 'variableEmpty'],
      [accountId, 'held', 'gateHeld'],
      [accountId, 'done', 'variableEmpty'],
      [other, 'held', 'variableEmpty'],
    ] as const) {
      const flow = db.create(FlowEntity, {
        accountId: workspace,
        name: 'Fixture',
        trigger: 'manual',
        triggerSettings: {},
        state: 'on',
        source: 'owner',
        playbook: null,
        playbookRecipe: null,
        createdAt: at,
      });
      const run = db.create(RunEntity, {
        accountId: workspace,
        flowId: flow.id,
        subjectKind: 'contact',
        subjectId: yes,
        state,
        position: 0,
        ref: null,
        data: {},
        startedAt: at,
        nextAt: null,
        waitEvent: null,
        endedAt: null,
      });
      db.create(RunStepEntity, {
        accountId: workspace,
        runId: run.id,
        position: 0,
        kind: 'send',
        result: 'held',
        reason,
        detail: {},
        at,
        templateId: null,
        templateVersion: null,
      });
    }
    await db.flush();
    expect(await ok('GET', summary, undefined, true)).toEqual({
      checked: 2,
      skipped: 1,
      held: 1,
      limit: 5,
    });
  });

  it('persists the owner’s limit before an address exists and uses it at the gate', async () => {
    expect(await ok('GET', weekly)).toEqual({ limit: 5, atLimit: 0 });
    expect((await call('PUT', weekly, { limit: 2 }, true)).statusCode).toBe(403);
    expect((await call('PUT', weekly, { limit: 0 })).statusCode).toBe(400);
    expect(await ok('PUT', weekly, { limit: 2 })).toEqual({ limit: 2, atLimit: 0 });
    expect(await ok('GET', postal)).toEqual({ address: null });
    expect(await em().count(PostalAddressEntity, { accountId })).toBe(0);
    const address = '12 Test Street';
    await ok('PUT', postal, { address });
    const { person } = await ok('POST', '/v1/ext/contacts/people', {
      name: 'Made-up reader',
      email: 'reader@example.test',
      zone: 'America/New_York',
    });
    await ok('POST', `/v1/ext/contacts/people/${person.id}/consent`, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
    });
    const db = em();
    const at = new Date(Date.now() - 60000);
    for (const messageRef of ['sent-a', 'sent-b']) {
      db.create(GateDecisionEntity, {
        accountId,
        messageRef,
        contactId: person.id,
        checkName: 'cost',
        result: 'send',
        reason: 'costSent',
        detail: { channel: 'email' },
        at,
      });
    }
    await db.flush();
    expect(await ok('GET', weekly, undefined, true)).toEqual({ limit: 2, atLimit: 1 });
    const check = (limit?: number) =>
      ok('POST', '/v1/ext/flows/gate/check', {
        people: [person.id],
        ...(limit === undefined ? {} : { weeklyLimit: limit }),
        message: {
          ref: 'next',
          channel: 'email',
          body: 'Hello. Unsubscribe: https://example.test/unsubscribe',
          unsubscribeLink: 'https://example.test/unsubscribe',
        },
      });
    expect((await check()).people[0]).toMatchObject({ reason: 'fatigueAtLimit', result: 'skip' });
    expect((await check(50)).people[0]).toMatchObject({ reason: 'fatigueAtLimit', result: 'skip' });
    expect((await ok('GET', summary)).limit).toBe(2);

    await db.execute(weeklyLimit.down);
    expect(await ok('GET', postal)).toEqual({ address });
    await db.execute(weeklyLimit.up);
    expect(await ok('GET', weekly)).toEqual({ limit: 5, atLimit: 0 });
    expect(await ok('PUT', weekly, { limit: 4 })).toEqual({ limit: 4, atLimit: 0 });
    expect(await ok('PUT', weekly, { limit: 3 })).toEqual({ limit: 3, atLimit: 0 });
    expect(await em().find(WeeklyLimitEntity, { accountId })).toMatchObject([
      { weeklyLimit: 3, updatedAt: expect.any(Date) },
    ]);
    expect(await ok('GET', postal)).toEqual({ address });

    const ctx = { em: db, app: app.app } as never;
    const account = { accountId } as never;
    const exported = await exportFlows(ctx, account);
    expect(exported.json['flows/weekly-limit.json']).toMatchObject({ limit: 3 });
    await deleteFlows(ctx, account);
    expect(await em().count(WeeklyLimitEntity, { accountId })).toBe(0);
  });
});

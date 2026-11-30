// @vitest-environment node
// Forgetting a person (C-042): their runs and every step are erased; an update's delivery and the gate's
// decisions stay as rows for the totals but are no longer theirs. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { createProductTestApp, MINIMAL, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { GateDecisionEntity } from './entity.ts';
import { RunEntity, RunStepEntity } from './flow-entity.ts';
import { forgetFlows } from './forget.ts';
import extension from './server.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] } },
});

const ACCOUNT = MINIMAL.account.id;
const LENA = uuidv7();
const OTHER = uuidv7();
const ANON = uuidv7();

describe('forgetting a person’s part in flows', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
  });
  afterAll(async () => t?.close());

  it('erases their runs and steps, and makes their deliveries and gate decisions nobody’s', async () => {
    const em = t.app.orm.em.fork();
    const run = (subjectId: string, ref: string) =>
      em.create(RunEntity, {
        accountId: ACCOUNT,
        flowId: uuidv7(),
        subjectKind: 'contact',
        subjectId,
        state: 'waiting',
        position: 1,
        ref,
        data: {},
        startedAt: new Date(),
        nextAt: new Date(Date.now() + 86_400_000),
        waitEvent: null,
        endedAt: null,
      });
    const mine = run(LENA, 'a');
    const theirs = run(OTHER, 'b');
    await em.flush();
    for (const [runId, position] of [
      [mine.id, 0],
      [mine.id, 1],
      [theirs.id, 0],
    ] as const) {
      em.create(RunStepEntity, {
        accountId: ACCOUNT,
        runId,
        position,
        kind: 'send',
        result: 'done',
        reason: 'sent',
        detail: {},
        at: new Date(),
      });
    }
    const update = uuidv7();
    for (const contactId of [LENA, OTHER]) {
      em.create(UpdateDeliveryEntity, {
        accountId: ACCOUNT,
        updateId: update,
        contactId,
        lineId: uuidv7(),
        channel: 'email',
        scheduledAt: new Date(),
        status: 'sent',
        messageId: null,
        cost: 12,
        attempts: 0,
        firstFailedAt: null,
        outcome: null,
        replied: false,
        createdAt: new Date(),
      });
      em.create(GateDecisionEntity, {
        accountId: ACCOUNT,
        messageRef: 'ref',
        contactId,
        checkName: 'consent',
        result: 'send',
        reason: 'consentAgreed',
        detail: {},
        at: new Date(),
      });
    }
    await em.flush();

    const answered = await forgetFlows(t.app.ctx(), {
      type: 'contact',
      id: LENA,
      accountId: ACCOUNT,
      anonymousId: ANON,
    });
    expect(answered.removed).toEqual({ flows: 3 });

    const left = t.app.orm.em.fork();
    expect(await left.count(RunEntity, { subjectId: LENA })).toBe(0);
    expect(await left.count(RunStepEntity, { runId: mine.id })).toBe(0);
    expect(await left.count(RunEntity, { subjectId: OTHER })).toBe(1);
    expect(await left.count(RunStepEntity, { runId: theirs.id })).toBe(1);
    // The totals stay, with nobody's name: the deliveries and decisions are the request's now.
    expect(await left.count(UpdateDeliveryEntity, { contactId: LENA })).toBe(0);
    expect(await left.count(UpdateDeliveryEntity, { contactId: ANON })).toBe(1);
    expect(await left.count(UpdateDeliveryEntity, { contactId: OTHER })).toBe(1);
    expect(await left.count(GateDecisionEntity, { contactId: LENA })).toBe(0);
    expect(await left.count(GateDecisionEntity, { contactId: ANON })).toBe(1);
  });

  it('answers nothing for another subject, and a person in no flow loses nothing', async () => {
    const ctx = t.app.ctx();
    expect(
      await forgetFlows(ctx, { type: 'profile', id: LENA, accountId: ACCOUNT, anonymousId: ANON }),
    ).toEqual({});
    const none = await forgetFlows(ctx, {
      type: 'contact',
      id: uuidv7(),
      accountId: ACCOUNT,
      anonymousId: ANON,
    });
    expect(none.removed).toEqual({ flows: 0 });
  });
});

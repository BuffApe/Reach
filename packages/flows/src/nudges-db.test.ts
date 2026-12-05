// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FlowEntity, RunEntity, RunStepEntity } from './flow-entity.ts';
import migration from './migrations/0020-nudge-playbooks.ts';
import { PlaybookTemplateEntity } from './playbook-entity.ts';
import { SendPauseEntity } from './results-entity.ts';
import flows from './server.ts';
import { asTeammate, asWatcher, identity, seedTeam } from './test/members.ts';
import { answered, nudgeConversations, told } from './test/nudge-conversations.ts';
import { takeNow, wakeNow } from './test/product-flows.ts';
import { messages, waitlistChannels } from './test/waitlist-channels.ts';
import { wallet, welcomeWallet } from './test/welcome-wallet.ts';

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
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
    reach: { package: 'reach-extension', reads: [], hosts: [] },
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

describe('trial and onboarding nudges', () => {
  let test: TestApp;
  let key: string;
  const base = '/v1/ext';
  const accountId = member.accountIds?.[0] as string;
  const trial = `${base}/flows/playbooks/trial-ending`;
  const onboarding = `${base}/flows/playbooks/onboarding`;
  const call = (
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
    locale = 'en',
    actor: typeof member | null = member,
  ) =>
    test.server.inject({
      method,
      url,
      headers: { ...(actor ? actAs(actor) : {}), 'accept-language': locale },
      ...(payload ? { payload } : {}),
    });
  const ok = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  };
  const em = () => test.app.orm.em.fork();
  // What her product sent is started by the worker's own job (C-135), not in the request.
  const event = async (name: string, person: string, over: object = {}) => {
    const id = (
      await ok(
        'POST',
        `${base}/contacts/events`,
        {
          key,
          name,
          person: { name: person, email: `${person}@example.test`, zone: 'UTC' },
          ...over,
        },
        'en',
        null,
      )
    ).personId as string;
    await takeNow(test.app);
    return id;
  };
  const entry = (name: string, person: string) =>
    event(name, person, { consent: { email: 'agreed' } });
  const go = async (runId: string, time = true) => {
    const run = await em().findOneOrFail(RunEntity, { id: runId });
    if (time && run.nextAt && run.nextAt.getTime() > Date.now()) vi.setSystemTime(run.nextAt);
    // A run her product started goes on only on the worker, as the flow (C-135).
    await wakeNow(test.app, {
      run: run.id,
      position: run.position,
      why: run.nextAt ? 'time' : 'start',
    });
    return em().findOneOrFail(RunEntity, { id: runId });
  };
  const runOf = (flowId: string, subjectId: string) =>
    em().findOneOrFail(RunEntity, { flowId, subjectId });
  const mailTo = (name: string) =>
    [...messages.values()].filter((email) => email.to === `${name.toLowerCase()}@example.test`);

  beforeAll(async () => {
    test = await createProductTestApp({
      product,
      modules: [
        ...buffcoreModules(product, { identity }),
        contacts,
        waitlistChannels,
        nudgeConversations,
        welcomeWallet,
        flows,
      ],
    });
    await seedTeam(test);
    (test.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.test';
    await ok('PUT', `${base}/flows/postal-address`, { address: '12 Test Street, Exampleville' });
    ({ key } = await ok('POST', `${base}/contacts/events/source`, { name: 'Test app' }));
    const now = new Date();
    now.setUTCHours(14, 0, 0, 0);
    vi.setSystemTime(now);
    messages.clear();
    answered.clear();
    told.length = 0;
    wallet.cents = 200;
  });
  afterAll(async () => {
    vi.useRealTimers();
    await test?.close();
  });

  it('takes over the earlier trial flow, preserves its runs, and starts once per person', async () => {
    const old = (
      await ok('POST', `${base}/flows/flows`, {
        name: 'Follow up after a trial ends',
        trigger: { kind: 'event', event: 'trial_ended' },
        steps: [{ kind: 'wait', settings: { minutes: 60 } }],
      })
    ).flow.id as string;
    await ok('PUT', `${base}/flows/flows/${old}/state`, { state: 'on' });
    const earlier = await entry('trial_ended', 'Earlier');
    const oldRun = await runOf(old, earlier);
    expect((await ok('GET', trial)).playbook.nudge.takeover).toBe('Follow up after a trial ends');
    expect((await call('PUT', `${trial}/state`, { state: 'on' }, 'en', asWatcher)).statusCode).toBe(
      403,
    );
    const playbook = (await ok('PUT', `${trial}/state`, { state: 'on' }, 'en', asTeammate))
      .playbook;
    expect(playbook.nudge.takenOver).toBe('Follow up after a trial ends');
    expect((await em().findOneOrFail(FlowEntity, { id: old })).state).toBe('paused');
    // The worker started it when it took the event (C-135): it waits its hour.
    expect((await runOf(old, earlier)).state).toBe('waiting');
    await entry('trial_ended', 'Earlier');
    expect(await em().count(RunEntity, { flowId: playbook.flow })).toBe(0);

    const paid = await entry('trial_ended', 'Paid');
    const run = await runOf(playbook.flow, paid);
    expect(run.state).toBe('waiting');
    expect((await runOf(playbook.flow, paid)).nextAt?.getTime()).toBe(Date.now() + 2 * 86400_000);
    await event('order_paid', 'Paid');
    expect((await go(run.id)).state).toBe('ended');
    await entry('trial_ended', 'Paid');
    expect(await em().count(RunEntity, { flowId: playbook.flow, subjectId: paid })).toBe(1);
    expect(mailTo('Paid').map((e) => e.subject)).toEqual(['Your trial has ended']);

    const wrote = await entry('trial_ended', 'Replied');
    const replied = await runOf(playbook.flow, wrote);
    const send = await em().findOneOrFail(RunStepEntity, { runId: replied.id, reason: 'sent' });
    expect(send.detail.message).toBeTruthy();
    answered.add(send.detail.message as string);
    expect((await go(replied.id)).state).toBe('ended');
    expect(told).toEqual([]);
    expect((await ok('GET', trial)).playbook.nudge.progress).toMatchObject({
      entered: 2,
      did: 1,
      replied: 1,
      told: [],
    });

    const managed = `${base}/flows/flows/${playbook.flow}`;
    expect((await ok('GET', managed)).flow.managed).toBe('trial-ending');
    expect(
      (
        await call('POST', `${base}/flows/start`, {
          flow: playbook.flow,
          subject: { kind: 'contact', id: paid },
        })
      ).statusCode,
    ).toBe(409);
    expect((await call('PUT', `${managed}/trigger`, { kind: 'manual' })).statusCode).toBe(409);
    expect((await call('PUT', managed, { name: 'Edited managed flow' })).statusCode).toBe(409);
    await ok('PUT', `${managed}/state`, { state: 'paused' });
    expect((await em().findOneOrFail(FlowEntity, { id: old })).state).toBe('paused');
    expect((await go(oldRun.id)).state).toBe('done');
  });

  it('requires offers consent and only sends the offer to people who also agreed to offers', async () => {
    const p = (await ok('GET', trial)).playbook;
    const steps = p.steps.map(
      ({ id, title, body }: { id: string; title: string; body?: string }) => ({
        id,
        title,
        body,
        ...(id === 'offer' ? { chosen: 'month' } : {}),
      }),
    );
    const blocked = await call('PUT', `${trial}/state`, { state: 'on', steps }, 'es');
    expect(blocked.statusCode, blocked.body).toBe(409);
    expect(blocked.json().message).toContain('ofertas');
    const offers = await event('signed_up', 'Offers', { consent: { email: 'agreed' } });
    await ok('POST', `${base}/contacts/people/${offers}/consent`, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
      topic: 'offers',
    });
    const on = (await ok('PUT', `${trial}/state`, { state: 'on', steps })).playbook;
    // On already: turning it on again changes nothing, and new steps wait until it is off.
    expect((await call('PUT', `${trial}/state`, { state: 'on' })).statusCode).toBe(200);
    expect((await call('PUT', `${trial}/state`, { state: 'on', steps })).statusCode).toBe(409);
    expect(on.steps.find((step: { id: string }) => step.id === 'mail-2').title).toBe(
      'A month on us',
    );
    const ordinary = await entry('trial_ended', 'Ordinary');
    await entry('trial_ended', 'Offers');
    // Each sent the first email when the worker took its event; the wait's end sends the second.
    for (const id of [offers, ordinary]) await go((await runOf(on.flow, id)).id);
    expect(mailTo('Offers').map((e) => e.subject)).toEqual([
      'Your trial has ended',
      'A month on us',
    ]);
    expect(mailTo('Ordinary').map((e) => e.subject)).toEqual(['Your trial has ended']);
    expect(told).toEqual([{ personId: offers, memberId: member.id }]);
    expect((await ok('GET', trial)).playbook.nudge.progress.told).toEqual([
      { id: offers, name: 'Offers' },
    ]);
    const list = await ok('GET', `${base}/flows/playbooks`);
    expect(
      list.items.find((row: { key: string }) => row.key === 'trial-ending').nudgeSummary,
    ).toMatchObject({ told: 1 });
  });

  it('requires a real first note, holds each email in place, and checks again before resuming', async () => {
    expect((await ok('GET', onboarding)).playbook.state).toBe('cannot');
    expect(
      (await call('PUT', `${onboarding}/state`, { state: 'on' }, 'es')).json().message,
    ).toContain('primera nota');
    await ok('POST', `${base}/contacts/events/test`, {});
    expect((await ok('GET', onboarding)).playbook.nudge.needsFirstNote).toBe(true);
    await event('note_created', 'Connected');
    const p = (await ok('PUT', `${onboarding}/state`, { state: 'on' })).playbook;
    const before = await entry('signed_up', 'Before');
    const held = await entry('signed_up', 'Held');
    const finished = await entry('signed_up', 'Finished');
    await event('note_created', 'Before');
    const first = await runOf(p.flow, before);
    const second = await runOf(p.flow, held);
    const third = await runOf(p.flow, finished);
    // Each started its day's wait when the worker took its sign-up (C-135).
    for (const r of [first, second, third]) expect(r.state).toBe('waiting');
    expect((await go(first.id)).state).toBe('ended');
    expect(mailTo('Before')).toEqual([]);

    const paused = em();
    paused.create(SendPauseEntity, { accountId, pausedAt: new Date(), heldBy: 'rule' });
    await paused.flush();
    const duringPause = await go(second.id);
    expect(duringPause.state).toBe('waiting');
    expect((await ok('GET', onboarding)).playbook.nudge.pause).toEqual({ updateId: null });
    await em().nativeDelete(SendPauseEntity, { accountId });
    wallet.cents = 0;
    expect((await go(second.id)).position).toBe(duringPause.position);
    expect(mailTo('Held')).toEqual([]);
    await event('note_created', 'Held');
    wallet.cents = 200;
    expect((await go(second.id)).state).toBe('ended');
    expect(mailTo('Held')).toEqual([]);

    const followUp = await go(third.id);
    expect(mailTo('Finished')).toHaveLength(1);
    expect(followUp.nextAt?.getTime()).toBe(Date.now() + 3 * 86400_000);
    await ok('PUT', `${onboarding}/state`, { state: 'off' });
    expect((await go(third.id)).position).toBe(followUp.position);
    await ok('PUT', `${onboarding}/state`, { state: 'on' });
    expect((await go(third.id)).state).toBe('done');
    expect(mailTo('Finished').map((e) => e.subject)).toEqual([
      'Your first note takes ten seconds',
      'Want a hand getting started?',
    ]);
    expect((await ok('GET', onboarding)).playbook.nudge.progress).toMatchObject({
      did: 2,
      entered: 3,
      spentCents: 0,
      told: [{ id: finished, name: 'Finished' }],
    });
  });

  it('round-trips the catalog migration while preserving installed flow history', async () => {
    const db = em();
    await db.execute(migration.down);
    expect(await db.count(PlaybookTemplateEntity, { key: 'trial' })).toBe(1);
    expect(await db.count(FlowEntity, { playbook: 'trial-ending', state: 'paused' })).toBe(1);
    await db.execute(migration.up);
    const keys = (await ok('GET', `${base}/flows/playbooks`)).items.map(
      (p: { key: string }) => p.key,
    );
    expect(keys).toContain('trial-ending');
    expect(keys).toContain('onboarding');
    expect(keys).not.toContain('trial');
    expect(keys).not.toContain('trial-month-off');
  });
});

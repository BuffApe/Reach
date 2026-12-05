// @vitest-environment node
// Timing you can set (C-138), against a real `contacts` and stand-ins for `channels`, `conversations`
// and `reach`: a flow's stop rules (a reply on by default, her product's events, unsubscribing always),
// a wait until a time on the person's own clock, a Decide on what they did while waiting, who it
// stopped for and why, and the migration both ways; then C-143's: a playbook turned on before C-138
// reads its waits the new way, and nobody a stop took out gets a later step. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { defaultRules } from '@buffcore/modules/rules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FlowEntity, RunEntity, RunStepEntity } from './flow-entity.ts';
import timing from './migrations/0022-timing.ts';
import waitWording from './migrations/0026-wait-wording.ts';
import flows from './server.ts';
import { asWatcher, identity, seedTeam } from './test/members.ts';
import { answered, nudgeConversations } from './test/nudge-conversations.ts';
import { takeNow, wakeNow } from './test/product-flows.ts';
import { wallet, welcomeWallet } from './test/welcome-wallet.ts';

const LINE = '01928c6e-0000-7000-8000-0000000000b1';
const messages: { to: string; subject: string }[] = [];

/** A stand-in for `channels` a flow her product started may use: one line, and what it sent. */
const channels = defineExtension({
  key: 'channels',
  description: 'A stand-in for the sending part, for tests: one email line, and what it was sent.',
  requires: { buffcore: '0.8.34' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.send'],
  contributes: [defaultRules.add({ action: 'channels.send', who: ['machines'], do: 'run' })],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/lines',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.object({
          items: z.array(
            z.object({ id: zId, kind: z.string(), capabilities: z.string(), status: z.string() }),
          ),
        }),
        name: 'list_lines',
        flow: true,
        description: 'A test stand-in that lists one active email line.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({
        items: [{ id: LINE, kind: 'email', capabilities: 'both', status: 'active' }],
      }),
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/channels/send',
        body: z.object({ lineId: zId, to: z.string(), subject: z.string(), body: z.string() }),
        response: z.object({ message: z.object({ id: zId, status: z.string() }) }),
        name: 'send',
        flow: true,
        action: { risk: 'high' },
        description: 'A test stand-in that keeps what it is asked to send and answers sent.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        messages.push({ to: body.to, subject: body.subject });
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
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
    reach: { package: 'reach-extension', reads: [], hosts: [] },
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

/** A receipt, which needs no marketing yes: what a step sends. */
const receipt = (subject: string) => ({
  kind: 'send',
  settings: {
    channel: 'email',
    subject,
    body: `${subject}.`,
    transactional: true,
    contentType: 'receipt',
  },
});
const HOUR = { kind: 'wait', settings: { minutes: 60 } };

describe('timing you can set', () => {
  let test: TestApp;
  let key: string;
  const base = '/v1/ext';
  const call = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, actor = member) =>
    test.server.inject({
      method,
      url,
      headers: actAs(actor),
      ...(payload ? { payload } : {}),
    });
  const ok = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  };
  const em = () => test.app.orm.em.fork();
  /** Her product says something happened to someone; the worker takes it. */
  const event = async (name: string, who: string, zone = 'UTC') => {
    const res = await test.server.inject({
      method: 'POST',
      url: `${base}/contacts/events`,
      payload: {
        key,
        name,
        person: { name: who, email: `${who.toLowerCase()}@example.test`, zone },
        consent: { email: 'agreed' },
      },
    });
    expect(res.statusCode, res.body).toBe(200);
    await takeNow(test.app);
    return res.json().personId as string;
  };
  /** What starts the latest flow: its own event, so no other test's flow starts with it. */
  let start = '';
  let made = 0;
  /** A flow her product starts when someone joins, turned on. */
  const flow = async (steps: object[], stops?: object) => {
    made += 1;
    start = `joined_${made}`;
    const body = await ok('POST', `${base}/flows/flows`, {
      name: `Flow ${made}`,
      trigger: { kind: 'event', event: start },
      steps,
      ...(stops ? { stops } : {}),
    });
    await ok('PUT', `${base}/flows/flows/${body.flow.id}/state`, { state: 'on' });
    return body.flow.id as string;
  };
  /** Someone joins: the latest flow starts for them. */
  const join = (who: string, zone?: string) => event(start, who, zone);
  const runOf = (flowId: string, subjectId: string) =>
    em().findOneOrFail(RunEntity, { flowId, subjectId });
  /** The worker wakes a run when its time comes. */
  const go = async (flowId: string, person: string) => {
    const run = await runOf(flowId, person);
    if (run.nextAt && run.nextAt.getTime() > Date.now()) vi.setSystemTime(run.nextAt);
    await wakeNow(test.app, {
      run: run.id,
      position: run.position,
      why: run.nextAt ? 'time' : 'start',
    });
    return runOf(flowId, person);
  };
  const later = () => vi.setSystemTime(Date.now() + 60_000);
  const subjects = (who: string) =>
    messages
      .filter((one) => one.to === `${who.toLowerCase()}@example.test`)
      .map((one) => one.subject);
  const people = (id: string) => ok('GET', `${base}/flows/flows/${id}/people`);

  beforeAll(async () => {
    test = await createProductTestApp({
      product,
      modules: [
        ...buffcoreModules(product, { identity }),
        contacts,
        channels,
        nudgeConversations,
        welcomeWallet,
        flows,
      ],
    });
    await seedTeam(test);
    (test.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.test';
    await ok('PUT', `${base}/flows/postal-address`, { address: '12 Test Street, Exampleville' });
    ({ key } = await ok('POST', `${base}/contacts/events/source`, { name: 'Test app' }));
    // Friday, 20 November 2026, 2 pm in London: daytime, so quiet hours hold nothing.
    vi.setSystemTime(new Date('2026-11-20T14:00:00Z'));
    wallet.cents = 500;
  });
  afterAll(async () => {
    vi.useRealTimers();
    await test?.close();
  });

  it('keeps each flow’s stop rules, a reply on unless she says, changed while it is on', async () => {
    const id = await flow([receipt('Hello')]);
    const read = async () => (await ok('GET', `${base}/flows/flows/${id}`)).flow;
    expect((await read()).stops).toEqual({ reply: true, events: [] });
    const rules = { reply: false, events: ['order_paid', 'order_paid', 'setup_done'] };
    const changed = (await ok('PUT', `${base}/flows/flows/${id}/stops`, rules)).flow;
    expect(changed.stops).toEqual({ reply: false, events: ['order_paid', 'setup_done'] });
    // A change to its rules never asks for it to be turned on again.
    expect(changed).toMatchObject({ state: 'on', activation: { changedSince: false } });
    expect((await read()).stops.events).toEqual(['order_paid', 'setup_done']);
    const refused = [
      ['Not an event', { reply: true, events: ['Order Paid'] }],
      ['Too many', { reply: true, events: Array.from({ length: 11 }, (_, i) => `e${i}`) }],
    ] as const;
    for (const [why, body] of refused) {
      expect((await call('PUT', `${base}/flows/flows/${id}/stops`, body)).statusCode, why).toBe(
        400,
      );
    }
    expect((await call('PUT', `${base}/flows/flows/${uuidv7()}/stops`, rules)).statusCode).toBe(
      404,
    );
    const watching = await call('PUT', `${base}/flows/flows/${id}/stops`, rules, asWatcher);
    expect(watching.statusCode).toBe(403);
    // Made with the rules she set before it was.
    const made = await ok('POST', `${base}/flows/flows`, {
      name: 'Made with rules',
      steps: [HOUR],
      stops: { reply: true, events: ['upgraded'] },
    });
    expect(made.flow.stops).toEqual({ reply: true, events: ['upgraded'] });
  });

  it('stops for her product’s event from their next step, and says why', async () => {
    const id = await flow([receipt('One'), HOUR, receipt('Two')], {
      reply: true,
      events: ['order_paid'],
    });
    // Paying before they got in is not a reason to stop.
    await event('order_paid', 'Early');
    later();
    const early = await join('Early');
    expect((await go(id, early)).state).toBe('done');
    expect(subjects('Early')).toEqual(['One', 'Two']);

    const theo = await join('Theo');
    later();
    await event('order_paid', 'Theo');
    const run = await go(id, theo);
    expect(run.state).toBe('ended');
    expect(subjects('Theo')).toEqual(['One']);
    const seen = await ok('GET', `${base}/flows/runs/${run.id}`);
    expect(seen.run.steps.at(-1)).toMatchObject({ reason: 'stopEvent', result: 'ended' });
    expect(seen.run.steps.at(-1).text).toContain('order_paid');
    const listed = await people(id);
    expect(listed.stopped).toEqual([
      expect.objectContaining({ id: theo, name: 'Theo', why: 'event', event: 'order_paid' }),
    ]);
    expect((await ok('GET', `${base}/flows/flows/${id}`)).flow.counts).toMatchObject({
      finished: 1,
      replied: 0,
      stopped: 1,
    });
  });

  it('stops when they reply, unless she turned that off', async () => {
    const id = await flow([receipt('First'), HOUR, receipt('Second')]);
    const replied = async (who: string) => {
      const person = await join(who);
      const run = await runOf(id, person);
      const sent = await em().findOneOrFail(RunStepEntity, { runId: run.id, reason: 'sent' });
      answered.add(sent.detail.message as string);
      return person;
    };
    const rory = await replied('Rory');
    expect((await go(id, rory)).state).toBe('ended');
    expect(subjects('Rory')).toEqual(['First']);
    expect((await people(id)).replied).toEqual([expect.objectContaining({ id: rory })]);
    expect((await ok('GET', `${base}/flows/flows/${id}`)).flow.counts.replied).toBe(1);

    await ok('PUT', `${base}/flows/flows/${id}/stops`, { reply: false, events: [] });
    const sid = await replied('Sid');
    expect((await go(id, sid)).state).toBe('done');
    expect(subjects('Sid')).toEqual(['First', 'Second']);
  });

  it('ends for anyone who unsubscribed, on every flow', async () => {
    const news = {
      kind: 'send',
      settings: { channel: 'email', subject: 'News', body: 'Something new.', topic: 'updates' },
    };
    const id = await flow([HOUR, news, receipt('After')], { reply: false, events: [] });
    const una = await join('Una');
    await ok('POST', `${base}/contacts/people/${una}/consent`, {
      channel: 'email',
      state: 'stopped',
      source: 'owner',
    });
    expect((await go(id, una)).state).toBe('ended');
    expect(subjects('Una')).toEqual([]);
    expect((await people(id)).stopped).toEqual([
      expect.objectContaining({ id: una, why: 'unsubscribed', event: null }),
    ]);
  });

  it('waits until a time on their own clock, on a weekday when it says so', async () => {
    vi.setSystemTime(new Date('2026-11-20T14:00:00Z'));
    const id = await flow([
      { kind: 'wait', settings: { at: '09:00', weekdays: true } },
      receipt('Morning'),
    ]);
    // 3 pm on a Friday in Madrid: Monday at 9 there.
    const mia = await join('Mia', 'Europe/Madrid');
    const run = await runOf(id, mia);
    expect(run.nextAt?.toISOString()).toBe('2026-11-23T08:00:00.000Z');
    const listed = await people(id);
    expect(listed.inIt).toEqual([
      expect.objectContaining({
        id: mia,
        nextAt: '2026-11-23T08:00:00.000Z',
        zone: 'Europe/Madrid',
      }),
    ]);
    expect((await go(id, mia)).state).toBe('done');
    expect(subjects('Mia')).toEqual(['Morning']);
  });

  it('ends at a Decide for anyone who did what the wait waited for; the rest get the nudge', async () => {
    vi.setSystemTime(new Date('2026-11-24T14:00:00Z'));
    const id = await flow([
      { kind: 'wait', settings: { event: 'setup_done', withinMinutes: 5 * 1440 } },
      { kind: 'decide', settings: { when: { waited: true }, ifMatch: 'end', otherwise: 'go' } },
      receipt('Finish setup'),
    ]);
    const priya = await join('Priya');
    later();
    // Her product says Priya finished setup: the wait goes on at once, and the Decide ends it.
    await event('setup_done', 'Priya');
    const done = await runOf(id, priya);
    expect(done.state).toBe('ended');
    const steps = await em().find(
      RunStepEntity,
      { runId: done.id },
      { orderBy: { position: 'asc' } },
    );
    expect(steps.map((one) => [one.reason, one.detail])).toEqual([
      ['waitedEvent', { event: 'setup_done' }],
      ['decideEnd', { waited: 'setup_done' }],
    ]);
    const leo = await join('Leo');
    expect((await go(id, leo)).state).toBe('done');
    expect(subjects('Leo')).toEqual(['Finish setup']);
    expect(subjects('Priya')).toEqual([]);
    expect((await people(id)).stopped).toEqual([
      expect.objectContaining({ id: priya, why: 'waited', event: 'setup_done' }),
    ]);
  });

  it('gives the series and the nudges their rules, which turning one on keeps', async () => {
    const stopsOf = async (key: string) =>
      (await ok('GET', `${base}/flows/playbooks/${key}`)).playbook.stops;
    expect(await stopsOf('trial-ending')).toEqual({ reply: true, events: ['order_paid'] });
    expect(await stopsOf('onboarding')).toEqual({ reply: true, events: ['note_created'] });
    const { items } = await ok('GET', `${base}/flows/playbooks`);
    const other = (items as { key: string; audience: string }[]).find(
      (one) =>
        one.audience === 'founders' && !['welcome', 'trial-ending', 'onboarding'].includes(one.key),
    );
    // The welcome series' page needs stand-ins this test has none of; its rules are read in playbook.test.ts.
    expect(await stopsOf(other?.key ?? '')).toBeNull();
    const rules = { reply: false, events: ['order_paid', 'upgraded'] };
    const on = await ok('PUT', `${base}/flows/playbooks/trial-ending/state`, {
      state: 'on',
      stops: rules,
    });
    expect(on.playbook.stops).toEqual(rules);
    expect((await em().findOneOrFail(FlowEntity, { id: on.playbook.flow })).stops).toEqual(rules);
  });

  it('reads a playbook turned on before C-138 with today’s wait words, still on (C-143)', async () => {
    const flowOf = () => em().findOneOrFail(FlowEntity, { playbook: 'trial-ending' });
    const before = await flowOf();
    const runs = await em().count(RunEntity, { flowId: before.id });
    const recipe = before.playbookRecipe ?? [];
    expect(recipe.find((one) => one.id === 'wait')?.title).toBe('Then, 2 days later');
    /** Her recipe as kept, with the wait's title as given, and a step she added that says it too. */
    const keep = (title: string) =>
      em().execute('update flows_flow set playbook_recipe = ?::jsonb where id = ?', [
        JSON.stringify([
          ...recipe.map((one) => (one.id === 'wait' ? { ...one, title } : one)),
          { id: 'step-1', title: 'Wait two days' },
        ]),
        before.id,
      ]);
    const titles = async () =>
      ((await flowOf()).playbookRecipe ?? []).flatMap((one) =>
        one.id === 'wait' || one.id === 'step-1' ? [one.title] : [],
      );
    const read = async () =>
      (
        (await ok('GET', `${base}/flows/playbooks/trial-ending`)).playbook.steps as {
          id: string;
          title: string;
        }[]
      ).find((one) => one.id === 'wait')?.title;
    // As C-138 left it: the words it was turned on with.
    await keep('Wait two days');
    expect(await read()).toBe('Wait two days');
    await em().execute(waitWording.up);
    expect(await read()).toBe('Then, 2 days later');
    // Only the template's own wait changes: a step she added keeps her words.
    expect(await titles()).toEqual(['Then, 2 days later', 'Wait two days']);
    await keep('Espera dos días');
    await em().execute(waitWording.up);
    expect(await titles()).toEqual(['Después, 2 días más tarde', 'Wait two days']);
    // A wait she named herself stays hers.
    await keep('Two days to think');
    await em().execute(waitWording.up);
    expect(await titles()).toEqual(['Two days to think', 'Wait two days']);
    // Down and up again change nothing more.
    await keep('Wait two days');
    await em().execute(waitWording.up);
    await em().execute(waitWording.down);
    expect(await titles()).toEqual(['Then, 2 days later', 'Wait two days']);
    await em().execute(waitWording.up);
    expect(await titles()).toEqual(['Then, 2 days later', 'Wait two days']);
    // Still on, as it was, and nobody in it touched.
    const after = await flowOf();
    expect(after).toMatchObject({ state: 'on', activationId: before.activationId });
    expect(await em().count(RunEntity, { flowId: before.id })).toBe(runs);
    await em().execute('update flows_flow set playbook_recipe = ?::jsonb where id = ?', [
      JSON.stringify(recipe),
      before.id,
    ]);
  });

  it('gives anyone a reply, an event or a Decide took out no later send, alert or decide (C-143)', async () => {
    const ALERT = { kind: 'alert', settings: { text: 'Tell the team' } };
    const DECIDE = {
      kind: 'decide',
      settings: { when: { waited: true }, ifMatch: 'end', otherwise: 'go' },
    };
    /** What the run kept from a place on: each step's kind, result and reason. */
    const keptFrom = async (runId: string, from: number) =>
      (
        await em().find(
          RunStepEntity,
          { runId, position: { $gte: from } },
          { orderBy: { position: 'asc' } },
        )
      ).map((one) => [one.kind, one.result, one.reason]);
    /** Late wakes for the run's own place and the one after it: an ended run does nothing more. */
    const wakeAgain = async (runId: string) => {
      later();
      const run = await em().findOneOrFail(RunEntity, { id: runId });
      for (const position of [run.position, run.position + 1]) {
        await wakeNow(test.app, { run: run.id, position, why: 'time' });
      }
      expect((await em().findOneOrFail(RunEntity, { id: runId })).state).toBe('ended');
    };

    // A reply: it ends at the alert, before the decide and the last email.
    const byReply = await flow([receipt('Hi'), HOUR, ALERT, DECIDE, receipt('Bye')]);
    const rae = await join('Rae');
    const first = await em().findOneOrFail(RunStepEntity, {
      runId: (await runOf(byReply, rae)).id,
      reason: 'sent',
    });
    answered.add(first.detail.message as string);
    const replied = await go(byReply, rae);
    await wakeAgain(replied.id);
    expect(await keptFrom(replied.id, 2)).toEqual([['alert', 'ended', 'stopReply']]);
    expect(subjects('Rae')).toEqual(['Hi']);
    // Someone who didn't reply gets every step: the steps the stop left out were there to run.
    const cal = await join('Cal');
    expect((await go(byReply, cal)).state).toBe('done');
    expect((await keptFrom((await runOf(byReply, cal)).id, 2)).map(([kind]) => kind)).toEqual([
      'alert',
      'decide',
      'send',
    ]);
    expect(subjects('Cal')).toEqual(['Hi', 'Bye']);

    // Her product's event: it ends at the decide, before the alert and the last email.
    const byEvent = await flow([receipt('Hey'), HOUR, DECIDE, ALERT, receipt('Later')], {
      reply: false,
      events: ['order_paid'],
    });
    const eve = await join('Eve');
    later();
    await event('order_paid', 'Eve');
    const paid = await go(byEvent, eve);
    await wakeAgain(paid.id);
    expect(await keptFrom(paid.id, 2)).toEqual([['decide', 'ended', 'stopEvent']]);
    expect(subjects('Eve')).toEqual(['Hey']);

    // A Decide on what they did while waiting: nothing after it, even when the event comes again.
    const byDecide = await flow([
      { kind: 'wait', settings: { event: 'setup_done', withinMinutes: 5 * 1440 } },
      DECIDE,
      ALERT,
      DECIDE,
      receipt('Nudge'),
    ]);
    const dee = await join('Dee');
    later();
    await event('setup_done', 'Dee');
    const decided = await runOf(byDecide, dee);
    expect(decided.state).toBe('ended');
    await event('setup_done', 'Dee');
    await wakeAgain(decided.id);
    expect(await keptFrom(decided.id, 1)).toEqual([['decide', 'ended', 'decideEnd']]);
    expect(subjects('Dee')).toEqual([]);
  });

  it('has a migration that goes down and up again, keeping a stop as an end', async () => {
    const id = await flow([HOUR], { reply: true, events: ['order_paid'] });
    const person = await join('Ola');
    const run = await runOf(id, person);
    const fork = em();
    await fork.execute(
      `insert into flows_run_step (id, account_id, run_id, position, kind, result, reason, detail, at)
       values (?, ?, ?, 9, 'send', 'ended', 'stopReply', '{}', now())`,
      [uuidv7(), run.accountId, run.id],
    );
    await fork.execute(timing.down);
    const [kept] = await fork.execute<{ reason: string }[]>(
      'select reason from flows_run_step where run_id = ? and position = 9',
      [run.id],
    );
    expect(kept?.reason).toBe('decideEnd');
    await expect(fork.execute(`select stops from flows_flow where id = ?`, [id])).rejects.toThrow();
    await fork.execute(timing.up);
    expect((await em().findOneOrFail(FlowEntity, { id })).stops).toBeNull();
    expect((await ok('GET', `${base}/flows/flows/${id}`)).flow.stops).toEqual({
      reply: true,
      events: [],
    });
  });
});

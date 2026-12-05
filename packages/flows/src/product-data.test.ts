// @vitest-environment node
// Your product's data in every email (C-135), against a real `contacts` and stand-ins for `channels` and
// `reach`: an event her product sends starts her own flow on the worker, as the flow she turned on; what
// it carried fills her template, each variable with its own fallback; one with neither holds the send,
// names it and is listed as waiting. Made-up people only.

import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { defaultRules } from '@buffcore/modules/rules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { AppError, BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FlowEntity, RunEntity, RunStepEntity } from './flow-entity.ts';
import refusedStep from './migrations/0024-refused-step.ts';
import { PendingEntity } from './pending-entity.ts';
import flows from './server.ts';
import { takePendingJob } from './take-pending.ts';
import { openingOf } from './template-views.ts';
import { takeNow } from './test/product-flows.ts';
import { wallet, welcomeWallet } from './test/welcome-wallet.ts';

const NOBODY = '01928c6e-0000-7000-8000-00000000dead';
const LINE = '01928c6e-0000-7000-8000-0000000000b1';
const messages: { to: string; subject: string; body: string }[] = [];
/** Whether the line is someone's own address, and whether `channels` refuses what it is asked to send. */
const line = { personal: false, refuse: false };

/** A stand-in for `channels` that a flow her product started may use: one line, and what it sent. */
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
            z.object({
              id: zId,
              kind: z.string(),
              capabilities: z.string(),
              status: z.string(),
              personal: z.boolean(),
            }),
          ),
        }),
        name: 'list_lines',
        flow: true,
        description: 'A test stand-in that lists one active email line.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({
        items: [
          {
            id: LINE,
            kind: 'email',
            capabilities: 'both',
            status: 'active',
            personal: line.personal,
          },
        ],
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
        // Someone's own address with no yes from its owner, as `channels` refuses it (C-113), or another refusal.
        if (line.refuse) {
          throw new AppError({
            code: 'forbidden',
            status: 403,
            messageKey: 'channels.errors.sendAsNotAllowed',
          });
        }
        messages.push(body);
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
    reach: { package: 'reach-extension', reads: [], hosts: [] },
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

interface Waiting {
  run: string;
  flow: { id: string; name: string };
  event: string | null;
  person: string;
  template: { id: string; name: string } | null;
  name: string;
}

describe('your product’s data in every email', () => {
  let test: TestApp;
  let key = '';
  const base = '/v1/ext';
  const call = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, signedIn = true) =>
    test.server.inject({
      method,
      url,
      headers: signedIn ? actAs(member) : {},
      ...(payload ? { payload } : {}),
    });
  const ok = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  };
  const em = () => test.app.orm.em.fork();
  /** Her product sends an event with only its key; the worker takes it. */
  const sends = async (name: string, who: string, properties: object, take = true) => {
    const body = await ok(
      'POST',
      `${base}/contacts/events`,
      {
        key,
        name,
        person: {
          name: `${who.charAt(0).toUpperCase()}${who.slice(1)} Example`,
          email: `${who}@example.test`,
          zone: 'UTC',
        },
        consent: { email: 'agreed' },
        properties,
      },
      false,
    );
    if (take) await takeNow(test.app);
    return body.personId as string;
  };
  const mailTo = (who: string) => messages.filter((one) => one.to === `${who}@example.test`);
  /** A receipt template and her own flow that sends it when her product says an order was paid. */
  const receiptFlow = async (event: string, body: string, fallbacks: object = {}) => {
    const made = await ok('POST', `${base}/flows/templates`, {
      purpose: 'transactional',
      name: `Receipt for ${event}`,
      subject: 'Your receipt',
      body,
      fallbacks,
    });
    const flow = await ok('POST', `${base}/flows/flows`, {
      name: `When ${event}`,
      trigger: { kind: 'event', event },
      steps: [
        {
          kind: 'send',
          settings: {
            channel: 'email',
            template: made.template.id,
            transactional: true,
            contentType: 'receipt',
          },
        },
      ],
    });
    return { template: made.template.id as string, flow: flow.flow.id as string };
  };
  const on = (flow: string) => ok('PUT', `${base}/flows/flows/${flow}/state`, { state: 'on' });

  beforeAll(async () => {
    test = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, channels, welcomeWallet, flows],
    });
    (test.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.test';
    await ok('PUT', `${base}/flows/postal-address`, { address: '12 Test Street, Exampleville' });
    ({ key } = await ok('POST', `${base}/contacts/events/source`, { name: 'Test app' }));
    // Daytime where they are, so quiet hours hold nothing.
    const now = new Date();
    now.setUTCHours(14, 0, 0, 0);
    vi.setSystemTime(now);
    wallet.cents = 200;
  });
  afterAll(async () => {
    vi.useRealTimers();
    await test?.close();
  });

  it('lists no templates and nothing waiting before her first', async () => {
    expect(await ok('GET', `${base}/flows/templates`)).toEqual({ templates: [] });
    expect(await ok('GET', `${base}/flows/waiting`)).toEqual({ items: [] });
  });

  it('fills her template from the event, on the worker, as the flow she turned on', async () => {
    const { flow } = await receiptFlow(
      'order_paid',
      'Hi {first name}, your {plan} plan is on. You paid {order total}. {coupon}',
      { coupon: 'Thanks for being here.' },
    );
    const turned = (await on(flow)).flow;
    expect(turned.activation).toMatchObject({ by: member.id, changedSince: false });
    // A property named as one of Reach's own marks is not hers to set.
    const person = await sends('order_paid', 'dana', { plan: 'Pro', order_total: 24, nudge: 'x' });
    const [mail] = mailTo('dana');
    expect(mail?.body).toContain(
      'Hi Dana, your Pro plan is on. You paid 24. Thanks for being here.',
    );
    const [run] = await em().find(RunEntity, { flowId: flow, subjectId: person });
    expect(run).toMatchObject({ state: 'done', data: { plan: 'Pro', order_total: 24 } });
    expect(run?.data.nudge).toBeUndefined();
    expect(run?.data.event).toMatch(/^[0-9a-f-]{36}$/);
    expect(await em().count(PendingEntity, {})).toBe(0);
  });

  it('holds a send whose variable has no value and no fallback, names it, and lists it as waiting', async () => {
    const { flow, template } = await receiptFlow('plan_chosen', 'Your {plan} plan is ready.');
    await on(flow);
    const person = await sends('plan_chosen', 'sam', { seats: 3 });
    expect(mailTo('sam')).toEqual([]);
    const [run] = await em().find(RunEntity, { flowId: flow, subjectId: person });
    expect(run?.state).toBe('held');
    const seen = await ok('GET', `${base}/flows/runs/${run?.id}`);
    expect(seen.run.steps[0]).toMatchObject({ reason: 'variableEmpty' });
    expect(seen.run.steps[0].text).toContain('“plan”');
    const { items } = (await ok('GET', `${base}/flows/waiting`)) as { items: Waiting[] };
    expect(items).toContainEqual(
      expect.objectContaining({
        run: run?.id,
        flow: { id: flow, name: 'When plan_chosen' },
        person,
        template: { id: template, name: 'Receipt for plan_chosen' },
        name: 'plan',
        event: run?.data.event,
      }),
    );
    // Not signed in, nothing is listed.
    expect((await call('GET', `${base}/flows/waiting`, undefined, false)).statusCode).toBe(401);
  });

  it('skips a send refused from someone’s own address, says why on the run’s page, and goes on', async () => {
    const made = await ok('POST', `${base}/flows/templates`, {
      purpose: 'transactional',
      name: 'Seat added',
      subject: 'Your seat',
      body: 'Your seat is ready.',
    });
    const flow = (
      await ok('POST', `${base}/flows/flows`, {
        name: 'When seat_added',
        trigger: { kind: 'event', event: 'seat_added' },
        steps: [
          {
            kind: 'send',
            settings: { channel: 'email', template: made.template.id, transactional: true },
          },
          { kind: 'tag', settings: { tag: 'seated' } },
        ],
      })
    ).flow.id as string;
    await on(flow);
    vi.setSystemTime(Date.now() + 60_000);
    const runs: Record<string, string | undefined> = {};
    for (const who of ['owned', 'closed']) {
      Object.assign(line, { personal: who === 'owned', refuse: true });
      const person = await sends('seat_added', who, {});
      Object.assign(line, { personal: false, refuse: false });
      const [run] = await em().find(RunEntity, { flowId: flow, subjectId: person });
      runs[who] = run?.id;
      // Not stuck on the send: skipped, and the run went on to its tag.
      expect(run?.state).toBe('done');
      const seen = await ok('GET', `${base}/flows/runs/${run?.id}`);
      expect(seen.run.steps[0]).toMatchObject({ result: 'skipped', reason: 'refused' });
      expect(seen.run.steps[1]).toMatchObject({ result: 'done', reason: 'tagged' });
      const said = seen.run.steps[0].text as string;
      if (who === 'owned') expect(said).toContain('someone’s own address');
      // Any other refusal says the email was refused, never that the address was the cause.
      else expect(said).toBe('Not sent: the email was refused, so it couldn’t be sent.');
    }
    const spanish = await test.server.inject({
      method: 'GET',
      url: `${base}/flows/runs/${runs.owned}`,
      headers: { ...actAs(member), 'accept-language': 'es' },
    });
    expect(spanish.json().run.steps[0].text).toContain('dirección propia de alguien');
    const closedEs = await test.server.inject({
      method: 'GET',
      url: `${base}/flows/runs/${runs.closed}`,
      headers: { ...actAs(member), 'accept-language': 'es' },
    });
    expect(closedEs.json().run.steps[0].text).toBe(
      'No se envió: el correo fue rechazado, así que no se pudo enviar.',
    );
    expect(mailTo('owned')).toEqual([]);
  });

  it('round-trips the refused step’s migration, keeping a refused step as one that could not ask', async () => {
    const db = em();
    const step = await db.findOneOrFail(RunStepEntity, { reason: 'refused' });
    await db.execute(refusedStep.down);
    const reasonOf = async () =>
      (await db.execute('select reason from flows_run_step where id = ?', [step.id]))[0]?.reason;
    expect(await reasonOf()).toBe('noAccess');
    await db.execute(refusedStep.up);
    await db.execute('update flows_run_step set reason = ? where id = ?', ['refused', step.id]);
    expect(await reasonOf()).toBe('refused');
  });

  it('starts nothing from an event that came before the flow was turned on', async () => {
    const { flow } = await receiptFlow('trial_started', 'Welcome.');
    await sends('trial_started', 'early', {}, false);
    vi.setSystemTime(Date.now() + 60_000);
    await on(flow);
    await takeNow(test.app);
    expect(await em().count(RunEntity, { flowId: flow })).toBe(0);
    await sends('trial_started', 'late', {});
    expect(await em().count(RunEntity, { flowId: flow })).toBe(1);
  });

  it('starts a flow only from where it says it starts: her waitlist’s waitlist_joined is not her product’s (C-136)', async () => {
    const made = await ok('POST', `${base}/flows/templates`, {
      purpose: 'transactional',
      name: 'Welcome to the list',
      subject: 'You’re on the list',
      body: 'Hi {first name}, you’re number {position} on {waitlist}. {referred by}',
    });
    const flowOf = async (name: string, trigger: object) =>
      (
        await ok('POST', `${base}/flows/flows`, {
          name,
          trigger,
          steps: [
            {
              kind: 'send',
              settings: { channel: 'email', template: made.template.id, transactional: true },
            },
          ],
        })
      ).flow.id as string;
    const fromList = await flowOf('Waitlist welcome', {
      kind: 'event',
      event: 'waitlist_joined',
      from: 'waitlist',
    });
    const fromProduct = await flowOf('Product says joined', {
      kind: 'event',
      event: 'waitlist_joined',
    });
    await on(fromList);
    await on(fromProduct);
    vi.setSystemTime(Date.now() + 60_000);
    // Her product says it once: only the product's flow starts.
    const lee = await sends('waitlist_joined', 'lee', {});
    expect(await em().count(RunEntity, { flowId: fromList })).toBe(0);
    expect(await em().count(RunEntity, { flowId: fromProduct, subjectId: lee })).toBe(1);
    // Her waitlist says it for Lee too: only the waitlist's, once for one ref.
    const start = {
      name: 'waitlist_joined',
      origin: 'waitlist',
      source: uuidv7(),
      ref: 'waitlist:lee-place',
      personId: lee,
      created: false,
      properties: { position: 7, waitlist: 'Lumen Teams', referred_by: 'Ana' },
    };
    expect(await ok('POST', `${base}/contacts/events/start`, start)).toEqual({ kept: true });
    expect(await ok('POST', `${base}/contacts/events/start`, start)).toEqual({ kept: false });
    await takeNow(test.app);
    const runs = await em().find(RunEntity, { flowId: fromList });
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ subjectId: lee, state: 'done' });
    expect(await em().count(RunEntity, { flowId: fromProduct })).toBe(1);
    expect(mailTo('lee').at(-1)?.body).toContain('Hi Lee, you’re number 7 on Lumen Teams. Ana');
  });

  it('takes an event waiting from before C-136, which names no origin, as her product’s', async () => {
    const { flow } = await receiptFlow('upgraded_before', 'Upgraded.');
    await on(flow);
    vi.setSystemTime(Date.now() + 60_000);
    const person = await sends('upgraded_before', 'old', {}, false);
    // The row as the release before wrote it: the same, without `origin`.
    const pending = em();
    await pending.nativeDelete(PendingEntity, {});
    pending.create(PendingEntity, {
      accountId: member.accountIds?.[0] as string,
      kind: 'event',
      personId: person,
      payload: {
        name: 'upgraded_before',
        eventId: uuidv7(),
        created: false,
        at: new Date().toISOString(),
        properties: {},
      },
      createdAt: new Date(),
    });
    await pending.flush();
    await takeNow(test.app);
    expect(await em().count(RunEntity, { flowId: flow, subjectId: person })).toBe(1);
  });

  it('asks to be turned on again once changed, and lets a wake for no run go', async () => {
    const { flow } = await receiptFlow('renewed', 'Renewed.');
    await on(flow);
    await ok('PUT', `${base}/flows/flows/${flow}/state`, { state: 'paused' });
    vi.setSystemTime(Date.now() + 60_000);
    await ok('PUT', `${base}/flows/flows/${flow}`, { name: 'When it renews' });
    const read = async () => (await ok('GET', `${base}/flows/flows/${flow}`)).flow;
    expect((await read()).activation.changedSince).toBe(true);
    await on(flow);
    expect((await read()).activation.changedSince).toBe(false);
    const stored = await em().findOneOrFail(FlowEntity, { id: flow });
    // What a request handed on for a run that is gone, or that it can't read, is let go.
    const pending = em();
    for (const payload of [{ run: NOBODY, position: 0, why: 'time' }, { nonsense: true }]) {
      pending.create(PendingEntity, {
        accountId: stored.accountId,
        kind: 'wake',
        personId: null,
        payload,
        createdAt: new Date(),
      });
    }
    await pending.flush();
    await takeNow(test.app);
    expect(await em().count(PendingEntity, {})).toBe(0);
    // The five-second job takes the same way.
    await takePendingJob.run({}, test.app.ctx());
  });

  it('shows a Send step the start of a template’s words, cut at a word', () => {
    expect(openingOf('  Hi {first name}.\nMore below.')).toBe('Hi {first name}.');
    const long = `${'word '.repeat(40)}end`;
    const cut = openingOf(long);
    expect(cut.endsWith('word…')).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(161);
    expect(openingOf('x'.repeat(200))).toBe('x…');
  });
});

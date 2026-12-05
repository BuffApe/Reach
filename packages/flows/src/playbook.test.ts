// @vitest-environment node
// The playbook frame (C-033), against a real `contacts` and a stand-in for `channels`: the list, one
// playbook read as a recipe, turning one on as a flow made from the recipe she sees (her pick, her steps,
// her email), turning it off and on again, and every send through the gate. Made-up people only.

import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { defaultRules } from '@buffcore/modules/rules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FlowEntity, RunEntity, StepEntity } from './flow-entity.ts';
import playbooks from './migrations/0014-playbooks.ts';
import welcomeSeries from './migrations/0017-welcome-series.ts';
import { subjectOf } from './playbook-flow.ts';
import flows from './server.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { checkinEn, checkinEs } from './test/checkin-catalog.ts';
import { takeNow, wakeNow } from './test/product-flows.ts';
import { wallet, welcomeWallet } from './test/welcome-wallet.ts';

const LINE = '01928c6e-0000-7000-8000-0000000000b1';
/** What `channels` was asked to send. */
const messageIds = new Map<string, string>();
const opened = new Set<string>();
const sent: { to: string; subject: string; body: string; personId?: string | undefined }[] = [];

const channels = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the sending part, for tests: it lists one email line and keeps what it was asked to send.',
  requires: { buffcore: '0.8.16' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.send', 'channels.message_opens'],
  // As `channels` does (C-135): a flow her product started may send.
  contributes: [defaultRules.add({ action: 'channels.send', who: ['machines'], do: 'run' })],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/message-opens',
        query: z.object({ ids: z.string() }),
        response: z.object({ opened: z.array(zId) }),
        name: 'message_opens',
        flow: true,
        description: 'Returns opened IDs from the fixture for this request.',
        closedBecause: 'A test stand-in.',
      }),
      async ({ query }) => ({ opened: query.ids.split(',').filter((id) => opened.has(id)) }),
    ),
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/lines',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.object({
          items: z.array(
            z.object({
              id: z.string(),
              kind: z.string(),
              capabilities: z.string(),
              status: z.string(),
            }),
          ),
          nextCursor: z.string().nullable(),
        }),
        name: 'list_lines',
        flow: true,
        description: 'A test stand-in that lists one active email line.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({
        items: [{ id: LINE, kind: 'email', capabilities: 'both', status: 'active' }],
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
        response: z.object({ message: z.object({ status: z.string(), id: zId }) }),
        name: 'send',
        flow: true,
        action: { risk: 'high' },
        description: 'A test stand-in that keeps what it is asked to send and answers sent.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        sent.push({ to: body.to, subject: body.subject, body: body.body, personId: body.personId });
        const id = uuidv7();
        messageIds.set(body.to, id);
        return { message: { status: 'sent', id } };
      },
    ),
  ],
});

const productConfig = {
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  extensions: {
    contacts: {
      package: 'contacts-extension',
      reads: ['contact'],
      hosts: ['connect.stripe.com', 'api.stripe.com'],
      places: ['api.stripe.com'],
    },
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  },
} as const;

const product = defineProduct({
  ...productConfig,
  features: ['api-keys'],
});

interface Step {
  id: string;
  kind: string;
  title: string;
  detail?: string;
  body?: string;
  options?: { id: string; label: string }[];
  chosen?: string;
}
interface Playbook {
  key: string;
  name: string;
  state: string;
  sent: number;
  steps: Step[];
  reach: { who: string; short: string };
  reachBy: Record<string, { who: string; short: string }>;
  words: string;
  channel: string;
  flow: string | null;
  counts: { inIt: number; finished: number; held: number; sent: number; skipped: number };
  need: { topic: string; agreed: number; askable: number } | null;
  nudge?: { offerNeed: { topic: string; agreed: number; askable: number } | null };
}

const welcomeAi: AiConfig = {
  classes: { flows: { providers: ['anthropic'] } },
  profiles: {
    'flows.write_welcome_series': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 1000, timeoutMs: 20_000 },
    },
  },
  fixtures: {
    'flows.write_welcome_series': ['en', 'es'].map((language) => ({
      when: { language },
      output: {
        emails: (language === 'en'
          ? ['Welcome', 'Try this', 'First week']
          : ['Bienvenida', 'Prueba esto', 'Primera semana']
        ).map((subject) => ({
          subject,
          body: language === 'en' ? 'Tell me how it goes.' : 'Cuéntame cómo te va.',
        })),
      },
      usage: { inputTokens: 100, outputTokens: 100 },
    })),
  },
};

describe('the welcome series', () => {
  const made = defineProduct({
    ...productConfig,
    features: ['api-keys', 'ai'],
    extensions: {
      ...productConfig.extensions,
      reach: { package: 'reach-extension', reads: [], hosts: [] },
    },
  });
  let test: TestApp;
  const welcome = '/v1/ext/flows/playbooks/welcome';
  const call = (
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
    locale = 'en',
    signedIn = true,
  ) =>
    test.server.inject({
      method,
      url,
      headers: { ...(signedIn ? actAs(member) : {}), 'accept-language': locale },
      ...(payload ? { payload } : {}),
    });
  const ok = async (...args: Parameters<typeof call>) => {
    const res = await call(...args);
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  };
  let key: string;
  // A sign-up her product sent starts its runs on the worker's own job (C-135).
  const signup = async (name: string, consent?: 'agreed' | 'not-agreed', zone = 'UTC') => {
    const id = (
      await ok(
        'POST',
        '/v1/ext/contacts/events',
        {
          key,
          name: 'signed_up',
          person: { name, email: `${name}@example.com`, zone },
          ...(consent ? { consent: { email: consent } } : {}),
        },
        'en',
        false,
      )
    ).personId as string;
    await takeNow(test.app);
    return id;
  };
  const runOf = (id: string) => test.app.orm.em.fork().findOneOrFail(RunEntity, { subjectId: id });
  const wake = async (id: string, now?: Date) => {
    const run = await runOf(id);
    const clock = now ?? run.nextAt;
    if (clock) vi.setSystemTime(clock);
    // A run her product started goes on only on the worker, as the flow (C-135).
    await wakeNow(test.app, {
      run: run.id,
      position: run.position,
      why: run.nextAt ? 'time' : 'start',
    });
    return runOf(id);
  };

  beforeAll(async () => {
    test = await createProductTestApp({
      product: made,
      modules: [
        ...buffcoreModules(made, { ai: welcomeAi }),
        contacts,
        channels,
        welcomeWallet,
        flows,
      ],
    });
    (test.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.com';
    await ok('PUT', '/v1/ext/flows/postal-address', { address: '12 Test Street, Exampleville' });
  });
  afterAll(() => test?.close());
  afterEach(() => vi.useRealTimers());

  it('replaces the catalog row, requires real sign-ups, and fills three distinct emails in both languages', async () => {
    const list = await ok('GET', '/v1/ext/flows/playbooks');
    expect(list.items[0]).toMatchObject({ key: 'welcome', state: 'cannot', needsSignUps: true });
    expect(list.items.some((item: { key: string }) => item.key === 'checkin')).toBe(false);
    const refused = await call('PUT', `${welcome}/state`, { state: 'on' }, 'es');
    expect(refused.statusCode, refused.body).toBe(409);
    expect(refused.json().message).toContain('todavía no envía registros');
    ({ key } = await ok('POST', '/v1/ext/contacts/events/source', { name: 'Example product' }));
    await ok('POST', '/v1/ext/contacts/events/test', {});
    expect((await ok('GET', welcome)).playbook).toMatchObject({ state: 'cannot' });
    await signup('Before', 'agreed');
    const en = (await ok('GET', welcome)).playbook;
    const es = (await ok('GET', welcome, undefined, 'es')).playbook;
    expect(en.steps.filter((step: Step) => step.body).map((step: Step) => step.title)).toEqual([
      'Send “Welcome”',
      'Send “Try this”',
      'Send “First week”',
    ]);
    expect(es.steps.filter((step: Step) => step.body).map((step: Step) => step.title)).toEqual([
      'Enviar “Bienvenida”',
      'Enviar “Prueba esto”',
      'Enviar “Primera semana”',
    ]);
  });

  it('takes over the old flow, gates new sign-ups, and pauses and resumes the open-based series', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-28T14:00:00Z'));
    sent.length = 0;
    const old = (
      await ok('POST', '/v1/ext/flows/flows', {
        name: 'Welcome new people',
        trigger: { kind: 'event', event: 'signed_up' },
        steps: [
          {
            kind: 'send',
            settings: { channel: 'email', topic: 'updates', subject: 'Old welcome', body: 'Hello' },
          },
        ],
      })
    ).flow.id;
    await ok('PUT', `/v1/ext/flows/flows/${old}/state`, { state: 'on' });
    expect((await ok('GET', welcome)).playbook.welcome.takeover).toBe('Welcome new people');
    const on = (await ok('PUT', `${welcome}/state`, { state: 'on' })).playbook;
    expect(on.welcome.takenOver).toBe('Welcome new people');
    // The series stops when they reply now (C-138), as every flow does unless she says.
    expect(on.stops).toEqual({ reply: true, events: [] });
    expect(on.counts.sent).toBe(0);
    const flow = (await ok('GET', `/v1/ext/flows/flows/${on.flow}`)).flow;
    const templates = flow.steps
      .filter((step: { kind: string }) => step.kind === 'send')
      .map((step: { settings: { template: string } }) => step.settings.template);
    expect(new Set(templates).size).toBe(3);
    expect((await ok('GET', `/v1/ext/flows/flows/${old}`)).flow.state).toBe('paused');

    const regular = await signup('Regular', 'agreed');
    const manual = await call('POST', '/v1/ext/flows/start', {
      flow: on.flow,
      subject: { kind: 'contact', id: regular },
    });
    expect(manual.statusCode, manual.body).toBe(409);
    const unopened = await signup('Unopened', 'agreed');
    const withoutYes = await signup('WithoutYes');
    const night = await signup('Night', 'agreed', 'Pacific/Honolulu');
    await signup('Before', 'agreed');
    expect(await test.app.orm.em.fork().count(RunEntity, { flowId: on.flow })).toBe(4);
    // Each went as far as it could when the worker took its sign-up (C-135).
    expect((await runOf(regular)).nextAt?.toISOString()).toBe('2026-11-30T14:00:00.000Z');
    expect(await wake(regular, new Date('2026-11-28T14:01:00Z'))).toMatchObject({
      state: 'waiting',
      nextAt: new Date('2026-11-30T14:00:00Z'),
    });
    expect((await runOf(unopened)).state).toBe('waiting');
    expect((await runOf(withoutYes)).state).toBe('ended');
    expect((await runOf(night)).nextAt?.toISOString()).toBe('2026-11-28T18:00:00.000Z');
    expect(sent.map((one) => one.subject)).toEqual(['Welcome', 'Welcome']);

    const firstId = messageIds.get('regular@example.com');
    expect(firstId).toBeTruthy();
    if (firstId) opened.add(firstId);
    const switched = (await ok('PUT', `/v1/ext/flows/flows/${on.flow}/state`, { state: 'paused' }))
      .flow;
    expect(switched).toMatchObject({ state: 'paused', managed: 'welcome' });
    await signup('WhilePaused', 'agreed');
    expect((await wake(regular)).state).toBe('waiting');
    expect(sent).toHaveLength(2);
    const resumed = (await ok('PUT', `/v1/ext/flows/flows/${on.flow}/state`, { state: 'on' })).flow;
    expect(resumed).toMatchObject({ state: 'on', managed: 'welcome' });
    expect((await wake(regular)).nextAt?.toISOString()).toBe('2026-12-05T14:00:00.000Z');
    expect((await wake(unopened)).state).toBe('ended');
    expect((await wake(regular)).state).toBe('done');
    expect(sent.map((one) => one.subject)).toEqual([
      'Welcome',
      'Welcome',
      'Try this',
      'First week',
    ]);
    const detail = (await ok('GET', welcome)).playbook;
    expect(detail.welcome.progress).toMatchObject({
      notAgreed: 1,
      neverOpened: ['Unopened'],
      emails: [
        { sent: 2, opened: 1 },
        { sent: 1, opened: 0 },
        { sent: 1, opened: 0 },
      ],
    });
    expect(detail.counts).toMatchObject({ sent: 4, skipped: 1 });
    expect((await ok('GET', `/v1/ext/flows/flows/${old}`)).flow.state).toBe('paused');
  });

  it('waits without skipping when the balance is empty and sends after a top-up, with the open step removed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-07T14:00:00Z'));
    await ok('PUT', `${welcome}/state`, { state: 'off' });
    const p = (await ok('GET', welcome)).playbook;
    const noEmail = await call('PUT', `${welcome}/state`, {
      state: 'on',
      steps: p.steps.filter((step: Step) => step.id === 'when' || step.id.startsWith('wait-')),
    });
    expect(noEmail.statusCode, noEmail.body).toBe(400);
    expect(noEmail.json().messageKey).toBe('flows.errors.playbookEmpty');
    await ok('PUT', `${welcome}/state`, {
      state: 'on',
      steps: p.steps
        .filter((step: Step) => step.id !== 'opened')
        .map((step: Step) =>
          step.id === 'mail-1' ? { ...step, body: 'Try a note before tomorrow.' } : step,
        ),
    });
    wallet.cents = 0;
    const id = await signup('Waiting', 'agreed');
    const prior = sent.length;
    const held = await runOf(id);
    expect(held).toMatchObject({ state: 'waiting', data: { waitWhy: 'costZero' } });
    expect(sent).toHaveLength(prior);
    wallet.cents = 200;
    expect((await wake(id)).state).toBe('waiting');
    expect((await wake(id)).state).toBe('waiting');
    expect((await wake(id)).state).toBe('done');
    expect(sent[prior]?.body).toContain('Try a note before tomorrow.');
    expect(sent.slice(prior).map((one) => one.subject)).toEqual([
      'Welcome',
      'Try this',
      'First week',
    ]);
  });
});

describe('the playbook frame', () => {
  let t: TestApp;
  beforeAll(async () => {
    sent.length = 0;
    opened.clear();
    messageIds.clear();
    const historicalFlows = {
      ...flows,
      catalog: {
        en: { ...flows.catalog?.en, ...checkinEn },
        es: { ...flows.catalog?.es, ...checkinEs },
      },
    };
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, channels, historicalFlows],
    });
    // Run the original frame scenarios against the historical template before the welcome swap.
    await t.app.orm.em.fork().execute(welcomeSeries.down);
    // The link at an email's foot is the app's own address, made whole with the path `contacts` gives.
    (t.app.env as { APE_APP_URL: string }).APE_APP_URL = 'https://app.example.com';
    // A marketing email waits for the business's postal address.
    const saved = await call('PUT', '/v1/ext/flows/postal-address', {
      address: '12 Test Street\nExampleville',
    });
    expect(saved.statusCode, saved.body).toBe(200);
  });
  afterAll(() => t?.close());
  afterEach(() => vi.useRealTimers());

  const call = (
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
    headers: object = actAs(member),
  ) =>
    t.server.inject({
      method,
      url,
      headers: headers as Record<string, string>,
      ...(payload ? { payload } : {}),
    });
  const ok = async (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) => {
    const res = await call(method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json();
  };
  const read = async (key: string): Promise<Playbook> =>
    (await ok('GET', `/v1/ext/flows/playbooks/${key}`)).playbook;
  const setState = (key: string, body: object) =>
    call('PUT', `/v1/ext/flows/playbooks/${key}/state`, body);
  const turnOn = async (key: string, steps?: object[]): Promise<Playbook> => {
    const res = await setState(key, { state: 'on', ...(steps ? { steps } : {}) });
    expect(res.statusCode, res.body).toBe(200);
    return res.json().playbook;
  };
  const em = () => t.app.orm.em.fork();

  let n = 0;
  const person = async (agreed = true) => {
    n += 1;
    const made = await ok('POST', '/v1/ext/contacts/people', {
      name: `Person ${n}`,
      email: `playbook${n}@example.com`,
      zone: 'Europe/London',
    });
    if (agreed) {
      // A yes to email, and a yes to "Product updates", which an import or an event writes for a person.
      for (const topic of [undefined, 'updates']) {
        await ok('POST', `/v1/ext/contacts/people/${made.person.id}/consent`, {
          channel: 'email',
          state: 'agreed',
          source: 'owner',
          ...(topic ? { topic } : {}),
        });
      }
    }
    return made.person.id as string;
  };

  it('lists the founding team’s playbooks, the two starters and the ones for after the first release', async () => {
    const list = await ok('GET', '/v1/ext/flows/playbooks');
    expect(list.items.map((p: Playbook) => [p.key, p.state])).toEqual([
      ['triage', 'starter'],
      ['check', 'starter'],
      ['checkin', 'ready'],
      ['beta-feedback', 'ready'],
      ['review', 'later'],
      ['winback', 'later'],
      ['missed', 'later'],
      ['launch', 'ready'],
      ['investor', 'ready'],
      ['trial-ending', 'ready'],
      ['onboarding', 'cannot'],
    ]);
    expect(list.on).toBe(2);
    expect(list.items[2]).toMatchObject({
      name: 'First-week check-in',
      icon: 'sprout',
      audience: 'founders',
      sent: 0,
    });
    expect(list.items[6]).toMatchObject({ audience: 'small-business', icon: 'bell' });
    // Looking at them starts nothing and sends nothing.
    expect((await ok('GET', '/v1/ext/flows/flows')).items).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('reads one as a short recipe, in her language, with her business named and who it reaches', async () => {
    const one = await read('checkin');
    expect(one.steps.map((s) => [s.id, s.kind])).toEqual([
      ['when', 'when'],
      ['wait', 'do'],
      ['who', 'decide'],
      ['mail', 'do'],
      ['tell', 'do'],
    ]);
    expect(one.steps[0]).toMatchObject({
      title: 'Someone joins your list',
      detail: 'From now on: nobody already on it gets this',
    });
    expect(one.steps[2]).toMatchObject({ chosen: 'quiet' });
    expect(one.steps[2]?.options?.map((o) => o.id)).toEqual(['quiet', 'all']);
    // The business is not read yet, so it says "your business"; the email's variables stay variables.
    expect(one.steps[3]?.title).toBe('Send "Your first week with your business"');
    expect(one.steps[3]?.body).toContain('Hi {first name}, you have had {product} a week.');
    expect(one.reach.short).toBe('Anyone who joins from now on');
    expect(one.reachBy.quiet?.short).toBe('Who joins from now on and has not written');
    expect(one.flow).toBeNull();
    expect(one.counts).toEqual({ inIt: 0, finished: 0, held: 0, sent: 0, skipped: 0 });

    const es = (
      await call('GET', '/v1/ext/flows/playbooks/checkin', undefined, {
        ...actAs(member),
        'accept-language': 'es',
      })
    ).json().playbook as Playbook;
    expect(es.name).toBe('Seguimiento de la primera semana');
    expect(es.steps[1]?.title).toBe('Espera una semana');
    expect(es.steps[3]?.body).toContain('Hola {first name}');
    expect((await call('GET', '/v1/ext/flows/playbooks/nope')).statusCode).toBe(404);
  });

  it('says what is missing before one that needs a yes can turn on, and refuses it', async () => {
    const trial = await read('trial-ending');
    expect(trial.state).toBe('ready');
    expect(trial.nudge?.offerNeed).toEqual({ topic: 'offers', agreed: 0, askable: 0 });
    const res = await setState('trial-ending', {
      state: 'on',
      steps: trial.steps.map(({ id, title, body }) => ({
        id,
        title,
        body,
        ...(id === 'offer' ? { chosen: 'month' } : {}),
      })),
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().message).toContain('Nobody has said yes to offers');
    // Nobody has been added to the workspace yet, so nobody could be asked either.
    expect((await ok('GET', '/v1/ext/flows/flows')).items).toEqual([]);
  });

  it('refuses any playbook whose topic nobody has said yes to', async () => {
    // Since C-037 folded the month off into the trial nudge, no ready-made playbook needs a yes; the
    // frame still refuses one that does, so this lends the need to Beta feedback for one call.
    const lend = `"settings" = "settings" || '{"needs":"consent","topic":"offers"}'::jsonb`;
    const give = `"settings" = ("settings" - 'needs') || '{"topic":"updates"}'::jsonb`;
    const where = `where "key" = 'beta-feedback'`;
    await em().execute(`update "flows_playbook_template" set ${lend} ${where}`);
    try {
      expect((await read('beta-feedback')).state).toBe('cannot');
      const res = await setState('beta-feedback', { state: 'on' });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toMatchObject({ messageKey: 'flows.errors.playbookNeedsYes' });
    } finally {
      await em().execute(`update "flows_playbook_template" set ${give} ${where}`);
    }
  });

  it('turns on a flow made from the recipe she sees: her pick, her steps, her email', async () => {
    const seen = await read('checkin');
    const mail = seen.steps.find((s) => s.id === 'mail');
    const on = await turnOn('checkin', [
      { id: 'when', title: 'Someone joins your list' },
      { id: 'wait', title: 'Wait one week' },
      { id: 'who', title: 'Who gets the email', chosen: 'all' },
      {
        id: 'mail',
        title: 'Send "How is week one going?"',
        body: 'Hi {first name}, a week in. Anything stuck?',
      },
    ]);
    expect(on.state).toBe('on');
    expect(on.flow).toBeTruthy();
    expect(on.steps.map((s) => s.id)).toEqual(['when', 'wait', 'who', 'mail']);
    expect(on.steps[2]?.chosen).toBe('all');
    expect(on.steps[3]).toMatchObject({
      title: 'Send "How is week one going?"',
      body: 'Hi {first name}, a week in. Anything stuck?',
    });
    expect(mail?.body).not.toBe(on.steps[3]?.body);

    // It is a flow, in her flows, that starts only on what happens after: nobody is in it.
    const flow = (await ok('GET', `/v1/ext/flows/flows/${on.flow}`)).flow;
    expect(flow).toMatchObject({
      name: 'First-week check-in',
      state: 'on',
      source: 'playbook',
      trigger: { kind: 'event', event: 'signed_up' },
      counts: { inIt: 0, finished: 0, held: 0, sent: 0 },
    });
    // "Everyone who joined" leaves nobody out, so there is no rule; "Tell me" does nothing in the flow.
    expect(flow.steps.map((s: { kind: string }) => s.kind)).toEqual(['wait', 'send']);
    expect(flow.steps[0].settings).toEqual({ minutes: 10_080 });
    expect(flow.steps[1].settings).toMatchObject({
      channel: 'email',
      topic: 'updates',
      transactional: false,
    });
    const email = await em().findOneOrFail(TemplateEntity, { id: flow.steps[1].settings.template });
    expect(email).toMatchObject({ purpose: 'updates', channel: 'email', currentVersion: 1 });
    expect(
      await em().findOneOrFail(TemplateVersionEntity, { templateId: email.id, number: 1 }),
    ).toMatchObject({
      subject: 'How is week one going?',
      body: 'Hi {first name}, a week in. Anything stuck?',
      variables: ['first name'],
    });
    // Nothing went, and the list says it is on.
    expect(sent).toEqual([]);
    const list = await ok('GET', '/v1/ext/flows/playbooks');
    expect(list.items.find((p: Playbook) => p.key === 'checkin').state).toBe('on');
    expect(list.on).toBe(3);
  });

  it('takes no new steps while it is on, and keeps the same flow when it is turned off and on again', async () => {
    const on = await read('checkin');
    expect(on.state).toBe('on');
    const refused = await setState('checkin', { state: 'on', steps: [{ id: 'when', title: 'x' }] });
    expect(refused.statusCode).toBe(409);
    expect(refused.json().message).toBe('It is on. Turn it off to change its steps.');
    // On with nothing new changes nothing.
    expect((await turnOn('checkin')).flow).toBe(on.flow);

    const offRes = await setState('checkin', { state: 'off' });
    expect(offRes.statusCode, offRes.body).toBe(200);
    expect(offRes.json().playbook.state).toBe('off');
    expect((await ok('GET', `/v1/ext/flows/flows/${on.flow}`)).flow.state).toBe('paused');
    // Off, it keeps her steps as she left them, and its numbers.
    const off = await read('checkin');
    expect(off.steps.map((s) => s.id)).toEqual(['when', 'wait', 'who', 'mail']);

    // On again: the same flow, with the steps as they are now (her pick "Only those who haven't written").
    const again = await turnOn(
      'checkin',
      off.steps.map((s) => ({
        id: s.id,
        title: s.title,
        ...(s.body === undefined ? {} : { body: s.body }),
        ...(s.id === 'who' ? { chosen: 'quiet' } : {}),
      })),
    );
    expect(again.flow).toBe(on.flow);
    const flow = (await ok('GET', `/v1/ext/flows/flows/${on.flow}`)).flow;
    expect(flow.state).toBe('on');
    expect(flow.steps.map((s: { kind: string }) => s.kind)).toEqual(['wait', 'decide', 'send']);
    expect(flow.steps[1].settings).toEqual({
      when: { tag: 'wrote-to-us' },
      ifMatch: 'end',
      otherwise: 'go',
    });
    // The email did not change, so it is still its one version; one flow, one copy of the playbook.
    expect(await em().count(TemplateEntity, { name: 'First-week check-in' })).toBe(1);
    expect(await em().count(FlowEntity, { playbook: 'checkin' })).toBe(1);
    expect(await em().count(StepEntity, { flowId: on.flow as string })).toBe(3);
  });

  it('keeps each change of the email as a new version', async () => {
    await setState('checkin', { state: 'off' });
    const off = await read('checkin');
    await turnOn(
      'checkin',
      off.steps.map((s) => ({
        id: s.id,
        title: s.title,
        ...(s.id === 'mail' ? { body: 'Hi {first name}, anything I can help with?' } : {}),
        ...(s.id === 'who' ? { chosen: 'quiet' } : {}),
      })),
    );
    const flow = await em().findOneOrFail(FlowEntity, { playbook: 'checkin' });
    const steps = await em().find(StepEntity, { flowId: flow.id, kind: 'send' });
    const email = await em().findOneOrFail(TemplateEntity, {
      id: String(steps[0]?.settings.template),
    });
    expect(email.currentVersion).toBe(2);
  });

  it('refuses steps that are not the recipe, a starter, and one after the first release', async () => {
    await setState('checkin', { state: 'off' });
    const bad = async (steps: object[]) => {
      const res = await setState('checkin', { state: 'on', steps });
      expect(res.statusCode, res.body).toBe(400);
      return res.json().message as string;
    };
    expect(
      await bad([
        { id: 'wait', title: 'Wait' },
        { id: 'when', title: 'Joins' },
      ]),
    ).toMatch(/not the recipe/);
    expect(
      await bad([
        { id: 'when', title: 'Joins' },
        { id: 'nope', title: 'x' },
      ]),
    ).toMatch(/not the recipe/);
    expect(
      await bad([
        { id: 'when', title: 'Joins' },
        { id: 'who', title: 'Who', chosen: 'everyone-else' },
      ]),
    ).toMatch(/not the recipe/);
    expect(
      await bad([
        { id: 'when', title: 'Joins' },
        { id: 'when', title: 'Joins again' },
      ]),
    ).toMatch(/not the recipe/);
    // Nothing that does anything is left: only what starts it.
    expect(
      await bad([
        { id: 'when', title: 'Joins' },
        { id: 'tell', title: 'Tell me' },
      ]),
    ).toMatch(/at least one step/);
    // An email that names something that cannot be a variable (C-135: any name of letters, digits and spaces can).
    const weird = await setState('checkin', {
      state: 'on',
      steps: [
        { id: 'when', title: 'Joins' },
        { id: 'mail', title: 'Send "Hi"', body: 'Hello {nick-name}' },
      ],
    });
    expect(weird.statusCode).toBe(400);

    for (const key of ['triage', 'review']) {
      const res = await setState(key, { state: 'on' });
      expect(res.statusCode).toBe(409);
      expect(res.json().message).toMatch(/always on, or it comes after the first release/);
    }
    // Reading a playbook for later shows its steps, with no body to change and no way on.
    const missed = await read('missed');
    expect(missed.state).toBe('later');
    expect(missed.channel).toBe('text');
    expect(missed.steps.map((s) => s.kind)).toEqual(['when', 'do']);
  });

  it('turns on the month-off option when somebody has agreed to offers', async () => {
    // "Offers" is one of the topics every workspace starts with; nobody is a yes to it until they say so.
    const id = await person();
    await ok('POST', `/v1/ext/contacts/people/${id}/consent`, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
      topic: 'offers',
    });
    const ready = await read('trial-ending');
    expect(ready.state).toBe('ready');
    expect(ready.nudge?.offerNeed).toBeNull();
    const on = await turnOn(
      'trial-ending',
      ready.steps.map(({ id, title, body }) => ({
        id,
        title,
        body,
        ...(id === 'offer' ? { chosen: 'month' } : {}),
      })),
    );
    expect(on.state).toBe('on');
    const flow = (await ok('GET', `/v1/ext/flows/flows/${on.flow}`)).flow;
    expect(flow.trigger).toEqual({ kind: 'event', event: 'trial_ended' });
    expect(
      flow.steps
        .filter((step: { kind: string }) => step.kind === 'send')
        .map((step: { settings: { topic: string } }) => step.settings.topic),
    ).toEqual(['updates', 'offers']);
  });

  it('sends its email only through the gate: to who agreed, not to who did not, after the wait', async () => {
    sent.length = 0;
    const flowId = (await read('beta-feedback')).flow;
    expect(flowId).toBeNull();
    const on = await turnOn('beta-feedback', [
      { id: 'when', title: 'Someone joins your beta' },
      { id: 'wait', title: 'Wait two weeks' },
      {
        id: 'mail',
        title: 'Send "One question"',
        body: 'Hi {first name}, what do you wish it did?',
      },
    ]);
    const agreed = await person();
    const asked = await person(false);
    const start = (id: string) =>
      ok('POST', '/v1/ext/flows/start', { flow: on.flow, subject: { kind: 'contact', id } });
    const a = await start(agreed);
    const b = await start(asked);
    // Both reach the wait; nothing has gone while they wait.
    await drainJobs(t.app);
    expect(sent).toEqual([]);
    // Daytime where they are, so quiet hours hold nothing; the date is faked after the app was made.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-25T14:00:00Z') });
    for (const run of [a.run.id, b.run.id]) {
      await t.app.orm.em
        .fork()
        .execute(
          `update buffcore_jobs set run_at = now() where name = 'flows.run' and payload::jsonb->>'run' = ?`,
          [run],
        );
    }
    await drainJobs(t.app);
    vi.useRealTimers();
    const result = async (id: string) => (await ok('GET', `/v1/ext/flows/runs/${id}`)).run;
    const went = (await result(a.run.id)).steps as { reason: string; text: string }[];
    expect(
      went.map((s) => s.reason),
      went.map((s) => s.text).join(' | '),
    ).toEqual(['waitedTime', 'sent']);
    expect((await result(b.run.id)).steps.at(-1)).toMatchObject({ reason: 'gateSkipped' });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ subject: 'One question' });
    expect(sent[0]?.body).toContain('Hi Person');
    expect(sent[0]?.body).toContain('what do you wish it did?');
    // Its numbers say what went and what the gate skipped.
    const numbers = (await read('beta-feedback')).counts;
    expect(numbers).toMatchObject({ sent: 1, skipped: 1 });
    expect((await read('beta-feedback')).sent).toBe(1);
  });

  it('goes down and up again: going down takes the templates and the flows made from them, and no other flow', async () => {
    const plain = (
      await ok('POST', '/v1/ext/flows/flows', {
        name: 'Mine',
        steps: [{ kind: 'wait', settings: { minutes: 5 } }],
      })
    ).flow.id as string;
    const here = em();
    expect(await here.count(FlowEntity, { source: 'playbook' })).toBeGreaterThan(0);
    const exists = async (table: string) =>
      (await here.execute<{ name: string | null }[]>('select to_regclass(?) as name', [table]))[0]
        ?.name;
    expect(await exists('flows_playbook_template')).toBe('flows_playbook_template');

    await here.execute(playbooks.down);
    expect(await exists('flows_playbook_template')).toBeNull();
    expect(
      await here.execute(
        `select 1 from information_schema.columns where table_name = 'flows_flow' and column_name in ('playbook', 'playbook_recipe')`,
      ),
    ).toEqual([]);
    expect(await here.count(FlowEntity, { id: plain })).toBe(1);

    await here.execute(playbooks.up);
    expect(
      (
        await here.execute<{ key: string }[]>(
          'select key from flows_playbook_template order by position',
        )
      ).map((row) => row.key),
    ).toEqual(['triage', 'check', 'checkin', 'beta', 'trial', 'review', 'winback', 'missed']);
    // Two copies of one playbook in a workspace are refused by the table itself.
    await expect(
      here.execute(
        `insert into flows_flow (id, account_id, name, trigger, trigger_settings, state, source, playbook, created_at)
         select gen_random_uuid(), account_id, 'Again', 'manual', '{}', 'draft', 'playbook', 'dup', now() from flows_flow where id = ?
         union all
         select gen_random_uuid(), account_id, 'Again', 'manual', '{}', 'draft', 'playbook', 'dup', now() from flows_flow where id = ?`,
        [plain, plain],
      ),
    ).rejects.toThrow();
  });

  it('takes the subject from the words in quotes', () => {
    expect(subjectOf('Send "Your first week"')).toBe('Your first week');
    expect(subjectOf('Send “Un mes gratis”')).toBe('Un mes gratis');
    expect(subjectOf('  A plain title ')).toBe('A plain title');
  });
});

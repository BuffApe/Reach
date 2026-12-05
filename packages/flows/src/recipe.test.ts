// @vitest-environment node
// The recipe screens' server side (C-068): the flows listed with their counts, a flow changed by
// hand, the starting points, and a sentence read into a recipe by the AI from fixed lists only. The
// recipe is shown back and nothing is made or run until the owner confirms. Made-up words only.

import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, type Ctx } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FlowEntity, type Run, RunEntity, RunStepEntity } from './flow-entity.ts';
import { recipeFromSentence } from './recipe.ts';
import { NOT_UNDERSTOOD, sentenceToRecipe, validValue } from './recipe-purpose.ts';
import flows from './server.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'ai'],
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

const TRIAL = "When someone's trial ends without paying, email them twice, then tell me.";
const usage = { inputTokens: 400, outputTokens: 80 };
const read = (event: string, steps: { kind: string; value: string }[]) => ({
  understood: true,
  event,
  steps,
});
const ai: AiConfig = {
  classes: { flows: { providers: ['anthropic'] } },
  profiles: {
    'flows.sentence_to_recipe': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 400, timeoutMs: 20_000 },
    },
  },
  fixtures: {
    'flows.sentence_to_recipe': [
      {
        when: { sentence: TRIAL },
        output: read('trial_ended', [
          { kind: 'wait', value: '2d' },
          { kind: 'send', value: 'trial_ended' },
          { kind: 'wait', value: '3d' },
          { kind: 'send', value: 'trial_followup' },
          { kind: 'alert', value: '' },
        ]),
        usage,
      },
      {
        when: { sentence: 'Tag new people as friends, then thank them.' },
        output: read('none', [
          { kind: 'tag', value: ' Friends ' },
          { kind: 'send', value: 'thanks' },
        ]),
        usage,
      },
      // Not something the fixed lists can do.
      {
        when: { sentence: 'Make my customers love me.' },
        output: { understood: false, event: 'none', steps: [] },
        usage,
      },
      // A choice outside the lists: the check refuses it, and the fallback answers.
      {
        when: { sentence: 'Send them a coupon.' },
        output: read('none', [{ kind: 'send', value: 'coupon' }]),
        usage,
      },
      {
        when: { sentence: 'Send them nothing at all.' },
        output: read('none', []),
        usage,
      },
    ],
  },
};

describe('the recipe screens', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), contacts, flows],
    });
  });
  afterAll(() => t?.close());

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
  const recipe = (body: object) => ok('POST', '/v1/ext/flows/recipes', body);
  const flowsNow = async () => (await ok('GET', '/v1/ext/flows/flows')).items as { id: string }[];

  it('offers its purpose, with its class and its fallback, and a check for each value', () => {
    expect(sentenceToRecipe.key).toBe('flows.sentence_to_recipe');
    expect(sentenceToRecipe.class).toBe('flows');
    expect(sentenceToRecipe.fallback?.({})).toBe(NOT_UNDERSTOOD);
    expect(sentenceToRecipe.prompt?.({ sentence: 'Hello' }, { locale: 'en' })).toContain('Hello');
    const check = (output: object) => sentenceToRecipe.check?.(output);
    expect(check(read('none', [{ kind: 'send', value: 'welcome' }]))).toBeUndefined();
    expect(check({ understood: false, event: 'none', steps: [] })).toBeUndefined();
    expect(check(read('none', []))).toMatch(/no steps/);
    expect(check(read('none', [{ kind: 'send', value: 'coupon' }]))).toMatch(/send step/);
    expect(check(read('none', Array(9).fill({ kind: 'alert', value: '' })))).toMatch(/Too many/);
    expect(validValue('wait', '2d')).toBe(true);
    expect(validValue('wait', '5 hours')).toBe(false);
    expect(validValue('tag', '  ')).toBe(false);
    expect(validValue('tag', 'x'.repeat(41))).toBe(false);
    expect(validValue('alert', '')).toBe(true);
  });

  it('gives the starting points, the messages and the events, in the language of the call', async () => {
    const en = await ok('GET', '/v1/ext/flows/recipes');
    expect(en.starters.map((s: { id: string }) => s.id)).toEqual(['welcome', 'trial', 'thanks']);
    expect(en.starters[1]).toMatchObject({ name: 'Follow up after a trial ends' });
    expect(en.messages.map((m: { id: string }) => m.id)).toEqual([
      'welcome',
      'trial_ended',
      'trial_followup',
      'thanks',
    ]);
    expect(en.events).toContainEqual({ id: 'trial_ended', name: 'A trial ends without paying' });
    const es = (
      await call('GET', '/v1/ext/flows/recipes', undefined, {
        ...actAs(member),
        'accept-language': 'es',
      })
    ).json();
    expect(es.starters[0].name).toBe('Dar la bienvenida');
    expect(es.messages[0].subject).toBe('Te damos la bienvenida');
  });

  it('shows a starting point back as steps, with no AI, and makes nothing', async () => {
    const made = await recipe({ starter: 'trial' });
    expect(made).toMatchObject({
      understood: true,
      name: 'Follow up after a trial ends',
      trigger: { kind: 'event', event: 'trial_ended' },
    });
    expect(made.steps.map((s: { kind: string }) => s.kind)).toEqual([
      'wait',
      'send',
      'wait',
      'send',
      'alert',
    ]);
    expect(made.steps[0].settings).toEqual({ minutes: 2880 });
    expect(made.steps[1].settings).toMatchObject({
      channel: 'email',
      topic: 'updates',
      transactional: false,
      subject: 'Your trial has ended',
    });
    expect(await flowsNow()).toEqual([]);
  });

  it('reads a sentence into a recipe from the fixed lists, shows it back, and makes nothing until she confirms', async () => {
    const made = await recipe({ sentence: TRIAL });
    expect(made.understood).toBe(true);
    expect(made.trigger).toEqual({ kind: 'event', event: 'trial_ended' });
    expect(made.steps.map((s: { kind: string }) => s.kind)).toEqual([
      'wait',
      'send',
      'wait',
      'send',
      'alert',
    ]);
    // Only what the code wrote: the two emails are the fixed messages, never the AI's words.
    expect(made.steps[1].settings.subject).toBe('Your trial has ended');
    expect(made.steps[3].settings.subject).toBe('Still thinking it over?');
    expect(await flowsNow()).toEqual([]);

    // She confirms: it is made as a draft, and does nothing until it is turned on.
    const flow = (
      await ok('POST', '/v1/ext/flows/flows', {
        name: made.name,
        trigger: made.trigger,
        steps: made.steps,
      })
    ).flow;
    expect(flow).toMatchObject({
      state: 'draft',
      trigger: { kind: 'event', event: 'trial_ended' },
    });
    expect((await ok('GET', `/v1/ext/flows/flows/${flow.id}`)).flow.counts).toEqual({
      inIt: 0,
      finished: 0,
      held: 0,
      sent: 0,
      replied: 0,
      stopped: 0,
    });
  });

  it('writes a tag in lower case and starts by hand when the sentence names no event', async () => {
    const made = await recipe({ sentence: 'Tag new people as friends, then thank them.' });
    expect(made.trigger).toEqual({ kind: 'manual' });
    expect(made.name).toBe('My flow');
    expect(made.steps[0]).toEqual({ kind: 'tag', settings: { tag: 'friends' } });
  });

  it('asks her to choose when the sentence is not a recipe, the AI answers outside the lists, there is no answer, or it holds an address', async () => {
    const none = { understood: false, name: '', trigger: { kind: 'manual' }, steps: [] };
    for (const sentence of [
      'Make my customers love me.',
      'Send them a coupon.',
      'Send them nothing at all.',
      // No fixture for it: the AI has no answer.
      'Do something clever on Tuesdays.',
      // A person's address is never given to the AI.
      'Email ana.ruiz@example.com when she joins.',
    ]) {
      expect(await recipe({ sentence }), sentence).toEqual(none);
    }
    // Only the flow she confirmed above exists.
    expect(await flowsNow()).toHaveLength(1);
  });

  it('does not hide a failure that is not the AI being unavailable or refusing', async () => {
    // A context with nothing behind it: the AI call itself fails, and the failure is the caller's to see.
    await expect(recipeFromSentence({} as Ctx, TRIAL)).rejects.toThrow();
  });

  it('names no one when contacts is not there, and says so with empty names', async () => {
    const alone = defineProduct({
      name: 'test',
      buffcore: BUFFCORE_VERSION,
      platforms: ['web'],
      locales: ['en'],
      features: ['api-keys', 'ai'],
      extensions: {
        flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
      },
    });
    const only = await createProductTestApp({
      product: alone,
      modules: [...buffcoreModules(alone, { ai }), flows],
    });
    try {
      const inject = (method: 'GET' | 'POST', url: string, payload?: object) =>
        only.server.inject({
          method,
          url,
          headers: actAs(member),
          ...(payload ? { payload } : {}),
        });
      const made = (await inject('POST', '/v1/ext/flows/recipes', { starter: 'welcome' })).json();
      const flow = (
        await inject('POST', '/v1/ext/flows/flows', { name: 'Alone', steps: made.steps })
      ).json().flow;
      const em = only.app.orm.em.fork();
      const account = (await em.findOneOrFail(FlowEntity, { id: flow.id })).accountId;
      em.create(RunEntity, {
        accountId: account,
        flowId: flow.id,
        subjectKind: 'contact',
        subjectId: '01928c6e-0000-7000-8000-00000000a001',
        state: 'running',
        position: 0,
        ref: 'alone',
        data: {},
        startedAt: new Date(),
        nextAt: null,
        waitEvent: null,
        endedAt: null,
      });
      await em.flush();
      const people = (await inject('GET', `/v1/ext/flows/flows/${flow.id}/people`)).json();
      expect(people.inIt).toEqual([
        {
          id: '01928c6e-0000-7000-8000-00000000a001',
          name: '',
          held: false,
          heldFor: null,
          nextAt: null,
          zone: null,
        },
      ]);
    } finally {
      await only.close();
    }
    // It makes a second app with its own database, which a busy machine takes a while over.
  }, 90_000);

  it('takes one of a starting point or a sentence, never both or neither, and only from a member', async () => {
    for (const body of [{}, { starter: 'welcome', sentence: TRIAL }, { sentence: '   ' }]) {
      expect((await call('POST', '/v1/ext/flows/recipes', body)).statusCode).toBe(400);
    }
    expect(
      (await call('POST', '/v1/ext/flows/recipes', { starter: 'welcome' }, {})).statusCode,
    ).toBe(401);
  });

  it('lists the flows newest first with their counts, and counts what its runs did', async () => {
    const before = (await flowsNow()).length;
    const made = (await recipe({ starter: 'welcome' })) as {
      name: string;
      trigger: object;
      steps: object[];
    };
    const flow = (await ok('POST', '/v1/ext/flows/flows', made)).flow;
    expect((await flowsNow())[0]?.id).toBe(flow.id);
    expect(await flowsNow()).toHaveLength(before + 1);

    const em = t.app.orm.em.fork();
    const account = (await em.findOneOrFail(FlowEntity, { id: flow.id })).accountId;
    const run = (state: Run['state'], n: number) =>
      em.create(RunEntity, {
        accountId: account,
        flowId: flow.id,
        subjectKind: 'event',
        subjectId: `01928c6e-0000-7000-8000-00000000f${String(n).padStart(3, '0')}`,
        state,
        position: 0,
        ref: `ref-${n}`,
        data: {},
        startedAt: new Date(),
        nextAt: null,
        waitEvent: null,
        endedAt: null,
      });
    const waiting = run('waiting', 1);
    run('running', 2);
    run('held', 3);
    run('done', 4);
    run('done', 5);
    run('ended', 6);
    await em.flush();
    for (const [position, reason] of [
      [0, 'sent'],
      [1, 'gateSkipped'],
    ] as const) {
      em.create(RunStepEntity, {
        accountId: account,
        runId: waiting.id,
        position,
        kind: 'send',
        result: reason === 'sent' ? 'done' : 'skipped',
        reason,
        detail: {},
        at: new Date(),
      });
    }
    await em.flush();
    const counted = (await ok('GET', `/v1/ext/flows/flows/${flow.id}`)).flow;
    // Waiting, going and held are in it; two finished; the ended one is neither (no stop rule ended
    // it, so it isn't stopped either); one email went.
    expect(counted.counts).toEqual({
      inIt: 3,
      finished: 2,
      held: 1,
      sent: 1,
      replied: 0,
      stopped: 0,
    });
  });

  it('names who is in a flow and who finished it, the latest of each, and counts the rest', async () => {
    const made = (await recipe({ starter: 'welcome' })) as { steps: object[] };
    const flow = (await ok('POST', '/v1/ext/flows/flows', { name: 'People', steps: made.steps }))
      .flow;
    const person = async (name: string | null, email: string) =>
      (await ok('POST', '/v1/ext/contacts/people', { ...(name ? { name } : {}), email })).person
        .id as string;
    const ana = await person('Ana Ruiz', 'ana@example.com');
    const noName = await person(null, 'noname@example.com');
    const held = await person('Theo Rossi', 'theo@example.com');
    const stuck = await person('Lena Park', 'lena@example.com');
    const done = await person('Priya Nair', 'priya@example.com');

    const em = t.app.orm.em.fork();
    const account = (await em.findOneOrFail(FlowEntity, { id: flow.id })).accountId;
    const run = (subjectId: string, state: Run['state'], over: Partial<Run> = {}) =>
      em.create(RunEntity, {
        accountId: account,
        flowId: flow.id,
        subjectKind: 'contact',
        subjectId,
        state,
        position: 0,
        ref: `people-${subjectId}`,
        data: {},
        startedAt: new Date(),
        nextAt: null,
        waitEvent: null,
        endedAt: null,
        ...over,
      });
    const at = new Date('2026-12-01T15:00:00.000Z');
    run(ana, 'waiting', { nextAt: at });
    run(noName, 'running');
    // Held at its send for a value its template has none of (C-144), and one held for another reason.
    const waits = run(held, 'held', { position: 1 });
    run(stuck, 'held');
    run(done, 'done');
    // An event is not a person: it is not listed.
    run('01928c6e-0000-7000-8000-00000000e001', 'running', { subjectKind: 'event' });
    // Waiting for an event, so no time is promised.
    run('01928c6e-0000-7000-8000-00000000dead', 'waiting', { waitEvent: 'paid', nextAt: at });
    await em.flush();
    // An earlier step's own reason is not what holds it now: only the step it is held at says.
    for (const [position, name] of [
      [0, 'first name'],
      [1, 'plan name'],
    ] as const) {
      em.create(RunStepEntity, {
        accountId: account,
        runId: waits.id,
        position,
        kind: 'send',
        result: 'held',
        reason: 'variableEmpty',
        detail: { name },
        at: new Date(),
      });
    }
    await em.flush();

    const people = await ok('GET', `/v1/ext/flows/flows/${flow.id}/people`);
    const byName = (name: string) => people.inIt.find((p: { name: string }) => p.name === name);
    expect(people.inIt).toHaveLength(5);
    expect(byName('Ana Ruiz')).toMatchObject({ id: ana, held: false, nextAt: at.toISOString() });
    expect(byName('Ana Ruiz').heldFor).toBeNull();
    expect(byName('noname@example.com')).toMatchObject({ id: noName, nextAt: null });
    expect(byName('Theo Rossi')).toMatchObject({ held: true, heldFor: 'plan name' });
    expect(byName('Lena Park')).toMatchObject({ id: stuck, held: true, heldFor: null });
    // A person this workspace does not have has no name, and a wait for an event has no time.
    expect(byName('')).toMatchObject({ nextAt: null });
    expect(people.finished).toEqual([{ id: done, name: 'Priya Nair' }]);
    expect(people.finishedMore).toBe(0);
    expect(
      (await call('GET', `/v1/ext/flows/flows/${flow.id}/people`, undefined, {})).statusCode,
    ).toBe(401);
    expect(
      (await call('GET', '/v1/ext/flows/flows/01928c6e-0000-7000-8000-00000000dead/people'))
        .statusCode,
    ).toBe(404);
  });

  it('changes a flow by hand: its steps in the order wanted, its name, and what starts it', async () => {
    const made = await recipe({ starter: 'trial' });
    const flow = (await ok('POST', '/v1/ext/flows/flows', made)).flow;
    await ok('PUT', `/v1/ext/flows/flows/${flow.id}/state`, { state: 'on' });

    // Move the alert first, and drop the second email.
    const [wait1, send1, , , alert] = made.steps;
    const changed = (
      await ok('PUT', `/v1/ext/flows/flows/${flow.id}`, {
        steps: [alert, wait1, send1],
      })
    ).flow;
    expect(
      changed.steps.map((s: { position: number; kind: string }) => [s.position, s.kind]),
    ).toEqual([
      [0, 'alert'],
      [1, 'wait'],
      [2, 'send'],
    ]);
    // It stays on, and is the same flow.
    expect(changed).toMatchObject({ id: flow.id, state: 'on' });

    const renamed = (
      await ok('PUT', `/v1/ext/flows/flows/${flow.id}`, {
        name: 'Trial follow-up',
        trigger: { kind: 'event', event: 'signed_up' },
      })
    ).flow;
    expect(renamed).toMatchObject({
      name: 'Trial follow-up',
      trigger: { kind: 'event', event: 'signed_up' },
    });
    expect(renamed.steps).toHaveLength(3);
  });

  it('refuses an empty change, a bad step and a flow that is not hers', async () => {
    const flow = (await flowsNow())[0] as { id: string };
    for (const body of [{}, { steps: [] }, { steps: [{ kind: 'send', settings: {} }] }]) {
      expect((await call('PUT', `/v1/ext/flows/flows/${flow.id}`, body)).statusCode).toBe(400);
    }
    const nobody = '01928c6e-0000-7000-8000-00000000dead';
    expect((await call('GET', `/v1/ext/flows/flows/${nobody}`)).statusCode).toBe(404);
    expect((await call('PUT', `/v1/ext/flows/flows/${nobody}`, { name: 'x' })).statusCode).toBe(
      404,
    );
    expect((await call('GET', '/v1/ext/flows/flows', undefined, {})).statusCode).toBe(401);
  });
});

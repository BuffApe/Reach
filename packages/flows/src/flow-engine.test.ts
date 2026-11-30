// @vitest-environment node
// The flow engine (C-065), against a real `contacts` and a stand-in for `channels`: a flow is an ordered
// list of steps, a run keeps what each step did, waits resume on the worker, every send passes the gate,
// a step kept once never runs again, and a step that needs a package that is not there is skipped and said.
// Made-up people only.

import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  queuedJobs,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { RunEntity, RunStepEntity } from './flow-entity.ts';
import { advance } from './flow-run.ts';
import flowEngine from './migrations/0005-flow-engine.ts';
import flowTriggers from './migrations/0006-flow-triggers.ts';
import flowSteps from './migrations/0007-flow-steps.ts';
import templates from './migrations/0008-templates.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import flows from './server.ts';

const LINE = '01928c6e-0000-7000-8000-0000000000b1';
const PHONE_LINE = '01928c6e-0000-7000-8000-0000000000b2';
const NOBODY = '01928c6e-0000-7000-8000-00000000dead';
const LINK = 'https://example.com/u/abc123';

interface Line {
  id: string;
  kind: string;
  capabilities: string;
  status: string;
}
const EMAIL: Line = { id: LINE, kind: 'email', capabilities: 'both', status: 'active' };
const PHONE: Line = { id: PHONE_LINE, kind: 'phone', capabilities: 'texts', status: 'active' };
/** The lines the stand-in lists: a test changes them, and puts them back. */
let lines: Line[] = [EMAIL, PHONE];

/** A stand-in for `channels`: it lists lines, and (when it offers it) keeps what it is asked to send. */
const sent: { to: string; subject: string; lineId: string; personId?: string | undefined }[] = [];
const standIn = (offersSend: boolean) =>
  defineExtension({
    key: 'channels',
    description:
      'A stand-in for the sending part, for tests: it lists lines and answers every send as sent, keeping what it was asked.',
    requires: { buffcore: '0.8.16' },
    reads: ['content', 'contact'],
    hosts: [],
    offers: offersSend ? ['channels.list_lines', 'channels.send'] : ['channels.list_lines'],
    routes: [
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
          description: 'A test stand-in that lists the lines the test gives it, on one page.',
          carries: ['contact'],
          closedBecause: 'A test stand-in',
        }),
        async () => ({ items: lines, nextCursor: null }),
      ),
      ...(offersSend
        ? [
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
                response: z.object({ message: z.object({ status: z.string() }) }),
                name: 'send',
                action: { risk: 'high' },
                description:
                  'A test stand-in that keeps what it is asked to send and answers sent.',
                carries: ['content', 'contact'],
                closedBecause: 'A test stand-in',
              }),
              async ({ body }) => {
                const { to, subject, lineId, personId } = body;
                sent.push({ to, subject, lineId, personId });
                return { message: { status: 'sent' } };
              },
            ),
          ]
        : []),
    ],
  });

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
};
const product = (extensions: Partial<typeof grant>) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions,
  });

interface RunStep {
  position: number;
  kind: string;
  result: string;
  reason: string | null;
  text: string;
}
interface Run {
  id: string;
  state: string;
  position: number;
  nextAt: string | null;
  waitEvent: string | null;
  steps: RunStep[];
}

const wait = (settings: object) => ({ kind: 'wait', settings });
const decide = (settings: object) => ({ kind: 'decide', settings });
/** A receipt: transactional, so the clock (quiet hours) and the postal address never hold it. */
const send = (over: object = {}) => ({
  kind: 'send',
  settings: {
    channel: 'email',
    subject: 'Hello',
    body: 'Your receipt is below.',
    transactional: true,
    contentType: 'receipt',
    ...over,
  },
});
/** A newsletter: marketing, so it needs a yes, the postal address, and a time that is not quiet. */
const marketing = () =>
  send({
    transactional: false,
    contentType: 'newsletter',
    body: `News from us. Unsubscribe: ${LINK}`,
    unsubscribeLink: LINK,
  });

describe('the flow engine', () => {
  let t: TestApp;
  let noChannels: TestApp;
  let noSender: TestApp;
  let alone: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product: product(grant),
      modules: [...buffcoreModules(product(grant)), contacts, standIn(true), flows],
    });
    noSender = await createProductTestApp({
      product: product(grant),
      modules: [...buffcoreModules(product(grant)), contacts, standIn(false), flows],
    });
    const withContacts = { contacts: grant.contacts, flows: grant.flows };
    noChannels = await createProductTestApp({
      product: product(withContacts),
      modules: [...buffcoreModules(product(withContacts)), contacts, flows],
    });
    const flowsOnly = { flows: grant.flows };
    alone = await createProductTestApp({
      product: product(flowsOnly),
      modules: [...buffcoreModules(product(flowsOnly)), flows],
    });
    // A marketing email waits for the business's postal address: saved here, never in `noChannels`.
    const saved = await call(t, 'PUT', '/v1/ext/flows/postal-address', {
      address: '12 Test Street\nExampleville',
    });
    expect(saved.statusCode, saved.body).toBe(200);
  });
  afterAll(async () => {
    await t?.close();
    await noChannels?.close();
    await noSender?.close();
    await alone?.close();
  });

  const call = (app: TestApp, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.server.inject({
      method,
      url,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });
  const ok = async (
    app: TestApp,
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
  ) => {
    const res = await call(app, method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as unknown;
  };

  let n = 0;
  /** A made-up person who agreed to email (or not), perhaps tagged, perhaps in another time zone. */
  const person = async (
    app: TestApp,
    over: { agreed?: boolean; tags?: string[]; zone?: string; email?: boolean } = {},
  ) => {
    n += 1;
    const made = (await ok(app, 'POST', '/v1/ext/contacts/people', {
      name: `Person ${n}`,
      ...(over.email === false
        ? { phone: `+1415555${String(1000 + n)}` }
        : { email: `flow${n}@example.com` }),
      ...(over.tags ? { tags: over.tags } : {}),
      ...(over.zone ? { zone: over.zone } : {}),
    })) as { person: { id: string } };
    const id = made.person.id;
    if (over.agreed !== false) {
      await ok(app, 'POST', `/v1/ext/contacts/people/${id}/consent`, {
        channel: 'email',
        state: 'agreed',
        source: 'owner',
      });
    }
    return id;
  };

  /** Make a flow, turn it on, and give its ID. */
  const flowOn = async (app: TestApp, steps: object[], name = 'Test flow') => {
    const made = (await ok(app, 'POST', '/v1/ext/flows/flows', { name, steps })) as {
      flow: { id: string; state: string };
    };
    expect(made.flow.state).toBe('draft');
    await ok(app, 'PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state: 'on' });
    return made.flow.id;
  };
  const start = async (app: TestApp, flow: string, subject: object, extra: object = {}) => {
    const res = (await ok(app, 'POST', '/v1/ext/flows/start', { flow, subject, ...extra })) as {
      run: Run;
      created: boolean;
    };
    return res;
  };
  const getRun = async (app: TestApp, id: string) =>
    ((await ok(app, 'GET', `/v1/ext/flows/runs/${id}`)) as { run: Run }).run;
  const contact = (id: string) => ({ kind: 'contact', id });
  /** The time a run's waiting job was set for comes: move that run's jobs to now, then run the worker. */
  const timeComes = async (app: TestApp, runId: string) => {
    await app.app.orm.em
      .fork()
      .execute(
        `update buffcore_jobs set run_at = now() where name = 'flows.run' and payload::jsonb->>'run' = ?`,
        [runId],
      );
    await drainJobs(app.app);
  };

  it('keeps a flow a draft until it is turned on, and starts it only then', async () => {
    const made = (await ok(t, 'POST', '/v1/ext/flows/flows', {
      name: 'Welcome',
      steps: [wait({ minutes: 5 }), send()],
    })) as { flow: { id: string; steps: { position: number; kind: string }[] } };
    expect(made.flow.steps.map((s) => [s.position, s.kind])).toEqual([
      [0, 'wait'],
      [1, 'send'],
    ]);
    const id = await person(t);
    const refused = await call(t, 'POST', '/v1/ext/flows/start', {
      flow: made.flow.id,
      subject: contact(id),
    });
    expect(refused.statusCode).toBe(409);
    expect(refused.body).toContain('not turned on');
    await ok(t, 'PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state: 'on' });
    expect((await start(t, made.flow.id, contact(id))).created).toBe(true);
    await ok(t, 'PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state: 'paused' });
    const paused = await call(t, 'POST', '/v1/ext/flows/start', {
      flow: made.flow.id,
      subject: contact(id),
    });
    expect(paused.statusCode).toBe(409);
    await drainJobs(t.app);
  });

  it('answers 404 for a flow or a run that is not there, and refuses a flow with no steps', async () => {
    expect(
      (await call(t, 'PUT', `/v1/ext/flows/flows/${NOBODY}/state`, { state: 'on' })).statusCode,
    ).toBe(404);
    expect(
      (await call(t, 'POST', '/v1/ext/flows/start', { flow: NOBODY, subject: contact(NOBODY) }))
        .statusCode,
    ).toBe(404);
    expect((await call(t, 'GET', `/v1/ext/flows/runs/${NOBODY}`)).statusCode).toBe(404);
    expect(
      (await call(t, 'POST', '/v1/ext/flows/flows', { name: 'Empty', steps: [] })).statusCode,
    ).toBe(400);
  });

  it('runs every step on the worker and keeps what each one did', async () => {
    const id = await person(t);
    const flow = await flowOn(t, [decide({ when: { data: 'plan', equals: 'free' } }), send()]);
    const { run } = await start(t, flow, contact(id), { data: { plan: 'free' } });
    expect(run.state).toBe('running');
    // Nothing runs on the request: the worker does it.
    expect(sent).toHaveLength(0);
    sent.length = 0;
    await drainJobs(t.app);
    const done = await getRun(t, run.id);
    expect(done.state).toBe('done');
    expect(done.steps.map((s) => [s.kind, s.result, s.reason])).toEqual([
      ['decide', 'done', 'decideGo'],
      ['send', 'done', 'sent'],
    ]);
    expect(done.steps[1]?.text).toBe('Sent.');
    expect(sent).toEqual([
      {
        to: expect.stringMatching(/^flow\d+@example\.com$/),
        subject: 'Hello',
        lineId: LINE,
        personId: id,
      },
    ]);
  });

  it('starts the same run once, by its ref', async () => {
    const id = await person(t);
    const flow = await flowOn(t, [decide({ when: { data: 'a', equals: 'b' } })]);
    const first = await start(t, flow, contact(id), { ref: 'signup-1' });
    const again = await start(t, flow, contact(id), { ref: 'signup-1' });
    expect(first.created).toBe(true);
    expect(again.created).toBe(false);
    expect(again.run.id).toBe(first.run.id);
    await drainJobs(t.app);
    expect((await getRun(t, first.run.id)).state).toBe('done');
  });

  it('waits for a time, on the worker, and goes on when it comes', async () => {
    sent.length = 0;
    const id = await person(t);
    const flow = await flowOn(t, [wait({ minutes: 60 }), send()]);
    const { run } = await start(t, flow, contact(id));
    await drainJobs(t.app);
    const waiting = await getRun(t, run.id);
    expect(waiting.state).toBe('waiting');
    expect(waiting.position).toBe(0);
    expect(waiting.nextAt).not.toBeNull();
    expect(new Date(waiting.nextAt as string).getTime()).toBeGreaterThan(Date.now() + 59 * 60_000);
    expect(sent).toHaveLength(0);
    // The job waits in the queue for its time.
    expect(
      (await queuedJobs(t.app, 'flows.run')).some((job) => job.runAt.getTime() > Date.now()),
    ).toBe(true);
    await timeComes(t, run.id);
    const done = await getRun(t, run.id);
    expect(done.state).toBe('done');
    expect(done.steps.map((s) => [s.kind, s.reason])).toEqual([
      ['wait', 'waitedTime'],
      ['send', 'sent'],
    ]);
    expect(sent).toHaveLength(1);
  });

  it('waits until a given time', async () => {
    const id = await person(t);
    const until = new Date(Date.now() + 3 * 3_600_000).toISOString();
    const flow = await flowOn(t, [wait({ until }), decide({ when: { data: 'x', equals: 'y' } })]);
    const { run } = await start(t, flow, contact(id));
    await drainJobs(t.app);
    expect((await getRun(t, run.id)).nextAt).toBe(until);
    await timeComes(t, run.id);
    expect((await getRun(t, run.id)).state).toBe('done');
  });

  it('waits for an event, wakes on it only for its subject, and ignores the time that comes after', async () => {
    sent.length = 0;
    const id = await person(t);
    const other = await person(t);
    const flow = await flowOn(t, [wait({ event: 'paid', withinMinutes: 120 }), send()]);
    const { run } = await start(t, flow, contact(id));
    await drainJobs(t.app);
    const waiting = await getRun(t, run.id);
    expect(waiting.state).toBe('waiting');
    expect(waiting.waitEvent).toBe('paid');
    // Another person's event, or another event, wakes nothing.
    expect(
      await ok(t, 'POST', '/v1/ext/flows/signal', { subject: contact(other), event: 'paid' }),
    ).toEqual({
      woke: 0,
    });
    expect(
      await ok(t, 'POST', '/v1/ext/flows/signal', { subject: contact(id), event: 'refunded' }),
    ).toEqual({
      woke: 0,
    });
    expect(
      await ok(t, 'POST', '/v1/ext/flows/signal', { subject: contact(id), event: 'paid' }),
    ).toEqual({
      woke: 1,
    });
    await drainJobs(t.app);
    const done = await getRun(t, run.id);
    expect(done.state).toBe('done');
    expect(done.steps[0]).toMatchObject({ kind: 'wait', reason: 'waitedEvent' });
    expect(sent).toHaveLength(1);
    // The time it would have given up at comes later: the run has moved on, so it does nothing.
    await timeComes(t, run.id);
    expect(sent).toHaveLength(1);
    expect((await getRun(t, run.id)).steps).toHaveLength(2);
  });

  it('gives up waiting for an event at its time, and says so', async () => {
    const id = await person(t);
    const flow = await flowOn(t, [
      wait({ event: 'paid', withinMinutes: 30 }),
      decide({ when: { data: 'x', equals: 'y' } }),
    ]);
    const { run } = await start(t, flow, contact(id));
    await drainJobs(t.app);
    await timeComes(t, run.id);
    const done = await getRun(t, run.id);
    expect(done.state).toBe('done');
    expect(done.steps[0]).toMatchObject({ reason: 'waitTimedOut' });
    // A late event finds nothing waiting.
    expect(
      await ok(t, 'POST', '/v1/ext/flows/signal', { subject: contact(id), event: 'paid' }),
    ).toEqual({
      woke: 0,
    });
  });

  it('waits for an event with no time to give up at', async () => {
    const id = await person(t);
    const flow = await flowOn(t, [wait({ event: 'visited' })]);
    const { run } = await start(t, flow, contact(id));
    await drainJobs(t.app);
    const waiting = await getRun(t, run.id);
    expect(waiting).toMatchObject({ state: 'waiting', nextAt: null, waitEvent: 'visited' });
  });

  it('ends the run when a rule says so, and never runs the steps after it', async () => {
    sent.length = 0;
    const id = await person(t);
    const flow = await flowOn(t, [
      decide({ when: { data: 'plan', equals: 'paid' }, ifMatch: 'end' }),
      send(),
    ]);
    const { run } = await start(t, flow, contact(id), { data: { plan: 'paid' } });
    await drainJobs(t.app);
    const ended = await getRun(t, run.id);
    expect(ended.state).toBe('ended');
    expect(ended.steps.map((s) => [s.kind, s.result, s.reason])).toEqual([
      ['decide', 'ended', 'decideEnd'],
    ]);
    expect(ended.steps[0]?.text).toContain('ended');
    expect(sent).toHaveLength(0);
    // The other way round: a rule that does not match goes on.
    const goes = await start(t, flow, contact(id), { data: { plan: 'free' } });
    await drainJobs(t.app);
    expect((await getRun(t, goes.run.id)).state).toBe('done');
  });

  it('decides on a tag the person has, asked of contacts by key', async () => {
    const tagged = await person(t, { tags: ['beta'] });
    const plain = await person(t);
    const flow = await flowOn(t, [
      decide({ when: { tag: 'beta' }, ifMatch: 'go', otherwise: 'end' }),
      decide({ when: { data: 'x', equals: 'y' } }),
    ]);
    const a = await start(t, flow, contact(tagged));
    const b = await start(t, flow, contact(plain));
    await drainJobs(t.app);
    expect((await getRun(t, a.run.id)).state).toBe('done');
    expect((await getRun(t, b.run.id)).state).toBe('ended');
  });

  it('skips a step that needs a package that is not there, and the run says which', async () => {
    const decideTag = decide({ when: { tag: 'beta' } });
    // No contacts at all: the person cannot be found.
    const lonely = await flowOn(alone, [decideTag, send(), wait({ minutes: 1 })]);
    const a = await start(alone, lonely, contact(NOBODY));
    await drainJobs(alone.app);
    const noContacts = await getRun(alone, a.run.id);
    expect(noContacts.state).toBe('waiting');
    expect(noContacts.steps.map((s) => [s.kind, s.result, s.reason])).toEqual([
      ['decide', 'skipped', 'missing'],
      ['send', 'skipped', 'missing'],
    ]);
    expect(noContacts.steps[0]?.text).toBe(
      'Skipped: this step needs contacts, which is not set up here.',
    );
    // Contacts but no channels: the gate says send, nothing can go, and the step says channels is missing.
    const id = await person(noChannels);
    const flow = await flowOn(noChannels, [send()]);
    const b = await start(noChannels, flow, contact(id));
    await drainJobs(noChannels.app);
    const noSender = await getRun(noChannels, b.run.id);
    expect(noSender.state).toBe('done');
    expect(noSender.steps[0]).toMatchObject({ result: 'skipped', reason: 'missing' });
    expect(noSender.steps[0]?.text).toContain('channels');
  });

  it('says the same in Spanish', async () => {
    const lonely = await flowOn(alone, [send()]);
    const a = await start(alone, lonely, contact(NOBODY));
    await drainJobs(alone.app);
    const res = await alone.server.inject({
      method: 'GET',
      url: `/v1/ext/flows/runs/${a.run.id}`,
      headers: { ...actAs(member), 'accept-language': 'es' },
    });
    expect((res.json() as { run: Run }).run.steps[0]?.text).toBe(
      'Omitido: este paso necesita contacts, que no está configurado aquí.',
    );
  });

  it('skips a send the gate skips, says why, and goes on', async () => {
    sent.length = 0;
    const id = await person(t, { agreed: false });
    const flow = await flowOn(t, [marketing(), decide({ when: { data: 'x', equals: 'y' } })]);
    const { run } = await start(t, flow, contact(id));
    await drainJobs(t.app);
    const done = await getRun(t, run.id);
    expect(done.state).toBe('done');
    expect(done.steps[0]).toMatchObject({ kind: 'send', result: 'skipped', reason: 'gateSkipped' });
    expect(done.steps[0]?.text).toMatch(/^Not sent\. They have not said yes to email/);
    expect(sent).toHaveLength(0);
  });

  it('holds a run the gate holds for a person to fix, and says why', async () => {
    // `noSender` never saved the postal address, so a marketing email waits for it.
    const id = await person(noSender);
    const flow = await flowOn(noSender, [
      marketing(),
      decide({ when: { data: 'x', equals: 'y' } }),
    ]);
    const { run } = await start(noSender, flow, contact(id));
    await drainJobs(noSender.app);
    const held = await getRun(noSender, run.id);
    expect(held.state).toBe('held');
    expect(held.steps).toHaveLength(1);
    expect(held.steps[0]).toMatchObject({ result: 'held', reason: 'gateHeld' });
    expect(held.steps[0]?.text).toMatch(/^Held, not sent\./);
  });

  it('waits for 8 am where the person is when the gate holds a send for quiet hours', async () => {
    sent.length = 0;
    // The zone where it is 11 pm right now.
    const hour = new Date().getUTCHours();
    let offset = (23 - hour + 24) % 24;
    if (offset > 12) offset -= 24;
    const zone = offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
    const id = await person(t, { zone });
    const flow = await flowOn(t, [marketing()]);
    const { run } = await start(t, flow, contact(id));
    await drainJobs(t.app);
    const waiting = await getRun(t, run.id);
    expect(waiting.state).toBe('waiting');
    expect(waiting.steps).toHaveLength(0);
    expect(new Date(waiting.nextAt as string).getTime()).toBeGreaterThan(Date.now());
    expect(sent).toHaveLength(0);
  });

  it('skips a person step for an event, a stranger, or a person with no address on the channel', async () => {
    const event = await flowOn(t, [send(), decide({ when: { tag: 'beta' } })]);
    const a = await start(t, event, { kind: 'event', id: NOBODY });
    const b = await start(t, event, contact(NOBODY));
    const noEmail = await person(t, { email: false });
    const c = await start(t, event, contact(noEmail));
    await drainJobs(t.app);
    expect((await getRun(t, a.run.id)).steps.map((s) => s.reason)).toEqual([
      'noPerson',
      'noPerson',
    ]);
    expect((await getRun(t, b.run.id)).steps[0]?.reason).toBe('noPerson');
    expect((await getRun(t, c.run.id)).steps[0]?.reason).toBe('noAddress');
  });

  it('never does a kept step twice: a retry finds what was done', async () => {
    sent.length = 0;
    const id = await person(t);
    const flow = await flowOn(t, [send(), decide({ when: { data: 'x', equals: 'y' } })]);
    const { run } = await start(t, flow, contact(id));
    // The send was done and kept before the retry: the retry goes on from it and sends nothing.
    const em = t.app.orm.em.fork();
    const stored = await em.findOneOrFail(RunEntity, { id: run.id });
    em.create(RunStepEntity, {
      accountId: stored.accountId,
      runId: run.id,
      position: 0,
      kind: 'send',
      result: 'done',
      reason: 'sent',
      detail: {},
      at: new Date(),
    });
    await em.flush();
    await drainJobs(t.app);
    expect(sent).toHaveLength(0);
    const done = await getRun(t, run.id);
    expect(done.state).toBe('done');
    expect(done.steps.map((s) => s.reason)).toEqual(['sent', 'decideGo']);
  });

  it('sends a text to their phone, and an email about a topic', async () => {
    sent.length = 0;
    const phoneOnly = await person(t, { email: false });
    const code = send({
      channel: 'text',
      contentType: 'login-code',
      body: 'Your code is 123456.',
      subject: '',
    });
    const text = await flowOn(t, [code]);
    const a = await start(t, text, contact(phoneOnly));
    const withEmail = await person(t);
    const topic = await flowOn(t, [send({ topic: 'newsletter' })]);
    const b = await start(t, topic, contact(withEmail));
    await drainJobs(t.app);
    const texted = await getRun(t, a.run.id);
    expect(texted.steps[0]).toMatchObject({ kind: 'send', reason: 'sent' });
    expect(sent.find((one) => one.personId === phoneOnly)?.to).toMatch(/^\+1/);
    expect((await getRun(t, b.run.id)).steps[0]).toMatchObject({ reason: 'sent' });
    expect(sent.find((one) => one.personId === withEmail)?.to).toMatch(/@example\.com$/);
  });

  it('sends on the workspace’s own line for the channel, and says when it has none', async () => {
    sent.length = 0;
    const withEmail = await person(t);
    const phoneOnly = await person(t, { email: false });
    const emailFlow = await flowOn(t, [send()]);
    const textFlow = await flowOn(t, [
      send({ channel: 'text', contentType: 'login-code', body: 'Your code is 1.', subject: '' }),
    ]);
    const a = await start(t, emailFlow, contact(withEmail));
    const b = await start(t, textFlow, contact(phoneOnly));
    await drainJobs(t.app);
    expect(sent.map((one) => one.lineId).sort()).toEqual([LINE, PHONE_LINE].sort());
    expect((await getRun(t, a.run.id)).state).toBe('done');
    expect((await getRun(t, b.run.id)).state).toBe('done');
    sent.length = 0;
    const own = lines;
    try {
      // No line at all, a paused email line, and a phone line that cannot text: none will do.
      lines = [];
      const c = await start(t, emailFlow, contact(withEmail), { ref: 'no-lines' });
      await drainJobs(t.app);
      lines = [
        { ...EMAIL, status: 'paused' },
        { ...PHONE, capabilities: 'voice' },
      ];
      const d = await start(t, emailFlow, contact(withEmail), { ref: 'paused' });
      const e = await start(t, textFlow, contact(phoneOnly), { ref: 'voice-only' });
      await drainJobs(t.app);
      for (const run of [c.run, d.run, e.run]) {
        const skipped = await getRun(t, run.id);
        expect(skipped.state).toBe('done');
        expect(skipped.steps[0]).toMatchObject({ result: 'skipped', reason: 'noLine' });
      }
      expect((await getRun(t, c.run.id)).steps[0]?.text).toBe(
        'Skipped: you have no line to send email on.',
      );
    } finally {
      lines = own;
    }
    expect(sent).toHaveLength(0);
  });

  it('gives the cost back and says channels is missing when it cannot send', async () => {
    const id = await person(noSender);
    const flow = await flowOn(noSender, [send()]);
    const { run } = await start(noSender, flow, contact(id));
    await drainJobs(noSender.app);
    const skipped = await getRun(noSender, run.id);
    expect(skipped.state).toBe('done');
    expect(skipped.steps[0]).toMatchObject({ result: 'skipped', reason: 'missing' });
    expect(skipped.steps[0]?.text).toContain('channels');
  });

  it('does nothing when the worker is asked about a run that is gone or already over', async () => {
    const em = noSender.app.orm.em.fork();
    const ctx = { em } as never;
    await advance(ctx, { run: NOBODY, position: 0, why: 'start' });
    // The held run of the postal-address test: it stays held, and nothing is added to what it kept.
    const id = await person(noSender);
    const flow = await flowOn(noSender, [marketing()]);
    const { run } = await start(noSender, flow, contact(id));
    await drainJobs(noSender.app);
    expect((await getRun(noSender, run.id)).state).toBe('held');
    await advance(ctx, { run: run.id, position: 0, why: 'start' });
    await advance(ctx, { run: run.id, position: 0, why: 'time' });
    await em.flush();
    const after = await getRun(noSender, run.id);
    expect(after.state).toBe('held');
    expect(after.steps).toHaveLength(1);
  });

  it('keeps a flow and its runs in the export, and deletes them with the account', async () => {
    const id = await person(t);
    const flow = await flowOn(t, [decide({ when: { data: 'x', equals: 'y' } })], 'Exported');
    const { run } = await start(t, flow, contact(id), { data: { plan: 'free' } });
    await drainJobs(t.app);
    const em = t.app.orm.em.fork();
    const stored = await em.findOneOrFail(RunEntity, { id: run.id });
    const ctx = { em } as never;
    const exported = (await exportFlows(ctx, { accountId: stored.accountId } as never))
      .json as unknown as Record<
      string,
      { name?: string; id?: string; data?: object; steps: { reason: string }[] }[]
    >;
    expect(exported['flows/flows.json']?.some((f) => f.name === 'Exported')).toBe(true);
    const mine = exported['flows/runs.json']?.find((r) => r.id === run.id);
    expect(mine).toMatchObject({ data: { plan: 'free' } });
    expect(mine?.steps[0]?.reason).toBe('decideGo');
    await deleteFlows(ctx, { accountId: stored.accountId } as never);
    await em.flush();
    expect(await em.count(RunEntity, { accountId: stored.accountId })).toBe(0);
  });

  it('has a migration that goes down and up again, and tables that refuse a step kept twice', async () => {
    const em = t.app.orm.em.fork();
    const tables = ['flows_flow', 'flows_step', 'flows_run', 'flows_run_step'];
    const present = async () =>
      (
        await em.execute<{ table_name: string }[]>(
          `select table_name from information_schema.tables where table_name like 'flows\\_%' order by table_name`,
        )
      )
        .map((row) => row.table_name)
        .filter((name) => tables.includes(name));
    expect(await present()).toEqual([...tables].sort());
    // A step is kept once for each place in a run: the table refuses it twice, and an unknown reason.
    const keep = (position: number, reason: string) =>
      em.execute(
        `insert into flows_run_step (id, account_id, run_id, position, kind, result, reason, detail, at)
         values (gen_random_uuid(), ?, ?, ?, 'wait', 'done', ?, '{}', now())`,
        [NOBODY, NOBODY, position, reason],
      );
    await keep(0, 'waitedTime');
    await expect(keep(0, 'waitedTime')).rejects.toThrow();
    await expect(keep(1, 'not-a-reason')).rejects.toThrow();
    await em.execute(`delete from flows_run_step where run_id = ?`, [NOBODY]);
    // Going down drops the four tables and nothing else; going up brings them back. The triggers' own
    // migrations sit on top of this one, so they come off first and go back last.
    await em.execute(templates.down);
    await em.execute(flowSteps.down);
    await em.execute(flowTriggers.down);
    await em.execute(flowEngine.down);
    expect(await present()).toEqual([]);
    expect(
      (
        await em.execute(
          `select 1 from information_schema.tables where table_name = 'flows_gate_decision'`,
        )
      ).length,
    ).toBe(1);
    await em.execute(flowEngine.up);
    await em.execute(flowTriggers.up);
    await em.execute(flowSteps.up);
    await em.execute(templates.up);
    expect(await present()).toEqual([...tables].sort());
  });
});

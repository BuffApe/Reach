// @vitest-environment node
// What starts a flow (C-066), against a real `contacts`: an event the business's product sends (by name,
// once however often it is sent), a time on the person's own clock (once, every week, a day counted from a
// date), and a person or a package starting it. Made-up people only.

import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runKind } from './flow-kinds.ts';
import flowTriggers from './migrations/0006-flow-triggers.ts';
import { clockIn } from './quiet.ts';
import flows from './server.ts';

const NOBODY = '01928c6e-0000-7000-8000-00000000dead';

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
};
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: grant,
});

interface Run {
  id: string;
  state: string;
  position: number;
  nextAt: string | null;
  waitEvent: string | null;
  steps: { kind: string; reason: string; text: string }[];
}
interface Flow {
  id: string;
  state: string;
  trigger: { kind: string } & Record<string, unknown>;
}

const decide = { kind: 'decide', settings: { when: { data: 'x', equals: 'y' } } };
const wait = (settings: object) => ({ kind: 'wait', settings });

describe('what starts a flow', () => {
  let t: TestApp;
  let key = '';
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, flows],
    });
    const made = await call('POST', '/v1/ext/contacts/events/source', { name: 'Lumen Notes app' });
    key = (made.json() as { key: string }).key;
  });
  afterAll(async () => {
    await t?.close();
  });

  const call = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    t.server.inject({ method, url, headers: actAs(member), ...(payload ? { payload } : {}) });
  const ok = async (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) => {
    const res = await call(method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as unknown;
  };
  const db = () => t.app.orm.em.fork();

  /** A flow with its trigger, turned on. */
  const flowOn = async (steps: object[], trigger: object, state = 'on') => {
    const made = (await ok('POST', '/v1/ext/flows/flows', { name: 'Test', steps, trigger })) as {
      flow: Flow;
    };
    expect(made.flow.state).toBe('draft');
    if (state !== 'draft') await ok('PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state });
    return made.flow;
  };
  /** The product sends an event; the person it is about is made if they are not there. */
  const sends = (email: string, name: string, over: object = {}) =>
    t.server.inject({
      method: 'POST',
      url: '/v1/ext/contacts/events',
      payload: {
        key,
        name,
        person: { email, ...(over as { person?: object }).person },
        consent: { email: 'agreed' },
        ...over,
      },
    });
  const personId = async (email: string) =>
    (
      (await ok('GET', `/v1/ext/contacts/find?email=${encodeURIComponent(email)}`)) as {
        id: string;
      }
    ).id;
  /** The runs a flow has, oldest first, as the database keeps them. */
  const runsOf = async (flow: string) =>
    db().execute<
      {
        id: string;
        subject_id: string;
        state: string;
        ref: string;
        data: Record<string, string>;
        next_at: Date | null;
        position: number;
      }[]
    >(
      `select id, subject_id, state, ref, data, next_at, position from flows_run where flow_id = ? order by started_at, id`,
      [flow],
    );
  const getRun = async (id: string) =>
    ((await ok('GET', `/v1/ext/flows/runs/${id}`)) as { run: Run }).run;
  /** The time a run's waiting job was set for comes: move its jobs to now, then run the worker. */
  const timeComes = async (runId: string) => {
    await db().execute(
      `update buffcore_jobs set run_at = now() where name = 'flows.run' and payload::jsonb->>'run' = ?`,
      [runId],
    );
    await drainJobs(t.app);
  };
  let n = 0;
  const email = () => {
    n += 1;
    return `trigger${n}@example.com`;
  };

  describe('an event from the business’s product', () => {
    it('starts a run for the person the event is about, and says which event did', async () => {
      const flow = await flowOn([decide], { kind: 'event', event: 'signed_up' });
      expect(flow.trigger).toEqual({ kind: 'event', event: 'signed_up' });
      const who = email();
      expect((await sends(who, 'signed_up')).statusCode).toBe(200);
      await drainJobs(t.app);
      const [run, ...more] = await runsOf(flow.id);
      expect(more).toHaveLength(0);
      expect(run?.subject_id).toBe(await personId(who));
      expect(run?.state).toBe('done');
      expect(run?.data.event).toMatch(/^[0-9a-f-]{36}$/);
      expect((await getRun(run?.id as string)).steps.map((s) => s.reason)).toEqual(['decideGo']);
    });

    it('starts one run for the same event sent twice, and a new one for the same name another time', async () => {
      const flow = await flowOn([decide], { kind: 'event', event: 'order_paid' });
      const who = email();
      const at = '2026-11-01T10:00:00Z';
      // A product that sends it again (a retry) gives the same name, person and time.
      expect((await sends(who, 'order_paid', { at })).statusCode).toBe(200);
      expect((await sends(who, 'order_paid', { at })).statusCode).toBe(200);
      await drainJobs(t.app);
      expect(await runsOf(flow.id)).toHaveLength(1);
      // The same name at another time is another event.
      expect((await sends(who, 'order_paid', { at: '2026-11-02T10:00:00Z' })).statusCode).toBe(200);
      await drainJobs(t.app);
      expect(await runsOf(flow.id)).toHaveLength(2);
    });

    it('starts a flow for its own name only, and only while it is on', async () => {
      const wanted = await flowOn([decide], { kind: 'event', event: 'trial_ended' });
      const draft = await flowOn([decide], { kind: 'event', event: 'trial_ended' }, 'draft');
      const paused = await flowOn([decide], { kind: 'event', event: 'trial_ended' }, 'paused');
      const other = await flowOn([decide], { kind: 'event', event: 'trial_started' });
      const manual = await flowOn([decide], { kind: 'manual' });
      await sends(email(), 'trial_ended');
      await drainJobs(t.app);
      expect(await runsOf(wanted.id)).toHaveLength(1);
      for (const flow of [draft, paused, other, manual]) {
        expect(await runsOf(flow.id), flow.trigger.kind).toHaveLength(0);
      }
    });

    it('starts every flow that waits for the name, each once', async () => {
      const first = await flowOn([decide], { kind: 'event', event: 'invited' });
      const second = await flowOn([decide], { kind: 'event', event: 'invited' });
      await sends(email(), 'invited');
      await drainJobs(t.app);
      expect(await runsOf(first.id)).toHaveLength(1);
      expect(await runsOf(second.id)).toHaveLength(1);
    });

    it('skips a step that must ask another package, and says so, for a run no one is signed in for', async () => {
      // An event comes from the business's product with only its key: no member is behind the run, so
      // `contacts` refuses its calls. The step is skipped and the run goes on, instead of failing for ever.
      const tagged = {
        kind: 'decide',
        settings: { when: { tag: 'beta' }, ifMatch: 'go', otherwise: 'end' },
      };
      const flow = await flowOn([tagged, decide], { kind: 'event', event: 'tagged_signup' });
      await sends(email(), 'tagged_signup');
      await drainJobs(t.app);
      const [run] = await runsOf(flow.id);
      const seen = await getRun(run?.id as string);
      expect(seen.state).toBe('done');
      expect(seen.steps.map((s) => s.reason)).toEqual(['noAccess', 'decideGo']);
      expect(seen.steps[0]?.text).toContain('no one signed in');
      const es = await t.server.inject({
        method: 'GET',
        url: `/v1/ext/flows/runs/${run?.id}`,
        headers: { ...actAs(member), 'accept-language': 'es' },
      });
      expect((es.json() as { run: Run }).run.steps[0]?.text).toContain('sin nadie con sesión');
    });

    it('starts nothing for a test event, which is about nobody', async () => {
      const flow = await flowOn([decide], { kind: 'event', event: 'test_event' });
      await ok('POST', '/v1/ext/contacts/events/test', {});
      await drainJobs(t.app);
      expect(await runsOf(flow.id)).toHaveLength(0);
    });

    it('wakes the runs of that person that wait for the event, and no one else’s', async () => {
      const who = email();
      const other = email();
      await sends(who, 'visited');
      await sends(other, 'visited');
      const flow = await flowOn([wait({ event: 'paid' }), decide], { kind: 'manual' });
      const run = async (person: string) =>
        (
          (await ok('POST', '/v1/ext/flows/start', {
            flow: flow.id,
            subject: { kind: 'contact', id: await personId(person) },
          })) as { run: Run }
        ).run;
      const mine = await run(who);
      const theirs = await run(other);
      await drainJobs(t.app);
      expect((await getRun(mine.id)).state).toBe('waiting');
      // Another event of theirs wakes nothing; the event of the name wakes only the one it is about.
      await sends(who, 'refunded');
      await drainJobs(t.app);
      expect((await getRun(mine.id)).state).toBe('waiting');
      await sends(who, 'paid');
      await drainJobs(t.app);
      const woken = await getRun(mine.id);
      expect(woken.state).toBe('done');
      expect(woken.steps[0]).toMatchObject({ kind: 'wait', reason: 'waitedEvent' });
      expect((await getRun(theirs.id)).state).toBe('waiting');
    });
  });

  describe('what a flow says starts it', () => {
    it('is manual unless said, and can be changed to an event or a time', async () => {
      const made = (await ok('POST', '/v1/ext/flows/flows', {
        name: 'Plain',
        steps: [decide],
      })) as { flow: Flow };
      expect(made.flow.trigger).toEqual({ kind: 'manual' });
      const event = (await ok('PUT', `/v1/ext/flows/flows/${made.flow.id}/trigger`, {
        kind: 'event',
        event: 'signed_up',
      })) as { flow: Flow };
      expect(event.flow.trigger).toEqual({ kind: 'event', event: 'signed_up' });
      const time = (await ok('PUT', `/v1/ext/flows/flows/${made.flow.id}/trigger`, {
        kind: 'time',
        at: '09:30',
        when: { kind: 'weekly', day: 'mon' },
      })) as { flow: Flow };
      expect(time.flow.trigger).toEqual({
        kind: 'time',
        at: '09:30',
        when: { kind: 'weekly', day: 'mon' },
      });
      // An event name is a short word in lower case, never a sentence; a time of day is on a 24-hour clock.
      for (const body of [
        { kind: 'event', event: 'Signed Up' },
        { kind: 'event' },
        { kind: 'time', at: '25:00', when: { kind: 'weekly', day: 'mon' } },
        { kind: 'time', at: '09:00', when: { kind: 'weekly', day: 'someday' } },
        { kind: 'message_arrives' },
      ]) {
        const refused = await call('PUT', `/v1/ext/flows/flows/${made.flow.id}/trigger`, body);
        expect(refused.statusCode, JSON.stringify(body)).toBe(400);
      }
      expect(
        (await call('PUT', `/v1/ext/flows/flows/${NOBODY}/trigger`, { kind: 'manual' })).statusCode,
      ).toBe(404);
    });

    it('starts a flow of any trigger when a person or a package asks, on its own say-so', async () => {
      const flow = await flowOn([decide], { kind: 'event', event: 'signed_up' });
      const who = email();
      await sends(who, 'other_thing');
      const started = (await ok('POST', '/v1/ext/flows/start', {
        flow: flow.id,
        subject: { kind: 'contact', id: await personId(who) },
        ref: 'by-hand',
      })) as { created: boolean };
      expect(started.created).toBe(true);
    });
  });

  describe('a time, on the person’s own clock', () => {
    /** A person with a time zone of their own. */
    const person = async (zone?: string) => {
      const made = (await ok('POST', '/v1/ext/contacts/people', {
        name: 'Zoe',
        email: email(),
        ...(zone ? { zone } : {}),
      })) as { person: { id: string } };
      return made.person.id;
    };
    const at = (flow: string, who: string, data?: object) =>
      call('POST', '/v1/ext/flows/schedule', { flow, person: who, ...(data ? { data } : {}) });
    const tomorrow = () => new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const once = (on: string, time = '09:00') => ({
      kind: 'time',
      at: time,
      when: { kind: 'once', on },
    });

    it('puts a person on a flow that starts once: it waits for their own 9 am, then runs', async () => {
      const day = tomorrow();
      const flow = await flowOn([decide], once(day));
      const who = await person('America/Chicago');
      const res = await at(flow.id, who);
      expect(res.statusCode, res.body).toBe(200);
      const { run, created } = res.json() as { run: Run; created: boolean };
      expect(created).toBe(true);
      expect(run.state).toBe('waiting');
      // 9 am in Chicago, in winter or summer: the zone knows.
      const clock = clockIn('America/Chicago', new Date(run.nextAt as string));
      expect([clock.year, clock.month, clock.day, clock.hour, clock.minute]).toEqual([
        ...day.split('-').map(Number),
        9,
        0,
      ]);
      // Nothing runs before its time.
      await drainJobs(t.app);
      expect((await getRun(run.id)).state).toBe('waiting');
      await timeComes(run.id);
      const done = await getRun(run.id);
      expect(done.state).toBe('done');
      expect(done.steps.map((s) => s.reason)).toEqual(['decideGo']);
      // The same person on the same day is the one run.
      const again = (await at(flow.id, who)).json() as { run: Run; created: boolean };
      expect(again.created).toBe(false);
      expect(again.run.id).toBe(run.id);
    });

    it('puts a person with no time zone of their own on the one contacts gives them', async () => {
      const flow = await flowOn([decide], once(tomorrow(), '08:15'));
      const res = await at(flow.id, await person());
      const { run } = res.json() as { run: Run };
      // `contacts` always says a zone (their file, their phone, or the business's own); here, the business's.
      expect(new Date(run.nextAt as string).getUTCMinutes()).toBe(15);
    });

    it('does not run the first step as a wake: a wait that comes first still waits', async () => {
      const flow = await flowOn([wait({ minutes: 60 }), decide], once(tomorrow()));
      const { run } = (await (await at(flow.id, await person('UTC'))).json()) as { run: Run };
      await timeComes(run.id);
      const waiting = await getRun(run.id);
      expect(waiting).toMatchObject({ state: 'waiting', position: 0 });
      expect(waiting.steps).toHaveLength(0);
      expect(new Date(waiting.nextAt as string).getTime()).toBeGreaterThan(
        Date.now() + 59 * 60_000,
      );
    });

    it('counts a day from a date of each person that the call gives', async () => {
      const trial = {
        kind: 'time',
        at: '10:00',
        when: { kind: 'relative', days: -2, from: { data: 'trialEnds' } },
      };
      const flow = await flowOn([decide], trial);
      const who = await person('UTC');
      const missing = await at(flow.id, who);
      expect(missing.statusCode).toBe(400);
      expect(missing.body).toContain('date of each person');
      const end = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
      const res = await at(flow.id, who, { trialEnds: end });
      expect(res.statusCode, res.body).toBe(200);
      const { run } = res.json() as { run: Run };
      const expected = new Date(`${end}T10:00:00Z`).getTime() - 2 * 86_400_000;
      expect(new Date(run.nextAt as string).getTime()).toBe(expected);
    });

    it('queues the next week as each one starts, for a flow that starts every week', async () => {
      const flow = await flowOn([decide], {
        kind: 'time',
        at: '09:00',
        when: { kind: 'weekly', day: 'wed' },
      });
      const who = await person('UTC');
      const { run } = (await (await at(flow.id, who)).json()) as { run: Run };
      expect(await runsOf(flow.id)).toHaveLength(1);
      await timeComes(run.id);
      expect((await getRun(run.id)).state).toBe('done');
      const [first, second] = (await runsOf(flow.id)) as [
        Awaited<ReturnType<typeof runsOf>>[number],
        Awaited<ReturnType<typeof runsOf>>[number],
      ];
      expect(first.id).toBe(run.id);
      expect(second.state).toBe('waiting');
      // The week after, to the minute, on the same clock.
      const week =
        new Date(second.next_at as Date).getTime() - new Date(run.nextAt as string).getTime();
      expect(week).toBe(7 * 86_400_000);
      expect(second.data.zone).toBe('UTC');
      // And it goes on: the week after that is queued when this one starts.
      await timeComes(second.id);
      expect(await runsOf(flow.id)).toHaveLength(3);
    });

    it('ends a run whose flow was turned off or changed, and queues no week after it', async () => {
      const weekly = await flowOn([decide], {
        kind: 'time',
        at: '09:00',
        when: { kind: 'weekly', day: 'thu' },
      });
      const who = await person('UTC');
      const { run } = (await (await at(weekly.id, who)).json()) as { run: Run };
      await ok('PUT', `/v1/ext/flows/flows/${weekly.id}/state`, { state: 'paused' });
      await timeComes(run.id);
      const ended = await getRun(run.id);
      expect(ended.state).toBe('ended');
      expect(ended.steps).toHaveLength(0);
      expect(await runsOf(weekly.id)).toHaveLength(1);
      // Changed to something that does not start at a time: the same.
      const changed = await flowOn([decide], once(tomorrow()));
      const other = (await (await at(changed.id, await person('UTC'))).json()) as { run: Run };
      await ok('PUT', `/v1/ext/flows/flows/${changed.id}/trigger`, { kind: 'manual' });
      await timeComes(other.run.id);
      expect((await getRun(other.run.id)).state).toBe('ended');
    });

    it('refuses what cannot be put on a time, and says why', async () => {
      const day = tomorrow();
      const timed = await flowOn([decide], once(day));
      const draft = await flowOn([decide], once(day), 'draft');
      const manual = await flowOn([decide], { kind: 'manual' });
      const gone = await flowOn([decide], once('2020-01-01'));
      const who = await person('UTC');
      expect((await at(draft.id, who)).statusCode).toBe(409);
      const notTimed = await at(manual.id, who);
      expect(notTimed.statusCode).toBe(409);
      expect(notTimed.body).toContain('does not start at a time');
      const passed = await at(gone.id, who);
      expect(passed.statusCode).toBe(409);
      expect(passed.body).toContain('already passed');
      expect((await at(NOBODY, who)).statusCode).toBe(404);
      expect((await at(timed.id, NOBODY)).statusCode).toBe(404);
      // In Spanish too.
      const es = await t.server.inject({
        method: 'POST',
        url: '/v1/ext/flows/schedule',
        headers: { ...actAs(member), 'accept-language': 'es' },
        payload: { flow: gone.id, person: who },
      });
      expect(es.body).toContain('ya pasó');
    });
  });

  it('puts a person on a time with no contacts there: their zone is UTC, and nothing is checked', async () => {
    const flowsOnly = { flows: grant.flows };
    const alone = defineProduct({ ...product, extensions: flowsOnly });
    const bare = await createProductTestApp({
      product: alone,
      modules: [...buffcoreModules(alone), flows],
    });
    try {
      const inject = (method: 'POST' | 'PUT', url: string, payload: object) =>
        bare.server.inject({ method, url, headers: actAs(member), payload });
      const made = await inject('POST', '/v1/ext/flows/flows', {
        name: 'Alone',
        steps: [decide],
        trigger: { kind: 'time', at: '09:00', when: { kind: 'weekly', day: 'mon' } },
      });
      const id = (made.json() as { flow: { id: string } }).flow.id;
      await inject('PUT', `/v1/ext/flows/flows/${id}/state`, { state: 'on' });
      const res = await inject('POST', '/v1/ext/flows/schedule', { flow: id, person: NOBODY });
      expect(res.statusCode, res.body).toBe(200);
      const { run } = res.json() as { run: Run };
      expect(new Date(run.nextAt as string).getUTCHours()).toBe(9);
      // A weekly run in an app with no `contacts` still queues the week after.
      await bare.app.orm.em
        .fork()
        .execute(`update buffcore_jobs set run_at = now() where name = 'flows.run'`);
      await drainJobs(bare.app);
      const count = await bare.app.orm.em.fork().execute(`select id from flows_run`);
      expect(count).toHaveLength(2);
    } finally {
      await bare.close();
    }
  });

  it('fails a step for any reason other than no one being signed in, and does not hide it', async () => {
    // Only a 401 is a skip; anything else is a step that did not run and must be tried again.
    await expect(
      runKind({
        ctx: {} as never,
        accountId: NOBODY,
        run: { subjectKind: 'contact', subjectId: NOBODY, data: {} } as never,
        step: { kind: 'decide', settings: { when: { tag: 'x' } } } as never,
        now: new Date(),
      }),
    ).rejects.toThrow();
  });

  it('has a migration that goes down and up again, and refuses a trigger it does not know', async () => {
    const em = db();
    const flow = await flowOn([decide], { kind: 'event', event: 'signed_up' });
    const kind = async () =>
      (
        await em.execute<{ trigger: string }[]>(`select trigger from flows_flow where id = ?`, [
          flow.id,
        ])
      )[0]?.trigger;
    const insert = (trigger: string) =>
      em.execute(
        `insert into flows_flow (id, account_id, name, trigger, state, source, created_at)
         values (gen_random_uuid(), ?, 'x', ?, 'draft', 'owner', now())`,
        [NOBODY, trigger],
      );
    await expect(insert('start')).rejects.toThrow();
    // Going down gives every trigger its old name, and drops what an event or a time needed.
    await em.execute(flowTriggers.down);
    expect(await kind()).toBe('start');
    await insert('start');
    // Going up calls what a person or a package started `manual`, and keeps the rest.
    await em.execute(flowTriggers.up);
    const old = await em.execute<{ trigger: string }[]>(
      `select trigger from flows_flow where account_id = ?`,
      [NOBODY],
    );
    expect(old.map((row) => row.trigger)).toEqual(['manual']);
    await em.execute(`delete from flows_flow where account_id = ?`, [NOBODY]);
    await expect(insert('start')).rejects.toThrow();
    await insert('time');
    await em.execute(`delete from flows_flow where account_id = ?`, [NOBODY]);
  });
});

// @vitest-environment node
// The steps that act on a person and the team (C-067): tag, update and alert, against a real `contacts` and
// a stand-in for `conversations`. Each is asked of the other package by key; one whose package is not there
// is skipped and said; a run an event started runs as the flow on the worker (C-135). Made-up people only.

import { defineProduct } from '@buffcore/config';
import { route, zId } from '@buffcore/contracts';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import flows from './server.ts';
import { takeNow } from './test/product-flows.ts';

const STRANGER = '01928c6e-0000-7000-8000-00000000dead';

/** What the stand-in `conversations` was asked to alert. */
const alerts: { text: string; ref: string; personId?: string | undefined }[] = [];
const standIn = defineExtension({
  key: 'conversations',
  description: 'A stand-in for the team inbox, for tests: it keeps every alert it is asked for.',
  requires: { buffcore: '0.8.16' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['conversations.alert'],
  routes: [
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/conversations/alert',
        body: z.object({
          text: z.string(),
          ref: z.string(),
          personId: zId.optional(),
        }),
        response: z.object({ ok: z.boolean() }),
        name: 'alert',
        action: { risk: 'low' },
        description: 'A test stand-in that keeps what it is asked to alert and answers ok.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        alerts.push(body);
        return { ok: true };
      },
    ),
  ],
});

/** A `contacts` older than C-067: it finds a person (always the same one) and offers nothing to change them. */
const findsOnly = defineExtension({
  key: 'contacts',
  description:
    'A stand-in for the people part, for tests: it finds one made-up person and no more.',
  requires: { buffcore: '0.8.16' },
  reads: ['contact'],
  hosts: [],
  offers: ['contacts.find'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/contacts/find',
        query: z.object({ id: zId.optional() }),
        response: z.object({ id: zId.nullable(), tags: z.array(z.string()) }),
        name: 'find',
        description: 'A test stand-in that answers the one person it knows.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ query }) => ({ id: query.id ?? null, tags: [] }),
    ),
  ],
});

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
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

interface Run {
  id: string;
  state: string;
  steps: { kind: string; result: string; reason: string; text: string }[];
}

const tag = (name: string) => ({ kind: 'tag', settings: { tag: name } });
const update = (field: string, value: string) => ({ kind: 'update', settings: { field, value } });
const alert = (text: string) => ({ kind: 'alert', settings: { text } });

describe('the steps that tag, update and alert', () => {
  let t: TestApp; // contacts and a team inbox
  let noInbox: TestApp; // contacts only
  let alone: TestApp; // flows only
  let findOnly: TestApp; // a `contacts` that can find a person and do nothing else
  beforeAll(async () => {
    const both = {
      contacts: grant.contacts,
      conversations: grant.conversations,
      flows: grant.flows,
    };
    t = await createProductTestApp({
      product: product(both),
      modules: [...buffcoreModules(product(both)), contacts, standIn, flows],
    });
    const withContacts = { contacts: grant.contacts, flows: grant.flows };
    noInbox = await createProductTestApp({
      product: product(withContacts),
      modules: [...buffcoreModules(product(withContacts)), contacts, flows],
    });
    const flowsOnly = { flows: grant.flows };
    alone = await createProductTestApp({
      product: product(flowsOnly),
      modules: [...buffcoreModules(product(flowsOnly)), flows],
    });
    findOnly = await createProductTestApp({
      product: product(withContacts),
      modules: [...buffcoreModules(product(withContacts)), findsOnly, flows],
    });
  });
  afterAll(async () => {
    await findOnly?.close();
    await t?.close();
    await noInbox?.close();
    await alone?.close();
  });

  const call = (
    app: TestApp,
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
    language?: string,
  ) =>
    app.server.inject({
      method,
      url,
      headers: { ...actAs(member), ...(language ? { 'accept-language': language } : {}) },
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
  const person = async (app: TestApp, name = 'Dana Ruiz') => {
    n += 1;
    const made = (await ok(app, 'POST', '/v1/ext/contacts/people', {
      name,
      email: `steps${n}@example.com`,
    })) as { person: { id: string } };
    return made.person.id;
  };
  const found = async (app: TestApp, id: string) =>
    (await ok(app, 'GET', `/v1/ext/contacts/find?id=${id}`)) as {
      name: string;
      tags: string[];
      zone: { name: string; from: string };
    };

  /** Make a flow with these steps, turn it on, start it for the subject, run the worker and read the run. */
  const runs = async (app: TestApp, steps: object[], subject: object, trigger?: object) => {
    const made = (await ok(app, 'POST', '/v1/ext/flows/flows', {
      name: 'Test flow',
      steps,
      ...(trigger ? { trigger } : {}),
    })) as { flow: { id: string } };
    await ok(app, 'PUT', `/v1/ext/flows/flows/${made.flow.id}/state`, { state: 'on' });
    if (trigger) return made.flow.id;
    const started = (await ok(app, 'POST', '/v1/ext/flows/start', {
      flow: made.flow.id,
      subject,
    })) as { run: Run };
    await drainJobs(app.app);
    return started.run.id;
  };
  const seen = async (app: TestApp, id: string, language?: string) => {
    const res = await call(app, 'GET', `/v1/ext/flows/runs/${id}`, undefined, language);
    expect(res.statusCode, res.body).toBe(200);
    return (res.json() as { run: Run }).run;
  };
  const reasons = (run: Run) => run.steps.map((s) => [s.kind, s.result, s.reason]);

  it('tags the person, and a tag they already have changes nothing', async () => {
    const id = await person(t);
    const run = await seen(
      t,
      await runs(t, [tag(' Beta User '), tag('beta user')], { kind: 'contact', id }),
    );
    expect(run.state).toBe('done');
    expect(reasons(run)).toEqual([
      ['tag', 'done', 'tagged'],
      ['tag', 'done', 'tagged'],
    ]);
    expect(run.steps[0]?.text).toBe('Tagged “beta user”.');
    expect((await found(t, id)).tags).toEqual(['beta user']);
  });

  it('changes the person’s name and time zone, and says so in both languages', async () => {
    const id = await person(t);
    const id2 = await runs(
      t,
      [update('name', 'Dana Ruiz-Ortega'), update('zone', 'Europe/London')],
      { kind: 'contact', id },
    );
    const run = await seen(t, id2);
    expect(reasons(run)).toEqual([
      ['update', 'done', 'updated'],
      ['update', 'done', 'updated'],
    ]);
    expect(run.steps.map((s) => s.text)).toEqual([
      'Name changed to Dana Ruiz-Ortega.',
      'Time zone set to Europe/London.',
    ]);
    const now = await found(t, id);
    expect(now.name).toBe('Dana Ruiz-Ortega');
    expect(now.zone).toEqual({ name: 'Europe/London', from: 'file' });
    const es = await seen(t, id2, 'es');
    expect(es.steps.map((s) => s.text)).toEqual([
      'Nombre cambiado a Dana Ruiz-Ortega.',
      'Zona horaria cambiada a Europe/London.',
    ]);
  });

  it('tells the team through conversations, with the run and step as its reference and never a message', async () => {
    alerts.length = 0;
    const id = await person(t);
    const run = await seen(
      t,
      await runs(t, [alert('A beta user just finished setup.')], { kind: 'contact', id }),
    );
    expect(reasons(run)).toEqual([['alert', 'done', 'alerted']]);
    expect(run.steps[0]?.text).toBe('The team was told: A beta user just finished setup.');
    expect(alerts).toEqual([
      { text: 'A beta user just finished setup.', ref: `flow-run-${run.id}-0`, personId: id },
    ]);
    // An alert about an event has no person to name.
    alerts.length = 0;
    await seen(t, await runs(t, [alert('Something happened.')], { kind: 'event', id: STRANGER }));
    expect(alerts.map((a) => a.personId)).toEqual([undefined]);
  });

  it('leaves a plain note on the run while conversations cannot alert the team yet', async () => {
    const id = await person(noInbox);
    const runId = await runs(noInbox, [alert('Maya should look at this.')], {
      kind: 'contact',
      id,
    });
    const run = await seen(noInbox, runId);
    expect(run.state).toBe('done');
    expect(reasons(run)).toEqual([['alert', 'done', 'alertNoted']]);
    expect(run.steps[0]?.text).toBe('Noted for the team: Maya should look at this.');
    const es = await seen(noInbox, runId, 'es');
    expect(es.steps[0]?.text).toBe('Nota para el equipo: Maya should look at this.');
  });

  it('skips a step whose package is not there, and says which', async () => {
    const id = await person(t);
    const run = await seen(
      alone,
      await runs(alone, [tag('beta'), update('name', 'Dana'), alert('Hello team')], {
        kind: 'contact',
        id,
      }),
    );
    expect(run.state).toBe('done');
    expect(reasons(run)).toEqual([
      ['tag', 'skipped', 'missing'],
      ['update', 'skipped', 'missing'],
      ['alert', 'done', 'alertNoted'],
    ]);
    expect(run.steps[0]?.text).toContain('contacts');
  });

  it('skips a tag or an update when contacts can find the person but not change them', async () => {
    const run = await seen(
      findOnly,
      await runs(findOnly, [tag('beta'), update('name', 'Dana')], {
        kind: 'contact',
        id: STRANGER,
      }),
    );
    expect(run.state).toBe('done');
    expect(reasons(run)).toEqual([
      ['tag', 'skipped', 'missing'],
      ['update', 'skipped', 'missing'],
    ]);
  });

  it('skips a person step for an event or for someone who is not there', async () => {
    const event = await seen(
      t,
      await runs(t, [tag('beta'), update('name', 'Dana')], { kind: 'event', id: STRANGER }),
    );
    expect(reasons(event)).toEqual([
      ['tag', 'skipped', 'noPerson'],
      ['update', 'skipped', 'noPerson'],
    ]);
    const stranger = await seen(
      t,
      await runs(t, [tag('beta'), update('zone', 'Asia/Tokyo')], { kind: 'contact', id: STRANGER }),
    );
    expect(reasons(stranger)).toEqual([
      ['tag', 'skipped', 'noPerson'],
      ['update', 'skipped', 'noPerson'],
    ]);
  });

  it('refuses a step with nothing to do or a time zone that is not one, when the flow is made', async () => {
    for (const step of [
      { kind: 'tag', settings: { tag: '  ' } },
      { kind: 'update', settings: { field: 'name', value: '' } },
      { kind: 'update', settings: { field: 'zone', value: 'Mars/Base' } },
      { kind: 'update', settings: { field: 'stage', value: 'lead' } },
      { kind: 'alert', settings: { text: '' } },
    ]) {
      const res = await call(t, 'POST', '/v1/ext/flows/flows', { name: 'Bad', steps: [step] });
      expect(res.statusCode, JSON.stringify(step)).toBe(400);
    }
  });

  it('tags and updates in a run an event started, as the flow that was turned on, and leaves the note', async () => {
    // The product's event starts the run with no member behind it (C-135): the worker's job runs it
    // as the flow, with what it was allowed when it was turned on, so `contacts` answers it.
    const flow = await runs(
      noInbox,
      [tag('beta'), update('name', 'Dana'), alert('A signup came in.')],
      {},
      { kind: 'event', event: 'signed_up_beta' },
    );
    const made = await noInbox.server.inject({
      method: 'POST',
      url: '/v1/ext/contacts/events/source',
      headers: actAs(member),
      payload: { name: 'Lumen Notes app' },
    });
    const eventKey = (made.json() as { key?: string }).key ?? '';
    const sent = await noInbox.server.inject({
      method: 'POST',
      url: '/v1/ext/contacts/events',
      payload: {
        key: eventKey,
        name: 'signed_up_beta',
        person: { email: 'event-steps@example.com' },
        consent: { email: 'agreed' },
      },
    });
    expect(sent.statusCode, sent.body).toBe(200);
    await takeNow(noInbox.app);
    const [row] = await noInbox.app.orm.em
      .fork()
      .execute<{ id: string }[]>(`select id from flows_run where flow_id = ?`, [flow]);
    const run = await seen(noInbox, row?.id as string);
    expect(run.state).toBe('done');
    expect(reasons(run)).toEqual([
      ['tag', 'done', 'tagged'],
      ['update', 'done', 'updated'],
      ['alert', 'done', 'alertNoted'],
    ]);
  });
});

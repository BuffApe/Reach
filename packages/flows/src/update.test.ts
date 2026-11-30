// @vitest-environment node
// Updates (C-013), against a real `contacts` and stand-ins for `channels` and `reach`: what she wants to tell people
// becomes a draft written by the AI (from a fixture here) or, without it, from her own words; the audience is a filter
// and a topic asked of `contacts` by key, never a list; tomorrow at ten is on each person's own clock and says where
// each zone came from; the update is a draft flow with one send step; and every line, topic and template it names
// must be the workspace's own. Made-up people only.

import { defineProduct } from '@buffcore/config';
import { route } from '@buffcore/contracts';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { FlowEntity, StepEntity } from './flow-entity.ts';
import updates from './migrations/0010-updates.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import flows from './server.ts';
import { plainDraft } from './update-draft.ts';
import { UpdateAudienceEntity, UpdateEntity } from './update-entity.ts';
import { NO_UPDATE, writeNewsletter } from './update-purpose.ts';
import { spanOf, tomorrowOf } from './update-time.ts';

const HELLO = '01928c6e-0000-7000-8000-0000000000a1';
const PHONE = '01928c6e-0000-7000-8000-0000000000a2';
const NOBODY = '01928c6e-0000-7000-8000-00000000dead';

const lines = [
  {
    id: HELLO,
    kind: 'email',
    capabilities: 'both',
    status: 'active',
    address: 'hello@lumen.example',
  },
  { id: PHONE, kind: 'phone', capabilities: 'texts', status: 'active', address: '+14155550100' },
];

/** A stand-in for `channels`: it lists one email line and one phone line. */
const channels = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the sending part, for tests: it lists one email line and one phone line.',
  requires: { buffcore: '0.8.16' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/lines',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.unknown(),
        name: 'list_lines',
        description: 'A test stand-in that lists the lines the test gives it.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({ items: lines, nextCursor: null }),
    ),
  ],
});

/** A stand-in for `reach`: what the site profile says of the business. */
const reach = defineExtension({
  key: 'reach',
  description: 'A stand-in for the reach package: the business profile an update is written from.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content'],
  hosts: [],
  offers: ['reach.get_site'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/reach/site',
        response: z.unknown(),
        name: 'get_site',
        description: 'A test double that answers the business profile.',
        carries: ['content'],
        closedBecause: 'A test double',
      }),
      async () => ({
        profile: {
          businessName: 'Lumen Notes',
          line: 'Notes that sort themselves.',
          tone: 'Friendly',
        },
      }),
    ),
  ],
});

const CSV = 'Tell my beta users the CSV export is live.';
const usage = { inputTokens: 300, outputTokens: 100 };
const ai: AiConfig = {
  classes: { flows: { providers: ['anthropic'] } },
  profiles: {
    'flows.write_newsletter': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 700, timeoutMs: 20_000 },
    },
  },
  fixtures: {
    'flows.write_newsletter': [
      {
        when: { intent: CSV },
        output: {
          subject: 'The CSV export is live',
          body: 'Hi there,\n\nYou can now export every note.',
        },
        usage,
      },
      // An answer that fails its check (a {variable} in it): the plain draft is used instead.
      {
        when: { intent: 'Tell people about the new theme.' },
        output: { subject: 'A new theme', body: 'Hi {first name}, a new theme.' },
        usage,
      },
    ],
  },
};

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  reach: { package: 'reach-extension', reads: ['content'], hosts: [] },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
};
const product = (extensions: Partial<typeof grant>) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys', 'ai'],
    extensions,
  });

interface View {
  update: {
    id: string;
    status: string;
    fromNote: boolean;
    subject: string;
    body: string;
    lineId: string | null;
    topic: string;
    when: string;
    templateId: string | null;
  };
  audience: {
    filter: { tag?: string };
    topic: string;
    total: number;
    agreed: number;
    names: string[];
    zones: { file: number; area: number; business: number };
  };
  span: { first: string; last: string } | null;
}
interface Flow {
  flow: {
    id: string;
    source: string;
    state: string;
    trigger: { kind: string; at?: string; when?: { kind: string; on: string } };
    steps: { kind: string; settings: Record<string, unknown> }[];
  };
}

describe('updates', () => {
  let t: TestApp; // contacts, channels, reach, flows
  let alone: TestApp; // flows only
  beforeAll(async () => {
    t = await createProductTestApp({
      product: product(grant),
      modules: [...buffcoreModules(product(grant), { ai }), contacts, channels, reach, flows],
    });
    const only = { flows: grant.flows };
    alone = await createProductTestApp({
      product: product(only),
      modules: [...buffcoreModules(product(only), { ai }), flows],
    });
  });
  afterAll(async () => {
    await t?.close();
    await alone?.close();
  });

  type Method = 'GET' | 'POST' | 'PUT';
  const call = (app: TestApp, method: Method, url: string, payload?: object, language?: string) =>
    app.server.inject({
      method,
      url,
      headers: { ...actAs(member), ...(language ? { 'accept-language': language } : {}) },
      ...(payload ? { payload } : {}),
    });
  const ok = async <T>(app: TestApp, method: Method, url: string, payload?: object) => {
    const res = await call(app, method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as T;
  };
  const start = (body: object, app: TestApp = t) =>
    ok<View>(app, 'POST', '/v1/ext/flows/updates', body);
  const read = (id: string) => ok<View>(t, 'GET', `/v1/ext/flows/updates/${id}`);

  /** A person, with what they said about email and about the topic. */
  async function person(over: {
    name: string;
    email: string;
    tags?: string[];
    zone?: string;
    phone?: string;
    topics?: string[];
  }) {
    const made = await ok<{ person: { id: string } }>(t, 'POST', '/v1/ext/contacts/people', {
      name: over.name,
      email: over.email,
      tags: over.tags ?? ['beta user'],
      ...(over.zone ? { zone: over.zone } : {}),
      ...(over.phone ? { phone: over.phone } : {}),
    });
    const id = made.person.id;
    const say = (topic?: string) =>
      ok(t, 'POST', `/v1/ext/contacts/people/${id}/consent`, {
        channel: 'email',
        state: 'agreed',
        source: 'owner',
        evidence: 'beta-users.csv',
        ...(topic ? { topic } : {}),
      });
    await say();
    for (const topic of over.topics ?? ['updates']) await say(topic);
    return id;
  }

  beforeAll(async () => {
    // Two beta users who agreed to product updates (a zone from the file, one from a phone area code), a beta
    // user who agreed only to the newsletter, a beta user who never said yes, and a customer with no tag.
    await person({ name: 'Priya Nair', email: 'priya@example.com', zone: 'Europe/London' });
    await person({
      name: 'Marcus Bell',
      email: 'marcus@example.com',
      phone: '+1 415 555 0114',
    });
    await person({
      name: 'Dana Whitfield',
      email: 'dana@example.com',
      zone: 'America/Los_Angeles',
      topics: ['newsletter'],
    });
    await ok(t, 'POST', '/v1/ext/contacts/people', {
      name: 'Wen Zhao',
      email: 'wen@example.com',
      tags: ['beta user'],
    });
    await person({ name: 'Ravi Menon', email: 'ravi@example.com', tags: ['paying'] });
  });

  beforeEach(async () => {
    const em = t.app.orm.em.fork();
    await em.nativeDelete(UpdateAudienceEntity, {});
    await em.nativeDelete(UpdateEntity, {});
  });

  it('drafts from what she typed and the note she pasted, for her beta users who agreed to product updates', async () => {
    const made = await start({
      intent: CSV,
      note: 'CSV export is live. Export every note from Settings.',
    });
    expect(made.update).toMatchObject({
      status: 'draft',
      subject: 'The CSV export is live',
      fromNote: true,
      topic: 'updates',
      when: 'later',
      lineId: HELLO,
      templateId: null,
    });
    // A saved filter and a topic, never a list: two beta users agreed (Priya, Marcus), not the newsletter-only one,
    // the one who never answered, or the customer with no tag.
    expect(made.audience).toMatchObject({
      filter: { tag: 'beta user' },
      topic: 'updates',
      total: 4,
      agreed: 2,
    });
    expect([...made.audience.names].sort()).toEqual(['Marcus Bell', 'Priya Nair']);
    expect(await read(made.update.id)).toEqual(made);

    const recent = await ok<{ updates: { id: string; status: string; agreed: number }[] }>(
      t,
      'GET',
      '/v1/ext/flows/updates',
    );
    expect(recent.updates).toMatchObject([{ id: made.update.id, status: 'draft', agreed: 2 }]);
  });

  it("says where each person's time zone came from, and when tomorrow at ten starts and ends", async () => {
    const made = await start({ intent: CSV });
    expect(made.update.fromNote).toBe(false);
    // Priya's zone came with her file; Marcus's from his phone's area code (Los Angeles).
    expect(made.audience.zones).toEqual({ file: 1, area: 1, business: 0 });
    expect(made.span).not.toBeNull();
    const first = new Date(made.span?.first ?? '');
    const last = new Date(made.span?.last ?? '');
    // 10 am in London arrives before 10 am in Los Angeles, hours apart.
    expect(last.getTime() - first.getTime()).toBeGreaterThanOrEqual(7 * 3_600_000);
    expect(last.getTime() - first.getTime()).toBeLessThanOrEqual(9 * 3_600_000);
    expect(first.getTime()).toBeGreaterThan(Date.now());
    expect(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        hour: 'numeric',
        hourCycle: 'h23',
      }).format(first),
    ).toBe('10');
  });

  it('is a broadcast, which is a flow: a draft flow whose trigger is the time and whose send step is the message', async () => {
    const made = await start({ intent: CSV });
    const row = await t.app.orm.em.fork().findOneOrFail(UpdateEntity, { id: made.update.id });
    const flow = await ok<Flow>(t, 'GET', `/v1/ext/flows/flows/${row.flowId}`);
    expect(flow.flow).toMatchObject({
      source: 'update',
      state: 'draft',
      trigger: { kind: 'time', at: '10:00', when: { kind: 'once', on: tomorrowOf(new Date()) } },
    });
    expect(flow.flow.steps).toHaveLength(1);
    expect(flow.flow.steps[0]).toMatchObject({
      kind: 'send',
      settings: {
        channel: 'email',
        topic: 'updates',
        contentType: 'update',
        subject: 'The CSV export is live',
        body: 'Hi there,\n\nYou can now export every note.',
      },
    });
    // It is not among the flows she runs, and nothing is on or running.
    const listed = await ok<{ items: { id: string }[] }>(t, 'GET', '/v1/ext/flows/flows');
    expect(listed.items.map((one) => one.id)).not.toContain(row.flowId);
  });

  it('keeps the flow in step when she changes the words, the time and the topic, and who gets it follows the topic', async () => {
    const made = await start({ intent: CSV });
    const id = made.update.id;
    const row = () => t.app.orm.em.fork().findOneOrFail(UpdateEntity, { id });
    const flow = async () => ok<Flow>(t, 'GET', `/v1/ext/flows/flows/${(await row()).flowId}`);

    const words = await ok<View>(t, 'PUT', `/v1/ext/flows/updates/${id}`, {
      subject: 'CSV export is here',
      body: 'Hi there,\n\nExport your notes.',
    });
    expect(words.update).toMatchObject({
      subject: 'CSV export is here',
      body: 'Hi there,\n\nExport your notes.',
    });
    expect((await flow()).flow.steps[0]?.settings).toMatchObject({
      subject: 'CSV export is here',
      body: 'Hi there,\n\nExport your notes.',
    });

    const now = await ok<View>(t, 'PUT', `/v1/ext/flows/updates/${id}`, { when: 'now' });
    expect(now.update.when).toBe('now');
    expect(now.span).toBeNull();
    expect((await flow()).flow.trigger).toEqual({ kind: 'manual' });
    const later = await ok<View>(t, 'PUT', `/v1/ext/flows/updates/${id}`, { when: 'later' });
    expect(later.span).not.toBeNull();
    expect((await flow()).flow.trigger.kind).toBe('time');

    // The newsletter: Dana agreed to it (Priya and Marcus agreed to product updates only).
    const topic = await ok<View>(t, 'PUT', `/v1/ext/flows/updates/${id}`, { topic: 'newsletter' });
    expect(topic.audience).toMatchObject({
      topic: 'newsletter',
      agreed: 1,
      names: ['Dana Whitfield'],
    });
    expect(topic.audience.zones).toEqual({ file: 1, area: 0, business: 0 });
    expect((await flow()).flow.steps[0]?.settings.topic).toBe('newsletter');
    // The same topic again is no change: nothing is asked or counted again.
    const same = await ok<View>(t, 'PUT', `/v1/ext/flows/updates/${id}`, { topic: 'newsletter' });
    expect(same.audience).toEqual(topic.audience);
    // One audience row for the update, however often it is counted.
    expect(await t.app.orm.em.fork().count(UpdateAudienceEntity, { updateId: id })).toBe(1);
  });

  it("refuses a line or a topic that is not the workspace's own, and stores nothing", async () => {
    const made = await start({ intent: CSV });
    const id = made.update.id;
    for (const lineId of [NOBODY, PHONE]) {
      const res = await call(t, 'PUT', `/v1/ext/flows/updates/${id}`, { lineId });
      expect(res.statusCode).toBe(400);
    }
    const stranger = await call(t, 'PUT', `/v1/ext/flows/updates/${id}`, { topic: NOBODY });
    expect(stranger.statusCode).toBe(400);
    expect(stranger.json().message).toMatch(/not one of yours/);
    // A change with a refused part stores none of it.
    const mixed = await call(t, 'PUT', `/v1/ext/flows/updates/${id}`, {
      subject: 'Changed',
      topic: NOBODY,
    });
    expect(mixed.statusCode).toBe(400);
    const stored = await t.app.orm.em.fork().findOneOrFail(UpdateEntity, { id });
    expect(stored).toMatchObject({
      subject: 'The CSV export is live',
      topic: 'updates',
      lineId: HELLO,
    });
    // Without `contacts` no topic can be shown to be hers; without `channels` no line.
    const lonely = await start({ intent: CSV }, alone);
    expect(lonely.update.lineId).toBeNull();
    const noTopic = await call(alone, 'PUT', `/v1/ext/flows/updates/${lonely.update.id}`, {
      topic: 'updates',
    });
    expect(noTopic.statusCode).toBe(400);
    const noLine = await call(alone, 'PUT', `/v1/ext/flows/updates/${lonely.update.id}`, {
      lineId: HELLO,
    });
    expect(noLine.statusCode).toBe(400);
    // The line she picks is kept.
    expect(
      (await ok<View>(t, 'PUT', `/v1/ext/flows/updates/${id}`, { lineId: HELLO })).update.lineId,
    ).toBe(HELLO);
  });

  it('answers 404 for an update or a template that is not this workspace’s, and 409 for one past a draft', async () => {
    expect((await call(t, 'GET', `/v1/ext/flows/updates/${NOBODY}`)).statusCode).toBe(404);
    expect(
      (await call(t, 'PUT', `/v1/ext/flows/updates/${NOBODY}`, { when: 'now' })).statusCode,
    ).toBe(404);
    expect((await call(t, 'GET', `/v1/ext/flows/updates/${NOBODY}/people`)).statusCode).toBe(404);
    expect(
      (await call(t, 'POST', '/v1/ext/flows/updates', { intent: CSV, template: NOBODY }))
        .statusCode,
    ).toBe(404);
    const made = await start({ intent: CSV });
    const em = t.app.orm.em.fork();
    (await em.findOneOrFail(UpdateEntity, { id: made.update.id })).status = 'sent';
    await em.flush();
    const gone = await call(t, 'PUT', `/v1/ext/flows/updates/${made.update.id}`, { when: 'now' });
    expect(gone.statusCode).toBe(409);
    const spanish = await call(
      t,
      'PUT',
      `/v1/ext/flows/updates/${made.update.id}`,
      { when: 'now' },
      'es',
    );
    expect(spanish.json().message).toMatch(/borrador/);
  });

  it('names the people it reaches, with where each yes came from', async () => {
    // A beta user with no name is named by their address.
    await person({ name: '', email: 'noname@example.com' });
    const made = await start({ intent: CSV });
    const people = await ok<{
      topic: string;
      agreed: number;
      people: {
        id: string;
        name: string;
        heard: { source: string; evidence: string | null } | null;
      }[];
    }>(t, 'GET', `/v1/ext/flows/updates/${made.update.id}/people`);
    expect(people).toMatchObject({ topic: 'updates', agreed: 3 });
    expect(people.people.map((one) => one.name).sort()).toEqual([
      'Marcus Bell',
      'Priya Nair',
      'noname@example.com',
    ]);
    expect(people.people[0]?.heard).toMatchObject({ source: 'owner', evidence: 'beta-users.csv' });
  });

  it('starts from her newsletter or updates template, her newest unless she names one', async () => {
    const made = await ok<{ template: { id: string } }>(t, 'POST', '/v1/ext/flows/templates', {
      purpose: 'newsletter',
      name: 'Monthly',
      subject: 'News from {product}',
      body: 'Hi {first name},\n\nHere is what is new.',
    });
    const sales = await ok<{ template: { id: string } }>(t, 'POST', '/v1/ext/flows/templates', {
      purpose: 'sales',
      name: 'Offer',
      subject: 'An offer',
      body: 'Buy now.',
    });
    const view = await start({ intent: CSV });
    expect(view.update.templateId).toBe(made.template.id);
    expect((await start({ intent: CSV, template: made.template.id })).update.templateId).toBe(
      made.template.id,
    );
    // A template of another purpose is not one an update starts from.
    expect(
      (await call(t, 'POST', '/v1/ext/flows/updates', { intent: CSV, template: sales.template.id }))
        .statusCode,
    ).toBe(404);
  });

  it('writes a plain draft from her own words when the AI has none, refuses it, or fails its check', async () => {
    // No fixture for this sentence: the draft is her words in plain form.
    const plain = await start({ intent: 'Tell people the new theme is out. It is dark.' });
    expect(plain.update.subject).toBe('Tell people the new theme is out. It is dark');
    expect(plain.update.body).toBe(
      'Hi there,\n\nTell people the new theme is out. It is dark.\n\nIf you have any questions, just reply to this email.',
    );
    // The release note is what the plain draft says when she pasted one.
    const noted = await start({ intent: 'Say hello', note: 'Dark theme is out.' });
    expect(noted.update.body).toContain('Dark theme is out.');
    // An answer with a {variable} in it fails its check.
    const failed = await start({ intent: 'Tell people about the new theme.' });
    expect(failed.update.body).not.toContain('{first name}');
    // An address in what she typed is never given to the AI.
    const address = await start({ intent: 'Email me at maya@example.com when it is out.' });
    expect(address.update.body).toContain('maya@example.com');
    // Words with nothing but a full stop make no subject: the flow is named by what she typed.
    const bare = await start({ intent: '!' });
    expect(bare.update.subject).toBe('');
    const row = await t.app.orm.em.fork().findOneOrFail(UpdateEntity, { id: bare.update.id });
    expect((await ok<Flow>(t, 'GET', `/v1/ext/flows/flows/${row.flowId}`)).flow).toMatchObject({
      name: '!',
    });
    // A long sentence is not a long subject.
    const long = await start({ intent: `${'word '.repeat(40)}end` });
    expect(long.update.subject.length).toBeLessThanOrEqual(72);
    expect(long.update.subject.endsWith('…')).toBe(true);
    // In Spanish the plain draft greets in Spanish.
    const es = await call(
      t,
      'POST',
      '/v1/ext/flows/updates',
      { intent: 'Dile a la gente algo nuevo' },
      'es',
    );
    expect((es.json() as View).update.body).toMatch(/^Hola,/);
  });

  it('uses everyone who agreed when nobody is tagged as a beta user, and nobody without contacts', async () => {
    const empty = await start({ intent: 'Say hello' }, alone);
    expect(empty.audience).toMatchObject({ total: 0, agreed: 0, names: [] });
    expect(empty.span).toBeNull();
    expect(empty.update.subject).toBe('Say hello');

    // A workspace whose people carry no "beta user" tag: the filter is dropped, and the topic still decides.
    const only = { contacts: grant.contacts, flows: grant.flows };
    const fresh = await createProductTestApp({
      product: product(only),
      modules: [...buffcoreModules(product(only), { ai }), contacts, flows],
    });
    try {
      const made = await ok<{ person: { id: string } }>(fresh, 'POST', '/v1/ext/contacts/people', {
        name: 'Ines Duarte',
        email: 'ines@example.com',
        tags: ['paying'],
      });
      for (const topic of [undefined, 'updates']) {
        await ok(fresh, 'POST', `/v1/ext/contacts/people/${made.person.id}/consent`, {
          channel: 'email',
          state: 'agreed',
          source: 'owner',
          ...(topic ? { topic } : {}),
        });
      }
      const view = await start({ intent: 'Say hello' }, fresh);
      expect(view.audience).toMatchObject({
        filter: {},
        total: 1,
        agreed: 1,
        names: ['Ines Duarte'],
      });
    } finally {
      await fresh.close();
    }
  });

  it('has a purpose with a check, a fallback and a form to keep to', () => {
    expect(writeNewsletter.key).toBe('flows.write_newsletter');
    expect(writeNewsletter.class).toBe('flows');
    expect(writeNewsletter.fallback?.({})).toBe(NO_UPDATE);
    const check = (output: object) => writeNewsletter.check?.(output);
    expect(check({ subject: 'Hi', body: 'There' })).toBeUndefined();
    expect(check({ subject: ' ', body: 'There' })).toMatch(/empty/);
    expect(check({ subject: 'x'.repeat(301), body: 'There' })).toMatch(/subject/);
    expect(check({ subject: 'Hi', body: 'x'.repeat(20_001) })).toMatch(/body/);
    expect(check({ subject: 'Hi', body: 'Hello {name}' })).toMatch(/variable/);
    const input = {
      intent: 'Say it',
      note: '',
      businessName: 'Lumen',
      line: 'Notes',
      tone: 'Plain',
      language: 'en',
      pattern: { subject: 'News', body: 'Hello' },
    };
    const prompt = writeNewsletter.prompt?.(input, { locale: 'en' }) ?? '';
    expect(prompt).toContain('Release note: none');
    expect(prompt).toContain('Form to keep to:\nSubject: News');
    expect(
      writeNewsletter.prompt?.({ ...input, note: 'A note', pattern: null }, { locale: 'en' }),
    ).toContain('Release note:\nA note');
  });

  it('works out tomorrow and the span of ten o’clock across zones, and a plain subject', () => {
    const now = new Date('2026-11-18T22:30:00Z');
    expect(tomorrowOf(now)).toBe('2026-11-19');
    // It is already the 19th in Tokyo, so tomorrow there is the 20th.
    expect(tomorrowOf(now, 'Asia/Tokyo')).toBe('2026-11-20');
    expect(tomorrowOf(new Date('2026-12-31T12:00:00Z'))).toBe('2027-01-01');
    const span = spanOf(
      ['Europe/London', 'America/Los_Angeles', 'Europe/London'],
      '2026-11-19',
      now,
    );
    expect(span?.first.toISOString()).toBe('2026-11-19T10:00:00.000Z');
    expect(span?.last.toISOString()).toBe('2026-11-19T18:00:00.000Z');
    expect(spanOf([], '2026-11-19', now)).toBeNull();
    // A day that has gone by has no span.
    expect(spanOf(['Europe/London'], '2026-11-17', now)).toBeNull();
    expect(plainDraft({ t: (key: string) => key } as never, ' Hello. ', '').subject).toBe('Hello');
  });

  it('has a migration that goes down and up again, and exports and deletes updates with the account', async () => {
    const made = await start({ intent: CSV });
    const em = t.app.orm.em.fork();
    const ctx = { em } as never;
    const stored = await em.findOneOrFail(UpdateEntity, { id: made.update.id });
    const out = await exportFlows(ctx, { accountId: stored.accountId } as never);
    const exported = out.json['flows/updates.json'] as {
      subject: string;
      audience: { agreed: number; zoneNames: string[] };
    }[];
    expect(exported.map((one) => one.subject)).toContain('The CSV export is live');
    expect(exported[0]?.audience.agreed).toBe(made.audience.agreed);
    expect(exported[0]?.audience.zoneNames).toContain('Europe/London');
    // One audience for an update, and the statuses and times the tables allow.
    await expect(
      em.execute(
        `insert into flows_update_audience (id, account_id, update_id, filter, topic, total, agreed, zones, zone_names, counted_at)
         values (gen_random_uuid(), ?, ?, '{}', 'updates', 0, 0, '{}', '[]', now())`,
        [stored.accountId, stored.id],
      ),
    ).rejects.toThrow();
    await expect(
      em.execute(`update flows_update set status = 'launched' where id = ?`, [stored.id]),
    ).rejects.toThrow();
    const tables = async () =>
      (
        await em.execute<{ table_name: string }[]>(
          `select table_name from information_schema.tables where table_name in ('flows_update', 'flows_update_audience') order by table_name`,
        )
      ).map((row) => row.table_name);
    expect(await tables()).toEqual(['flows_update', 'flows_update_audience']);
    // Going down takes the tables and the flows the updates made; going up brings the tables back.
    await em.execute(updates.down);
    expect(await tables()).toEqual([]);
    expect(await em.count(FlowEntity, { id: stored.flowId as string })).toBe(0);
    expect(await em.count(StepEntity, { flowId: stored.flowId as string })).toBe(0);
    await em.execute(updates.up);
    expect(await tables()).toEqual(['flows_update', 'flows_update_audience']);
    await deleteFlows(ctx, { accountId: stored.accountId } as never);
    await em.flush();
    expect(await em.count(UpdateEntity, { accountId: stored.accountId })).toBe(0);
    expect(await em.count(UpdateAudienceEntity, { accountId: stored.accountId })).toBe(0);
  });
});

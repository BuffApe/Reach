// @vitest-environment node
// Templates (C-069), against a real `contacts` and stand-ins for `channels` and `reach`: a template has a
// purpose, versions and variables; a flow's send step uses one (the chosen version, filled from the person,
// the event and the business); an empty variable holds the send and names it; a transactional template carries
// a preferences link and skips marketing consent; a marketing send asks `contacts` for its unsubscribe link;
// and a test goes to the member's own address through the cost and spam checks. Made-up people only.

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
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import templates from './migrations/0008-templates.ts';
import productData from './migrations/0021-product-data.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import flows from './server.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';

const FIRST = '01928c6e-0000-7000-8000-0000000000a1';
const SECOND = '01928c6e-0000-7000-8000-0000000000a2';
const NOBODY = '01928c6e-0000-7000-8000-00000000dead';
const APP = 'https://app.example.com';

interface Line {
  id: string;
  kind: string;
  capabilities: string;
  status: string;
}
const email = (id: string): Line => ({ id, kind: 'email', capabilities: 'both', status: 'active' });
let lines: Line[] = [email(FIRST), email(SECOND)];
const sent: {
  to: string;
  subject: string;
  body: string;
  lineId: string;
  personId?: string | undefined;
}[] = [];

/** A stand-in for `channels`: it lists lines and keeps what it is asked to send. */
const channels = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the sending part, for tests: it lists lines and keeps what it sends.',
  requires: { buffcore: '0.8.16' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.send'],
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
        description: 'A test stand-in that lists the lines the test gives it.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({ items: lines, nextCursor: null }),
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
        response: z.object({ message: z.object({ status: z.string() }) }),
        name: 'send',
        action: { risk: 'high' },
        description: 'A test stand-in that keeps what it is asked to send and answers sent.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        sent.push(body);
        return { message: { status: 'sent' } };
      },
    ),
  ],
});

/** What the stand-in `reach` holds: the balance and how many sends to her own address are still free. */
const bank = { balance: 100, freeLeft: 2 as number | null, siteRead: true };
const ABOUT =
  'A stand-in for the reach package, for tests: it answers what the business is called and what is left to spend, and holds and settles a balance.';
const getSite = route({
  method: 'GET',
  path: '/v1/ext/reach/site',
  response: z.unknown(),
  name: 'get_site',
  description: ABOUT,
  carries: ['content'],
  closedBecause: 'A test double',
});
const getBalance = route({
  method: 'GET',
  path: '/v1/ext/reach/balance',
  response: z.unknown(),
  name: 'get_balance',
  description: ABOUT,
  closedBecause: 'A test double',
});
const postRoute = (name: string, path: string, risk: 'low' | 'high') =>
  route({
    method: 'POST',
    path: `/v1/ext/reach/balance${path}`,
    body: z.unknown(),
    response: z.unknown(),
    name,
    action: { risk },
    description: ABOUT,
    closedBecause: 'A test double',
  });
/** A stand-in for `reach`: the business's name, and a balance that holds and settles. */
const reach = defineExtension({
  key: 'reach',
  description: 'A stand-in for the reach package: the business name and the balance.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: ['content'],
  hosts: [],
  offers: ['reach.get_site', 'reach.get_balance', 'reach.reserve_balance', 'reach.settle_balance'],
  routes: [
    handle(getSite, async () => ({
      profile: bank.siteRead ? { businessName: 'Lumen Notes' } : null,
    })),
    handle(getBalance, async () => ({
      balanceCents: bank.balance,
      freeLeft: bank.freeLeft,
    })),
    handle(postRoute('reserve_balance', '/reserve', 'low'), async ({ body }) => {
      const asked = z.object({ cents: z.number(), toSelf: z.boolean() }).parse(body);
      const free = asked.toSelf && (bank.freeLeft ?? 0) > 0;
      if (!free && asked.cents > bank.balance) {
        return {
          status: 'short',
          balanceCents: bank.balance,
          neededCents: asked.cents - bank.balance,
        };
      }
      if (free) bank.freeLeft = (bank.freeLeft ?? 0) - 1;
      return {
        status: 'reserved',
        reservationId: '01928c6e-0000-7000-8000-0000000000c1',
        heldCents: free ? 0 : asked.cents,
        balanceCents: bank.balance,
      };
    }),
    handle(postRoute('settle_balance', '/settle', 'high'), async () => ({
      drawnCents: 0,
      balanceCents: bank.balance,
    })),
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
  reach: { package: 'reach-extension', reads: ['content'], hosts: [] },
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

interface Version {
  n: number;
  subject: string;
  body: string;
  fallbacks: Record<string, string>;
  variables: string[];
}
interface Template {
  id: string;
  purpose: string;
  name: string;
  lineId: string | null;
  current: number;
  last: { at: string; count: number } | null;
  usedBy: { id: string; name: string }[];
  opening: string;
}
interface View {
  template: Template;
  versions: Version[];
}
interface Run {
  id: string;
  state: string;
  steps: { kind: string; result: string; reason: string; text: string }[];
}

/** A zone where it is 2 pm right now, so quiet hours never hold a marketing email in a test. */
function afternoonZone(): string {
  let offset = (14 - new Date().getUTCHours() + 24) % 24;
  if (offset > 12) offset -= 24;
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}

describe('templates', () => {
  let t: TestApp; // contacts, channels, reach
  let plain: TestApp; // contacts and channels, no reach
  let alone: TestApp; // flows only
  beforeAll(async () => {
    const all = {
      contacts: grant.contacts,
      channels: grant.channels,
      reach: grant.reach,
      flows: grant.flows,
    };
    t = await createProductTestApp({
      product: product(all),
      modules: [...buffcoreModules(product(all)), contacts, channels, reach, flows],
    });
    const noReach = { contacts: grant.contacts, channels: grant.channels, flows: grant.flows };
    plain = await createProductTestApp({
      product: product(noReach),
      modules: [...buffcoreModules(product(noReach)), contacts, channels, flows],
    });
    const only = { flows: grant.flows };
    alone = await createProductTestApp({
      product: product(only),
      modules: [...buffcoreModules(product(only)), flows],
    });
    // The link at an email's foot is the app's own address, made whole with the path `contacts` gives.
    for (const app of [t, plain]) (app.app.env as { APE_APP_URL: string }).APE_APP_URL = APP;
    await ok(t, 'PUT', '/v1/ext/flows/postal-address', { address: '12 Test Street\nExampleville' });
  });
  afterAll(async () => {
    await t?.close();
    await plain?.close();
    await alone?.close();
  });
  beforeEach(() => {
    sent.length = 0;
    lines = [email(FIRST), email(SECOND)];
    bank.balance = 100;
    bank.freeLeft = 2;
    bank.siteRead = true;
  });

  type Method = 'GET' | 'POST' | 'PUT';
  const call = (app: TestApp, method: Method, url: string, payload?: object, language?: string) =>
    app.server.inject({
      method,
      url,
      headers: { ...actAs(member), ...(language ? { 'accept-language': language } : {}) },
      ...(payload ? { payload } : {}),
    });
  const ok = async (app: TestApp, method: Method, url: string, payload?: object) => {
    const res = await call(app, method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as unknown;
  };

  const make = async (app: TestApp, over: object = {}) =>
    (await ok(app, 'POST', '/v1/ext/flows/templates', {
      purpose: 'updates',
      name: 'Welcome',
      subject: 'Welcome to {product}',
      body: 'Hi {first name}, welcome.',
      ...over,
    })) as View;
  const save = async (app: TestApp, id: string, words: object) =>
    (await ok(app, 'POST', `/v1/ext/flows/templates/${id}/versions`, words)) as View;

  let n = 0;
  const person = async (app: TestApp, over: { agreed?: boolean; name?: string } = {}) => {
    n += 1;
    const made = (await ok(app, 'POST', '/v1/ext/contacts/people', {
      // An empty name makes a person with only an address.
      ...(over.name === '' ? {} : { name: over.name ?? 'Dana Ruiz' }),
      email: `template${n}@example.com`,
      zone: afternoonZone(),
    })) as { person: { id: string } };
    if (over.agreed) {
      await ok(app, 'POST', `/v1/ext/contacts/people/${made.person.id}/consent`, {
        channel: 'email',
        state: 'agreed',
        source: 'owner',
      });
    }
    return made.person.id;
  };
  /** A flow with one send step, turned on, started for the person with the event's data, and run. */
  const goes = async (app: TestApp, settings: object, who: string, data: object = {}) => {
    const flow = (await ok(app, 'POST', '/v1/ext/flows/flows', {
      name: 'Receipt for every paid order',
      steps: [{ kind: 'send', settings: { channel: 'email', ...settings } }],
    })) as { flow: { id: string } };
    await ok(app, 'PUT', `/v1/ext/flows/flows/${flow.flow.id}/state`, { state: 'on' });
    const started = (await ok(app, 'POST', '/v1/ext/flows/start', {
      flow: flow.flow.id,
      subject: { kind: 'contact', id: who },
      data,
    })) as { run: Run };
    await drainJobs(app.app);
    const seen = await call(app, 'GET', `/v1/ext/flows/runs/${started.run.id}`);
    return { flow: flow.flow.id, run: (seen.json() as { run: Run }).run };
  };

  it('makes a template, keeps each save as a version, and goes back to an earlier one', async () => {
    const made = await make(t, {
      purpose: 'transactional',
      name: 'Receipt',
      fallbacks: { 'first name': ' ' },
    });
    expect(made.template).toMatchObject({ purpose: 'transactional', name: 'Receipt', current: 1 });
    expect(made.template.last).toBeNull();
    expect(made.template.usedBy).toEqual([]);
    expect(made.template.opening).toBe('Hi {first name}, welcome.');
    expect(made.versions).toHaveLength(1);
    expect(made.versions[0]).toMatchObject({
      n: 1,
      variables: ['product', 'first name'],
      fallbacks: {},
    });

    // Each variable keeps its own word; one for a variable the words don't use is not kept.
    const second = await save(t, made.template.id, {
      subject: 'Your receipt',
      body: 'Hi {first name}, you paid {order total}.',
      fallbacks: { 'order total': 'your total', 'first name': 'there', plan: 'Pro' },
    });
    expect(second.template.current).toBe(2);
    expect(second.versions.map((v) => v.n)).toEqual([1, 2]);
    expect(second.versions[1]).toMatchObject({
      fallbacks: { 'first name': 'there', 'order total': 'your total' },
      variables: ['first name', 'order total'],
    });
    // The first stays as it was.
    expect(second.versions[0]?.body).toBe('Hi {first name}, welcome.');

    const back = (await ok(t, 'PUT', `/v1/ext/flows/templates/${made.template.id}/current`, {
      version: 1,
    })) as View;
    expect(back.template.current).toBe(1);
    expect(back.versions).toHaveLength(2);
    const gone = await call(t, 'PUT', `/v1/ext/flows/templates/${made.template.id}/current`, {
      version: 9,
    });
    expect(gone.statusCode).toBe(404);

    const renamed = (await ok(t, 'PUT', `/v1/ext/flows/templates/${made.template.id}`, {
      name: 'Order receipt',
      purpose: 'updates',
      lineId: SECOND,
    })) as View;
    expect(renamed.template).toMatchObject({
      name: 'Order receipt',
      purpose: 'updates',
      lineId: SECOND,
    });
    const cleared = (await ok(t, 'PUT', `/v1/ext/flows/templates/${made.template.id}`, {
      lineId: null,
    })) as View;
    expect(cleared.template.lineId).toBeNull();

    const read = (await ok(t, 'GET', `/v1/ext/flows/templates/${made.template.id}`)) as View;
    expect(read.versions).toHaveLength(2);
    const listed = (await ok(t, 'GET', '/v1/ext/flows/templates')) as { templates: Template[] };
    expect(listed.templates.map((x) => x.id)).toContain(made.template.id);
  });

  it('refuses a variable that cannot be one, says which in both languages, and answers 404 for a template that is not there', async () => {
    // Any name of letters, digits and spaces is a variable (C-135); a dash or a dot is not.
    const fine = await call(t, 'POST', '/v1/ext/flows/templates', {
      purpose: 'sales',
      name: 'Plan',
      subject: 'Hi',
      body: 'Hi {nickname}, on {plan 2}',
    });
    expect(fine.statusCode, fine.body).toBe(200);
    const bad = await call(t, 'POST', '/v1/ext/flows/templates', {
      purpose: 'sales',
      name: 'Hello',
      subject: 'Hi',
      body: 'Hi {nick-name}',
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.body).toContain('“nick-name”');
    const spanish = await call(
      t,
      'POST',
      '/v1/ext/flows/templates',
      { purpose: 'sales', name: 'Hola', subject: 'Hi', body: 'Hi {nick-name}' },
      'es',
    );
    expect(spanish.body).toContain('No existe una variable');
    const made = await make(t);
    const worse = await call(t, 'POST', `/v1/ext/flows/templates/${made.template.id}/versions`, {
      subject: '{no.pe}',
      body: 'Hi',
    });
    expect(worse.statusCode).toBe(400);
    expect(
      ((await ok(t, 'GET', `/v1/ext/flows/templates/${made.template.id}`)) as View).versions,
    ).toHaveLength(1);
    for (const [method, url, payload] of [
      ['GET', `/v1/ext/flows/templates/${NOBODY}`],
      ['PUT', `/v1/ext/flows/templates/${NOBODY}`, { name: 'x' }],
      ['POST', `/v1/ext/flows/templates/${NOBODY}/versions`, { body: 'x' }],
      ['PUT', `/v1/ext/flows/templates/${NOBODY}/current`, { version: 1 }],
      ['POST', `/v1/ext/flows/templates/${NOBODY}/test`, {}],
    ] as [Method, string, object?][]) {
      expect((await call(t, method, url, payload)).statusCode, url).toBe(404);
    }
  });

  it('sends a receipt from a template: filled from the person, the event and the business, with a preferences link and no unsubscribe', async () => {
    const made = await make(t, {
      purpose: 'transactional',
      name: 'Receipt',
      subject: 'Your receipt from {product}',
      body: 'Hi {first name}, thanks for your order. You paid {order total}.',
      lineId: SECOND,
    });
    // A person who never agreed to marketing: a receipt skips marketing consent.
    const who = await person(t, { name: 'Dana Ruiz' });
    const { flow, run } = await goes(
      t,
      { template: made.template.id, contentType: 'receipt' },
      who,
      { 'order total': '$24.00' },
    );
    expect(run.state).toBe('done');
    expect(run.steps.map((s) => [s.kind, s.result, s.reason])).toEqual([['send', 'done', 'sent']]);
    expect(sent).toHaveLength(1);
    const mail = sent[0];
    expect(mail?.subject).toBe('Your receipt from Lumen Notes');
    expect(mail?.body).toContain('Hi Dana, thanks for your order. You paid $24.00.');
    expect(mail?.body).toMatch(new RegExp(`Choose which emails you get from us: ${APP}/u/\\S+`));
    expect(mail?.body).not.toMatch(/unsubscribe/i);
    expect(mail?.lineId).toBe(SECOND);
    expect(mail?.personId).toBe(who);

    // The template says what it last sent, and which flow uses it.
    const read = (await ok(t, 'GET', `/v1/ext/flows/templates/${made.template.id}`)) as View;
    expect(read.template.last?.count).toBe(1);
    expect(read.template.usedBy).toEqual([{ id: flow, name: 'Receipt for every paid order' }]);
  });

  it('holds the send and names the variable that has no value, until the owner gives a word to use in its place', async () => {
    const made = await make(t, {
      purpose: 'transactional',
      name: 'Reset',
      subject: 'Reset your password',
      body: 'Hi {first name}, use this link: {reset link}',
    });
    const who = await person(t);
    const held = await goes(t, { template: made.template.id, contentType: 'password-reset' }, who);
    expect(held.run.state).toBe('held');
    expect(held.run.steps[0]).toMatchObject({ result: 'held', reason: 'variableEmpty' });
    expect(held.run.steps[0]?.text).toContain('“reset link”');
    expect(sent).toHaveLength(0);
    const spanish = await call(t, 'GET', `/v1/ext/flows/runs/${held.run.id}`, undefined, 'es');
    expect((spanish.json() as { run: Run }).run.steps[0]?.text).toContain(
      '“reset link” no tiene valor',
    );

    // With the link given, it goes.
    const given = await goes(
      t,
      { template: made.template.id, contentType: 'password-reset' },
      who,
      {
        'reset link': 'https://example.com/reset/abc',
      },
    );
    expect(given.run.state).toBe('done');
    expect(sent[0]?.body).toContain('https://example.com/reset/abc');

    // A word to use holds nothing: the next version fills the gap with it.
    sent.length = 0;
    await save(t, made.template.id, {
      subject: 'Reset your password',
      body: 'Hi {first name}, use this link: {reset link}',
      fallbacks: { 'reset link': 'the link on the page' },
    });
    const filled = await goes(
      t,
      { template: made.template.id, contentType: 'password-reset' },
      who,
    );
    expect(filled.run.state).toBe('done');
    expect(sent[0]?.body).toContain('use this link: the link on the page');
  });

  it('uses the version a step names, else the one the owner chose, and goes back when she does', async () => {
    const made = await make(t, {
      name: 'Welcome',
      subject: 'One',
      body: 'Version one for {first name}.',
    });
    await save(t, made.template.id, { subject: 'Two', body: 'Version two for {first name}.' });
    const who = await person(t, { agreed: true });
    const pinned = await goes(t, { template: made.template.id, templateVersion: 1 }, who);
    expect(pinned.run.state).toBe('done');
    expect(sent.at(-1)?.subject).toBe('One');
    await goes(t, { template: made.template.id }, who);
    expect(sent.at(-1)?.subject).toBe('Two');
    await ok(t, 'PUT', `/v1/ext/flows/templates/${made.template.id}/current`, { version: 1 });
    await goes(t, { template: made.template.id }, who);
    expect(sent.at(-1)?.subject).toBe('One');
  });

  it('skips a step whose template or version is not there, and refuses a step with no words at all', async () => {
    const who = await person(t, { agreed: true });
    const gone = await goes(t, { template: NOBODY }, who);
    expect(gone.run.steps[0]).toMatchObject({ result: 'skipped', reason: 'noTemplate' });
    const made = await make(t);
    const noVersion = await goes(t, { template: made.template.id, templateVersion: 7 }, who);
    expect(noVersion.run.steps[0]?.reason).toBe('noTemplate');
    expect(sent).toHaveLength(0);
    const bare = await call(t, 'POST', '/v1/ext/flows/flows', {
      name: 'No words',
      steps: [{ kind: 'send', settings: { channel: 'email' } }],
    });
    expect(bare.statusCode).toBe(400);
    const pin = await call(t, 'POST', '/v1/ext/flows/flows', {
      name: 'A version of nothing',
      steps: [{ kind: 'send', settings: { channel: 'email', body: 'Hi', templateVersion: 2 } }],
    });
    expect(pin.statusCode).toBe(400);
  });

  it('asks contacts for the unsubscribe link of a marketing send, so it is no longer held for lacking one', async () => {
    const who = await person(t, { agreed: true });
    // The recipe's fixed message: its own words and no link.
    const recipe = await goes(
      t,
      {
        subject: 'Welcome',
        body: 'Hi, and welcome. Reply if you have a question.',
        transactional: false,
      },
      who,
    );
    expect(recipe.run.state).toBe('done');
    expect(recipe.run.steps[0]?.reason).toBe('sent');
    expect(sent[0]?.body).toMatch(new RegExp(`Unsubscribe or choose what you get: ${APP}/u/\\S+`));
    // A step that has its own link keeps it, and nothing is added.
    sent.length = 0;
    const own = await goes(
      t,
      {
        subject: 'News',
        body: 'News. Stop: https://example.com/stop/1',
        unsubscribeLink: 'https://example.com/stop/1',
      },
      who,
    );
    expect(own.run.state).toBe('done');
    // The postal address ends every email (C-088), after its words and before the link at its foot.
    expect(sent[0]?.body).toBe(
      'News. Stop: https://example.com/stop/1\n\n12 Test Street\nExampleville',
    );
  });

  it('treats a transactional template about a marketing thing as marketing, with consent and an unsubscribe', async () => {
    const made = await make(t, {
      purpose: 'transactional',
      name: 'Disguised',
      subject: 'A thought',
      body: 'Hi {first name}, here is our newsletter.',
    });
    const stranger = await person(t);
    const skipped = await goes(
      t,
      { template: made.template.id, contentType: 'newsletter' },
      stranger,
    );
    expect(skipped.run.steps[0]).toMatchObject({ result: 'skipped', reason: 'gateSkipped' });
    expect(sent).toHaveLength(0);
    const agreed = await person(t, { agreed: true });
    const done = await goes(t, { template: made.template.id, contentType: 'newsletter' }, agreed);
    expect(done.run.state).toBe('done');
    expect(sent[0]?.body).toMatch(/Unsubscribe or choose what you get: https:/);
  });

  it('sends a test to the member’s own address, filled with a made-up person, and says what it cost', async () => {
    const made = await make(t, {
      purpose: 'transactional',
      name: 'Receipt',
      subject: 'Receipt from {product}',
      body: 'Hi {first name}, you paid {order total}.',
    });
    const res = (await ok(t, 'POST', `/v1/ext/flows/templates/${made.template.id}/test`, {})) as {
      status: string;
      to: string;
      text: string;
    };
    expect(res).toMatchObject({ status: 'sent', text: '' });
    expect(res.to).toContain('@');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: res.to, subject: 'Test: Receipt from Lumen Notes' });
    expect(sent[0]?.body).toBe('Hi Dana, you paid $24.00.\n\n12 Test Street\nExampleville');
    expect(sent[0]?.personId).toBeUndefined();
    // The words she is editing go, not the saved ones; a variable with no value shows as written.
    sent.length = 0;
    await ok(t, 'POST', `/v1/ext/flows/templates/${made.template.id}/test`, {
      subject: 'Draft',
      body: 'Your plan: {plan name}',
    });
    expect(sent[0]?.body).toBe('Your plan: {plan name}\n\n12 Test Street\nExampleville');
    // Without a balance the first sends to her own address are free; after that, a short balance waits.
    bank.freeLeft = 0;
    bank.balance = 0;
    sent.length = 0;
    const short = (await ok(t, 'POST', `/v1/ext/flows/templates/${made.template.id}/test`, {})) as {
      status: string;
      text: string;
    };
    expect(short.status).toBe('held');
    expect(short.text.length).toBeGreaterThan(0);
    expect(sent).toHaveLength(0);
  });

  it('holds a test whose words carry spam signals, and one with nowhere to send from', async () => {
    const made = await make(t, {
      purpose: 'sales',
      name: 'Pitch',
      subject: 'FREE MONEY!!!',
      body: 'Click now',
    });
    const spam = (await ok(t, 'POST', `/v1/ext/flows/templates/${made.template.id}/test`, {})) as {
      status: string;
      text: string;
    };
    expect(spam.status).toBe('held');
    expect(sent).toHaveLength(0);
    lines = [];
    const quiet = await make(t, {
      purpose: 'transactional',
      name: 'Plain',
      subject: 'Hello',
      body: 'Hello there',
    });
    const none = (await ok(t, 'POST', `/v1/ext/flows/templates/${quiet.template.id}/test`, {})) as {
      status: string;
      text: string;
    };
    expect(none).toMatchObject({ status: 'held' });
    expect(none.text).toContain('no line');
    // Without `channels` there is nowhere to send from; without `reach` the test is not metered.
    const bare = await make(alone, { purpose: 'transactional', name: 'Plain' });
    const nowhere = (await ok(
      alone,
      'POST',
      `/v1/ext/flows/templates/${bare.template.id}/test`,
      {},
    )) as { status: string; text: string };
    expect(nowhere.status).toBe('held');
    expect(nowhere.text).toContain('not set up');
    lines = [email(FIRST)];
    const free = await make(plain, { purpose: 'transactional', name: 'Plain' });
    expect(
      (
        (await ok(plain, 'POST', `/v1/ext/flows/templates/${free.template.id}/test`, {})) as {
          status: string;
        }
      ).status,
    ).toBe('sent');
  });

  it('holds a send for a first name the person has not got, or a business name not read yet, until there is a word to use', async () => {
    const made = await make(t, {
      purpose: 'transactional',
      name: 'Hello',
      subject: 'Hello',
      body: 'Hi {first name}.',
    });
    const nameless = await person(t, { name: '' });
    const held = await goes(t, { template: made.template.id, contentType: 'receipt' }, nameless);
    expect(held.run.steps[0]).toMatchObject({ reason: 'variableEmpty' });
    expect(held.run.steps[0]?.text).toContain('“first name”');
    await save(t, made.template.id, {
      subject: 'Hello',
      body: 'Hi {first name}.',
      fallbacks: { 'first name': 'there' },
    });
    const filled = await goes(t, { template: made.template.id, contentType: 'receipt' }, nameless);
    expect(filled.run.state).toBe('done');
    expect(sent[0]?.body).toContain('Hi there.');

    // {product} is the business's name from its site profile: not read yet, or no `reach`, it has no value.
    const product = await make(t, {
      purpose: 'transactional',
      name: 'Product',
      subject: '{product}',
      body: 'Hello',
    });
    const named = await person(t);
    bank.siteRead = false;
    const unread = await goes(t, { template: product.template.id, contentType: 'receipt' }, named);
    expect(unread.run.steps[0]?.text).toContain('“product”');
    const apart = await make(plain, {
      purpose: 'transactional',
      name: 'Product',
      subject: '{product}',
      body: 'Hello',
    });
    const there = await person(plain);
    const without = await goes(
      plain,
      { template: apart.template.id, contentType: 'receipt' },
      there,
    );
    expect(without.run.steps[0]?.reason).toBe('variableEmpty');
  });

  it('tests the words she is editing, in part or whole, and says why a text cannot be tested', async () => {
    const made = await make(t, {
      purpose: 'transactional',
      name: 'Receipt',
      subject: 'Saved',
      body: 'Saved words',
    });
    for (const [words, subject, body] of [
      [{ subject: 'Edited' }, 'Test: Edited', 'Saved words'],
      [{ body: 'Edited {plan name}', fallbacks: { 'plan name': 'x' } }, 'Test: Saved', 'Edited x'],
      [{ fallbacks: { 'plan name': 'none' } }, 'Test: Saved', 'Saved words'],
    ] as const) {
      sent.length = 0;
      await ok(t, 'POST', `/v1/ext/flows/templates/${made.template.id}/test`, words);
      expect(sent[0]).toMatchObject({ subject, body: `${body}\n\n12 Test Street\nExampleville` });
    }
    const text = await make(t, {
      purpose: 'support',
      channel: 'text',
      name: 'Text',
      subject: '',
      body: 'Hi {first name}',
    });
    const res = (await ok(t, 'POST', `/v1/ext/flows/templates/${text.template.id}/test`, {})) as {
      status: string;
      text: string;
    };
    expect(res.status).toBe('held');
    expect(res.text).toContain('Only emails can be tested');
    // Changing only one thing about a template leaves the rest as it was.
    const renamed = (await ok(t, 'PUT', `/v1/ext/flows/templates/${made.template.id}`, {
      name: 'Renamed',
    })) as View;
    expect(renamed.template).toMatchObject({ name: 'Renamed', purpose: 'transactional' });
  });

  it('stores no line that is not one of the workspace’s own, when a template is made or changed', async () => {
    const em = t.app.orm.em.fork();
    const before = await em.count(TemplateEntity, {});
    // A line of another workspace's, as `channels` lists none like it for this one.
    const refused = await call(t, 'POST', '/v1/ext/flows/templates', {
      purpose: 'sales',
      name: 'Pitch',
      subject: 'Hi',
      body: 'Hello',
      lineId: NOBODY,
    });
    expect(refused.statusCode).toBe(400);
    expect(refused.body).toContain('not one of yours');
    const spanish = await call(
      t,
      'POST',
      '/v1/ext/flows/templates',
      { purpose: 'sales', name: 'Pitch', subject: 'Hi', body: 'Hello', lineId: NOBODY },
      'es',
    );
    expect(spanish.body).toContain('no es una de las tuyas');
    // Nothing was stored, neither the template nor its first version.
    expect(await em.count(TemplateEntity, {})).toBe(before);
    expect(await em.count(TemplateVersionEntity, { subject: 'Hi', body: 'Hello' })).toBe(0);

    // Changing a template's line to one that is not the workspace's leaves it as it was.
    const made = await make(t, { name: 'Own line', lineId: FIRST });
    const update = await call(t, 'PUT', `/v1/ext/flows/templates/${made.template.id}`, {
      name: 'Renamed',
      lineId: NOBODY,
    });
    expect(update.statusCode).toBe(400);
    const read = (await ok(t, 'GET', `/v1/ext/flows/templates/${made.template.id}`)) as View;
    expect(read.template).toMatchObject({ name: 'Own line', lineId: FIRST });

    // Where `channels` is not there, no line is the workspace's.
    const nowhere = await call(alone, 'POST', '/v1/ext/flows/templates', {
      purpose: 'sales',
      name: 'Pitch',
      subject: 'Hi',
      body: 'Hello',
      lineId: FIRST,
    });
    expect(nowhere.statusCode).toBe(400);
  });

  it('has a migration that goes down and up again, and exports and deletes templates with the account', async () => {
    const made = await make(t, { name: 'Exported' });
    const em = t.app.orm.em.fork();
    const ctx = { em } as never;
    const stored = await em.findOneOrFail(TemplateEntity, { id: made.template.id });
    const out = await exportFlows(ctx, { accountId: stored.accountId } as never);
    const exported = (
      out.json['flows/templates.json'] as { name: string; versions: unknown[] }[]
    ).find((one) => one.name === 'Exported');
    expect(exported?.versions).toHaveLength(1);
    // The table refuses a version number twice, and the migration takes the tables down and brings them back.
    await expect(
      em.execute(
        `insert into flows_template_version (id, account_id, template_id, number, subject, body, variables, fallbacks, at)
         values (gen_random_uuid(), ?, ?, 1, '', 'x', '[]', '{}', now())`,
        [stored.accountId, stored.id],
      ),
    ).rejects.toThrow();
    const tables = async () =>
      (
        await em.execute<{ table_name: string }[]>(
          `select table_name from information_schema.tables where table_name like 'flows\\_template%' order by table_name`,
        )
      ).map((row) => row.table_name);
    // C-135's migration goes down to one word per version and back to one per variable it uses.
    const named = await make(t, {
      name: 'One word',
      subject: 'Hi',
      body: 'Hi {first name}',
      fallbacks: { 'first name': 'there' },
    });
    const kept = async (column: string) =>
      (
        await em.execute<Record<string, unknown>[]>(
          `select ${column} as kept from flows_template_version where template_id = ?`,
          [named.template.id],
        )
      )[0]?.kept;
    await em.execute(productData.down);
    expect(await kept('fallback')).toBe('there');
    await em.execute(productData.up);
    expect(await kept('fallbacks')).toEqual({ 'first name': 'there' });
    // The one word's column stays for the release before (a deploy's migrations only add), and the
    // release before writes a version without naming the new column.
    expect(await kept('fallback')).toBe('there');
    await em.execute(
      `insert into flows_template_version (id, account_id, template_id, number, subject, body, variables, fallback, at)
       values (gen_random_uuid(), ?, ?, 99, '', 'Old release', '[]', '', now())`,
      [stored.accountId, stored.id],
    );
    await em.execute(productData.down);
    expect(await tables()).toEqual(['flows_template', 'flows_template_version']);
    await em.execute(templates.down);
    expect(await tables()).toEqual([]);
    await em.execute(templates.up);
    await em.execute(productData.up);
    expect(await tables()).toEqual(['flows_template', 'flows_template_version']);
    // Deleting the account deletes its templates.
    await deleteFlows(ctx, { accountId: stored.accountId } as never);
    await em.flush();
    expect(await em.count(TemplateEntity, { accountId: stored.accountId })).toBe(0);
    expect(await em.count(TemplateVersionEntity, { accountId: stored.accountId })).toBe(0);
  });
});

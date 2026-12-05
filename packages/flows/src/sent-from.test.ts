// @vitest-environment node
// Sent from on a flow's send step (C-144): the email goes from the line she chose, over the line its
// template names; with none chosen it goes from the template's; and a line that is not the workspace's
// own is refused when the flow is made or changed, keeping nothing. Against a real `contacts` and a
// stand-in for `channels`. Made-up people only.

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
import { StepEntity } from './flow-entity.ts';
import flows from './server.ts';

const HELLO = '01928c6e-0000-7000-8000-0000000000a1';
const SUPPORT = '01928c6e-0000-7000-8000-0000000000a2';
const NOT_OURS = '01928c6e-0000-7000-8000-00000000dead';

const line = (id: string, address: string) => ({
  id,
  kind: 'email',
  capabilities: 'both',
  status: 'active',
  address,
  ownerId: member.id,
  ready: true,
});
const sent: { lineId: string; subject: string }[] = [];

/** A stand-in for `channels`: the workspace's two lines, and what it is asked to send. */
const channels = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the sending part, for tests: two lines, and what it is asked to send.',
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
        response: z.unknown(),
        name: 'list_lines',
        description: 'A test stand-in that lists the two lines the test gives it.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({
        items: [line(HELLO, 'hello@lumen.example'), line(SUPPORT, 'support@lumen.example')],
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
        response: z.object({ message: z.object({ status: z.string() }) }),
        name: 'send',
        action: { risk: 'high' },
        description: 'A test stand-in that keeps what it is asked to send and answers sent.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        sent.push({ lineId: body.lineId, subject: body.subject });
        return { message: { status: 'sent' } };
      },
    ),
  ],
});

const extensions = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
};
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions,
});

/** A zone where it is 2 pm right now, so quiet hours never hold an email in a test. */
function afternoonZone(): string {
  let offset = (14 - new Date().getUTCHours() + 24) % 24;
  if (offset > 12) offset -= 24;
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}

describe('Sent from on a send step', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, channels, flows],
    });
  });
  afterAll(async () => t?.close());
  beforeEach(() => {
    sent.length = 0;
  });

  type Method = 'POST' | 'PUT' | 'PATCH';
  const call = (method: Method, url: string, payload: object) =>
    t.server.inject({ method, url, headers: actAs(member), payload });
  const ok = async <T>(method: Method, url: string, payload: object) => {
    const res = await call(method, url, payload);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as T;
  };

  /** Her receipt template, which names the hello@ line. */
  const template = async () =>
    (
      await ok<{ template: { id: string } }>('POST', '/v1/ext/flows/templates', {
        purpose: 'transactional',
        name: 'Receipt',
        subject: 'Your receipt',
        body: 'Hi {first name}, thanks.',
        lineId: HELLO,
      })
    ).template.id;
  const step = (id: string, line?: string) => ({
    kind: 'send',
    settings: {
      channel: 'email',
      template: id,
      contentType: 'receipt',
      ...(line ? { line } : {}),
    },
  });

  /** A flow of that one step, turned on and run for a new person: the line it went from. */
  async function sentFrom(steps: object[]) {
    const flow = await ok<{ flow: { id: string } }>('POST', '/v1/ext/flows/flows', {
      name: 'Receipt',
      steps,
    });
    const who = await ok<{ person: { id: string } }>('POST', '/v1/ext/contacts/people', {
      name: 'Dana Ruiz',
      email: `sent-from-${Date.now()}@example.com`,
      zone: afternoonZone(),
    });
    await ok('PUT', `/v1/ext/flows/flows/${flow.flow.id}/state`, { state: 'on' });
    await ok('POST', '/v1/ext/flows/start', {
      flow: flow.flow.id,
      subject: { kind: 'contact', id: who.person.id },
      data: {},
    });
    await drainJobs(t.app);
    expect(sent).toHaveLength(1);
    return sent[0]?.lineId;
  }

  it('goes from the line she chose, over the one its template names', async () => {
    expect(await sentFrom([step(await template(), SUPPORT)])).toBe(SUPPORT);
  });

  it('goes from the template’s line when she chose none', async () => {
    expect(await sentFrom([step(await template())])).toBe(HELLO);
  });

  it('refuses a line that is not the workspace’s own, made or changed, and keeps nothing', async () => {
    const id = await template();
    const before = await t.app.orm.em.fork().count(StepEntity, {});
    const made = await call('POST', '/v1/ext/flows/flows', {
      name: 'Receipt',
      steps: [step(id, NOT_OURS)],
    });
    expect(made.statusCode).toBe(400);
    expect(await t.app.orm.em.fork().count(StepEntity, {})).toBe(before);

    const flow = await ok<{ flow: { id: string } }>('POST', '/v1/ext/flows/flows', {
      name: 'Receipt',
      steps: [step(id, SUPPORT)],
    });
    const changed = await call('PUT', `/v1/ext/flows/flows/${flow.flow.id}`, {
      steps: [step(id, NOT_OURS)],
    });
    expect(changed.statusCode).toBe(400);
    const kept = await t.app.orm.em.fork().find(StepEntity, { flowId: flow.flow.id });
    expect(kept.map((one) => (one.settings as { line?: string }).line)).toEqual([SUPPORT]);
  });
});

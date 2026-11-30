// @vitest-environment node
// Layouts and signatures (C-088), against a real `contacts` and stand-ins for `channels` and `reach`: a layout is per
// domain (the default drawn from the site profile), a signature is a person's or a line's (the line's wins), every
// email a flow sends or another package frames ends with the signature, the postal address and the footer link, and a
// layout's domain, a line and a person must be the workspace's own. Made-up people only.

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
import { LayoutEntity, SignatureEntity } from './look-entity.ts';
import { frameText } from './look-frame.ts';
import look from './migrations/0009-look.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import flows from './server.ts';

const HELLO = '01928c6e-0000-7000-8000-0000000000a1';
const SUPPORT = '01928c6e-0000-7000-8000-0000000000a2';
const ELSEWHERE = '01928c6e-0000-7000-8000-0000000000a3';
const DOMAIN = '01928c6e-0000-7000-8000-0000000000d1';
const NOBODY = '01928c6e-0000-7000-8000-00000000dead';
const SOMEONE = '01928c6e-0000-7000-8000-00000000beef';
const APP = 'https://app.example.com';

const line = (id: string, address: string, ownerId: string | null) => ({
  id,
  kind: 'email',
  capabilities: 'both',
  status: 'active',
  address,
  ownerId,
});
const sent: { to: string; subject: string; body: string; lineId: string }[] = [];

/** A stand-in for `channels`: it lists lines and domains, and keeps what it is asked to send. */
const channels = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the sending part, for tests: it lists lines and domains and keeps what it sends.',
  requires: { buffcore: '0.8.16' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.list_domains', 'channels.send'],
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
      async () => ({
        items: [
          line(HELLO, 'hello@lumen.example', member.id),
          line(SUPPORT, 'support@lumen.example', member.id),
          line(ELSEWHERE, 'me@elsewhere.example', null),
        ],
        nextCursor: null,
      }),
    ),
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/domains',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.unknown(),
        name: 'list_domains',
        description: 'A test stand-in that lists the one domain the test gives it.',
        closedBecause: 'A test stand-in',
      }),
      async () => ({ items: [{ id: DOMAIN, name: 'Lumen.Example' }], nextCursor: null }),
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

let business: string | null = 'Lumen Notes';
/** A stand-in for `reach`: the business's name, from the site profile. */
const reach = defineExtension({
  key: 'reach',
  description: 'A stand-in for the reach package: the business name, which a layout is drawn from.',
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
        description: 'A test double that answers the business name.',
        carries: ['content'],
        closedBecause: 'A test double',
      }),
      async () => ({ profile: business ? { businessName: business } : null }),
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

interface Layout {
  id: string;
  domainId: string | null;
  domain: string | null;
  name: string;
  style: string;
  logo: boolean;
  logoFrom: string;
  logoFile: string | null;
  lines: string[];
  saved: boolean;
}
interface Signature {
  id: string;
  kind: string;
  name: string;
  body: string;
  saved: boolean;
}
interface Look {
  layouts: Layout[];
  signatures: Signature[];
}

/** A zone where it is 2 pm right now, so quiet hours never hold an email in a test. */
function afternoonZone(): string {
  let offset = (14 - new Date().getUTCHours() + 24) % 24;
  if (offset > 12) offset -= 24;
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}

describe('layouts and signatures', () => {
  let t: TestApp; // contacts, channels, reach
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
    const only = { flows: grant.flows };
    alone = await createProductTestApp({
      product: product(only),
      modules: [...buffcoreModules(product(only)), flows],
    });
    (t.app.env as { APE_APP_URL: string }).APE_APP_URL = APP;
  });
  afterAll(async () => {
    await t?.close();
    await alone?.close();
  });
  beforeEach(async () => {
    // Each test starts with no layout and no signature saved.
    const em = t.app.orm.em.fork();
    await em.nativeDelete(LayoutEntity, {});
    await em.nativeDelete(SignatureEntity, {});
    sent.length = 0;
    business = 'Lumen Notes';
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
  const read = () => ok<Look>(t, 'GET', '/v1/ext/flows/look');
  const layout = (over: object = {}) => ({
    domainId: DOMAIN,
    name: 'Lumen',
    style: 'bold',
    logo: true,
    logoFrom: 'site',
    ...over,
  });
  const frame = (body: string, lineId: string, footer?: string) =>
    ok<{ body: string }>(t, 'POST', '/v1/ext/flows/look/frame', {
      lineId,
      body,
      ...(footer ? { footer } : {}),
    });

  /** A transactional template on a line and a flow that sends it to a person, run: what went out is in `sent`. */
  async function receipt(lineId: string) {
    const made = await ok<{ template: { id: string } }>(t, 'POST', '/v1/ext/flows/templates', {
      purpose: 'transactional',
      name: 'Receipt',
      subject: 'Your receipt',
      body: 'Hi {first name}, thanks.',
      lineId,
    });
    const who = await ok<{ person: { id: string } }>(t, 'POST', '/v1/ext/contacts/people', {
      name: 'Dana Ruiz',
      email: `look${Date.now()}@example.com`,
      zone: afternoonZone(),
    });
    const flow = await ok<{ flow: { id: string } }>(t, 'POST', '/v1/ext/flows/flows', {
      name: 'Receipt',
      steps: [
        {
          kind: 'send',
          settings: { channel: 'email', template: made.template.id, contentType: 'receipt' },
        },
      ],
    });
    await ok(t, 'PUT', `/v1/ext/flows/flows/${flow.flow.id}/state`, { state: 'on' });
    await ok(t, 'POST', '/v1/ext/flows/start', {
      flow: flow.flow.id,
      subject: { kind: 'contact', id: who.person.id },
      data: {},
    });
    await drainJobs(t.app);
    return made.template.id;
  }

  it('starts with a plain layout for the shared address and one for each domain, drawn from the site profile', async () => {
    const first = await read();
    expect(first.layouts).toEqual([
      {
        id: 'shared',
        domainId: null,
        domain: null,
        name: 'Plain',
        style: 'plain',
        logo: false,
        logoFrom: 'site',
        logoFile: null,
        lines: ['me@elsewhere.example'],
        saved: false,
      },
      {
        id: DOMAIN,
        domainId: DOMAIN,
        domain: 'Lumen.Example',
        name: 'Lumen Notes',
        style: 'plain',
        logo: false,
        logoFrom: 'site',
        logoFile: null,
        // The address is on the domain whatever the case of either.
        lines: ['hello@lumen.example', 'support@lumen.example'],
        saved: false,
      },
    ]);
    // Her own signature, and one for each email line, suggested until she saves them.
    expect(first.signatures.map(({ kind, name, saved }) => ({ kind, name, saved }))).toEqual([
      { kind: 'person', name: expect.any(String), saved: false },
      { kind: 'line', name: 'hello@lumen.example', saved: false },
      { kind: 'line', name: 'support@lumen.example', saved: false },
      { kind: 'line', name: 'me@elsewhere.example', saved: false },
    ]);
    expect(first.signatures[1]?.body).toBe('The Lumen Notes team');
    expect(first.signatures[0]?.body).toContain('Lumen Notes');

    // Without a site profile the domain's own name stands in, and a line has no suggested words.
    business = null;
    const bare = await read();
    expect(bare.layouts[1]?.name).toBe('Lumen.Example');
    expect(bare.signatures[1]?.body).toBe('');

    // Without `channels` there is the shared layout and her own signature.
    const lonely = await ok<Look>(alone, 'GET', '/v1/ext/flows/look');
    expect(lonely.layouts.map((one) => one.id)).toEqual(['shared']);
    expect(lonely.signatures).toHaveLength(1);
    const spanish = await call(t, 'GET', '/v1/ext/flows/look', undefined, 'es');
    expect((spanish.json() as Look).layouts[0]?.name).toBe('Sencillo');
  });

  it('saves a layout for a domain and for the shared address, and changes it again', async () => {
    const saved = await ok<Layout>(t, 'PUT', '/v1/ext/flows/look/layout', layout());
    expect(saved).toMatchObject({
      id: DOMAIN,
      name: 'Lumen',
      style: 'bold',
      logo: true,
      saved: true,
    });
    const again = await ok<Layout>(
      t,
      'PUT',
      '/v1/ext/flows/look/layout',
      layout({
        name: 'Lumen Notes',
        style: 'soft',
        logo: true,
        logoFrom: 'file',
        logoFile: 'mark.png',
      }),
    );
    expect(again).toMatchObject({ style: 'soft', logoFrom: 'file', logoFile: 'mark.png' });
    const shared = await ok<Layout>(
      t,
      'PUT',
      '/v1/ext/flows/look/layout',
      layout({ domainId: null, name: 'Mine' }),
    );
    expect(shared).toMatchObject({ id: 'shared', name: 'Mine', saved: true });
    await ok(t, 'PUT', '/v1/ext/flows/look/layout', layout({ domainId: null, name: 'Mine again' }));
    const now = await read();
    expect(now.layouts.map((one) => [one.id, one.name])).toEqual([
      ['shared', 'Mine again'],
      [DOMAIN, 'Lumen Notes'],
    ]);
    // One row for each, however often it is saved.
    const em = t.app.orm.em.fork();
    expect(await em.count(LayoutEntity, {})).toBe(2);
  });

  it("refuses a layout for a domain that is not the workspace's own, or a file logo with no file, and stores nothing", async () => {
    const em = t.app.orm.em.fork();
    const before = await em.count(LayoutEntity, {});
    for (const app of [t, alone]) {
      const res = await call(app, 'PUT', '/v1/ext/flows/look/layout', layout({ domainId: NOBODY }));
      expect(res.statusCode).toBe(400);
    }
    const spanish = await call(
      t,
      'PUT',
      '/v1/ext/flows/look/layout',
      layout({ domainId: NOBODY }),
      'es',
    );
    expect(spanish.body).toContain('Ese dominio no es uno de los tuyos');
    const file = await call(t, 'PUT', '/v1/ext/flows/look/layout', layout({ logoFrom: 'file' }));
    expect(file.statusCode).toBe(400);
    expect(await em.count(LayoutEntity, {})).toBe(before);
  });

  it("saves her own signature and a line's, and refuses another person's or a line that is not hers", async () => {
    const mine = await ok<Signature>(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'person',
      ownerId: member.id,
      body: 'Maya\nLumen Notes',
    });
    expect(mine).toMatchObject({
      id: member.id,
      kind: 'person',
      body: 'Maya\nLumen Notes',
      saved: true,
    });
    await ok(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'person',
      ownerId: member.id,
      body: 'Maya',
    });
    const lines = await ok<Signature>(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'line',
      ownerId: SUPPORT,
      body: 'The team',
    });
    expect(lines).toMatchObject({
      id: SUPPORT,
      kind: 'line',
      name: 'support@lumen.example',
      saved: true,
    });
    const em = t.app.orm.em.fork();
    expect(await em.count(SignatureEntity, {})).toBe(2);

    const other = await call(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'person',
      ownerId: SOMEONE,
      body: 'Not me',
    });
    expect(other.statusCode).toBe(403);
    for (const app of [t, alone]) {
      const foreign = await call(app, 'PUT', '/v1/ext/flows/look/signature', {
        kind: 'line',
        ownerId: NOBODY,
        body: 'Not mine',
      });
      expect(foreign.statusCode).toBe(400);
    }
    expect(await em.count(SignatureEntity, {})).toBe(2);
  });

  it("frames an email with the line's signature (else its owner's), the postal address and the footer", async () => {
    await ok(t, 'PUT', '/v1/ext/flows/postal-address', { address: '12 Test Street\nExampleville' });
    // No signature yet: only the address.
    expect((await frame('Hello', HELLO)).body).toBe('Hello\n\n12 Test Street\nExampleville');
    await ok(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'person',
      ownerId: member.id,
      body: 'Maya',
    });
    // Her own line has no signature of its own, so it ends with hers.
    expect((await frame('Hello', HELLO, 'Unsubscribe: https://x.example')).body).toBe(
      'Hello\n\nMaya\n\n12 Test Street\nExampleville\n\nUnsubscribe: https://x.example',
    );
    // The line's own signature wins on the line it belongs to.
    await ok(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'line',
      ownerId: SUPPORT,
      body: 'The Lumen team',
    });
    expect((await frame('Hello', SUPPORT)).body).toBe(
      'Hello\n\nThe Lumen team\n\n12 Test Street\nExampleville',
    );
    // A line nobody owns has no one's signature to borrow.
    expect((await frame('Hello', ELSEWHERE)).body).toBe('Hello\n\n12 Test Street\nExampleville');
    // Another workspace's line, or any line where `channels` is not there, is refused.
    for (const app of [t, alone]) {
      const res = await call(app, 'POST', '/v1/ext/flows/look/frame', {
        lineId: NOBODY,
        body: 'x',
      });
      expect(res.statusCode).toBe(400);
    }
  });

  it('puts the signature, the postal address and the link at the foot of what a flow sends and what a test sends', async () => {
    await ok(t, 'PUT', '/v1/ext/flows/postal-address', { address: '12 Test Street\nExampleville' });
    await ok(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'line',
      ownerId: SUPPORT,
      body: 'We read every reply.',
    });
    const template = await receipt(SUPPORT);
    expect(sent).toHaveLength(1);
    const [words, signature, address, foot] = (sent[0]?.body ?? '').split('\n\n');
    expect(words).toBe('Hi Dana, thanks.');
    expect(signature).toBe('We read every reply.');
    expect(address).toBe('12 Test Street\nExampleville');
    // A receipt carries a link to preferences, never unsubscribe.
    expect(foot).toContain('Choose which emails you get from us: https://app.example.com');

    // Her own test ends the same way, without the link.
    sent.length = 0;
    const tested = await ok<{ status: string }>(
      t,
      'POST',
      `/v1/ext/flows/templates/${template}/test`,
      {},
    );
    expect(tested.status).toBe('sent');
    expect(sent[0]?.body).toBe(
      'Hi Dana, thanks.\n\nWe read every reply.\n\n12 Test Street\nExampleville',
    );
  });

  it('leaves out the parts there is nothing to say for', () => {
    expect(frameText('Hello', { signature: null, disclosure: null, address: null })).toBe('Hello');
    expect(
      frameText(
        'Hello',
        { signature: ' ', disclosure: 'An AI wrote this.', address: 'A street' },
        'Link',
      ),
    ).toBe('Hello\n\nAn AI wrote this.\n\nA street\n\nLink');
  });

  it('has a migration that goes down and up again, and exports and deletes layouts and signatures with the account', async () => {
    await ok(t, 'PUT', '/v1/ext/flows/look/layout', layout());
    await ok(t, 'PUT', '/v1/ext/flows/look/signature', {
      kind: 'person',
      ownerId: member.id,
      body: 'Maya',
    });
    const em = t.app.orm.em.fork();
    const ctx = { em } as never;
    const stored = await em.findOneOrFail(LayoutEntity, { domainId: DOMAIN });
    const out = await exportFlows(ctx, { accountId: stored.accountId } as never);
    const exported = out.json['flows/look.json'] as {
      layouts: { name: string }[];
      signatures: { body: string }[];
    };
    expect(exported.layouts.map((one) => one.name)).toContain('Lumen');
    expect(exported.signatures.map((one) => one.body)).toContain('Maya');
    // The tables refuse a second layout for a domain and a second signature for an owner.
    await expect(
      em.execute(
        `insert into flows_layout (id, account_id, domain_id, name, style, logo, logo_from, updated_at)
         values (gen_random_uuid(), ?, ?, 'x', 'plain', false, 'site', now())`,
        [stored.accountId, DOMAIN],
      ),
    ).rejects.toThrow();
    const tables = async () =>
      (
        await em.execute<{ table_name: string }[]>(
          `select table_name from information_schema.tables where table_name in ('flows_layout', 'flows_signature') order by table_name`,
        )
      ).map((row) => row.table_name);
    expect(await tables()).toEqual(['flows_layout', 'flows_signature']);
    await em.execute(look.down);
    expect(await tables()).toEqual([]);
    await em.execute(look.up);
    expect(await tables()).toEqual(['flows_layout', 'flows_signature']);
    await deleteFlows(ctx, { accountId: stored.accountId } as never);
    await em.flush();
    expect(await em.count(LayoutEntity, { accountId: stored.accountId })).toBe(0);
    expect(await em.count(SignatureEntity, { accountId: stored.accountId })).toBe(0);
  });
});

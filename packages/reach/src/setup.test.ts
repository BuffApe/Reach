// @vitest-environment node

import { defineProduct } from '@buffcore/config';
import { route } from '@buffcore/contracts';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import {
  actAs,
  createProductTestApp,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  FakeRecordSource,
  serverSource,
  setRecordSource,
  smtpSource,
} from '../../channels/src/record-source.ts';
import channels from '../../channels/src/server.ts';
import { FOOTER } from './first-email.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

const DOMAIN = 'mail.test.example';

/** Resend, which sends only from its own address (C-139). */
const RESEND = serverSource('resend', { name: 'Resend', address: 'reach@resend.example' });

const ai: AiConfig = {
  classes: { reach: { providers: ['anthropic'] } },
  profiles: {
    'reach.welcome_draft': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 400, timeoutMs: 20_000 },
    },
  },
  fixtures: {},
};

/** What the stand-in `contacts` answers to `contacts.audience`; each test sets it. */
let audienceAnswer: Record<string, unknown> = { total: 0 };

const audience = route({
  method: 'GET',
  path: '/v1/ext/contacts/audience',
  query: z.object({ limit: z.coerce.number().int().min(1).max(100).optional() }),
  response: z.record(z.string(), z.unknown()),
  name: 'audience',
  description:
    'Stand-in for the contacts package in this test: answers the people count Home asks for, which the test sets.',
  closedBecause: 'A stand-in for a package this change does not build',
});

const contacts = defineExtension({
  key: 'contacts',
  description: 'A stand-in for the contacts package, which a later change builds.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['contacts.audience'],
  routes: [handle(audience, async () => audienceAnswer)],
});

/** What the stand-in `flows` answers to `flows.home_tile` (C-016); each test sets it. */
let tileAnswer: Record<string, unknown> = { tile: null };

const homeTile = route({
  method: 'GET',
  path: '/v1/ext/flows/home-tile',
  response: z.record(z.string(), z.unknown()),
  name: 'home_tile',
  description:
    'Stand-in for the flows package in this test: answers the tile Home may show, which the test sets.',
  closedBecause: 'A stand-in for a package this test does not build',
});

const flows = defineExtension({
  key: 'flows',
  description: 'A stand-in for the flows package, which offers Home a tile.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['flows.home_tile'],
  routes: [handle(homeTile, async () => tileAnswer)],
});

const grants = {
  reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
  channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  contacts: { package: 'contacts-extension', reads: [], hosts: [] },
  flows: { package: 'flows-extension', reads: [], hosts: [] },
};
const productOf = (extensions: Record<string, (typeof grants)[keyof typeof grants]>) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys', 'ai'],
    extensions,
  });

const caller =
  (t: TestApp) =>
  (method: 'GET' | 'POST', url: string, as: object | null = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: as ? actAs(as as never) : {},
      ...(payload ? { payload } : {}),
    });

describe('home: what is done and the next step', () => {
  let t: TestApp;
  let call: ReturnType<typeof caller>;
  const next = async () => (await call('GET', '/v1/ext/reach/setup/next')).json();
  const understand = () =>
    call('POST', '/v1/ext/reach/site/answers', member, {
      name: 'Lumen Notes',
      what: 'Notes that sort themselves.',
      who: 'People who keep too many notes.',
    });
  const sendFirstEmail = async () => {
    await call('POST', '/v1/ext/reach/first-email/draft', member, {});
    return call('POST', '/v1/ext/reach/first-email/send', member, {});
  };

  beforeAll(async () => {
    const product = productOf(grants);
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channels, contacts, flows, extension],
      settings: { channels: { footer: FOOTER }, reach: { sharedDomain: DOMAIN } },
    });
    call = caller(t);
  });
  afterAll(() => t?.close());

  it('starts with nothing done and the website as the next step', async () => {
    expect(await next()).toEqual({
      siteRead: false,
      emailSent: false,
      peopleCount: 0,
      domain: 'none',
      next: 'website',
      tile: null,
    });
  });

  it('moves to the first email once the business is understood', async () => {
    expect((await understand()).statusCode).toBe(200);
    expect(await next()).toMatchObject({ siteRead: true, emailSent: false, next: 'first-email' });
  });

  it('offers people once the first email is sent and nobody is in yet', async () => {
    expect((await sendFirstEmail()).json().status).toBe('sent');
    expect(await next()).toEqual({
      siteRead: true,
      emailSent: true,
      peopleCount: 0,
      domain: 'none',
      next: 'people',
      tile: null,
    });
  });

  it('shows the tile flows offers Home, asked by key: paused, or an update that could not go out', async () => {
    const id = '01928c6e-0000-7000-8000-0000000000f1';
    tileAnswer = { tile: { kind: 'paused', updateId: id } };
    expect(await next()).toMatchObject({ tile: { kind: 'paused', updateId: id } });
    tileAnswer = { tile: { kind: 'gaveUp', updateId: id } };
    expect(await next()).toMatchObject({ tile: { kind: 'gaveUp', updateId: id } });
    // Something it does not understand is no tile at all, and never breaks Home.
    tileAnswer = { tile: { kind: 'sale', updateId: id } };
    expect(await next()).toMatchObject({ tile: null, next: 'people' });
    tileAnswer = { tile: null };
    expect(await next()).toMatchObject({ tile: null });
  });

  it('adds where to write when Reach’s team holds the pause: the host’s setting, never a string in `flows`', async () => {
    // `flows` says only that Reach's team paused it; Reach, which has the host's setting, adds the address (C-130).
    tileAnswer = { tile: { kind: 'paused-by-reach' } };
    expect((await next()).tile).toEqual({
      kind: 'paused-by-reach',
      support: 'support@buffape.com',
    });
    // The address is what the host set, and the route that says it to `flows` says the same.
    expect((await call('GET', '/v1/ext/reach/support')).json()).toEqual({
      email: 'support@buffape.com',
    });
    tileAnswer = { tile: null };
  });

  it('offers her own address once people are in, and says how many', async () => {
    audienceAnswer = { total: 3 };
    expect(await next()).toMatchObject({
      emailSent: true,
      peopleCount: 3,
      domain: 'none',
      next: 'domain',
    });
  });

  it('skips the people step when contacts answers something it does not understand', async () => {
    audienceAnswer = { everyone: 'yes' };
    expect(await next()).toMatchObject({ emailSent: true, peopleCount: 0, next: 'domain' });
  });

  it('on a server that sends from its own address, leads her to the page that says so (C-144)', async () => {
    // A mail server with no address of its own to say is not one: her domain can still be connected.
    expect((await call('GET', '/v1/ext/channels/sending-from')).json()).toEqual({ server: null });
    setRecordSource(RESEND);
    try {
      expect((await call('GET', '/v1/ext/channels/sending-from')).json()).toEqual({
        server: { name: 'Resend', address: 'reach@resend.example' },
      });
      expect(await next()).toMatchObject({ domain: 'server', next: 'domain-server' });
    } finally {
      setRecordSource(smtpSource);
    }
    expect(await next()).toMatchObject({ domain: 'none', next: 'domain' });
  });

  it('says her domain is ready once one is, not before, and then offers nothing more', async () => {
    // The workspace's address on the shared domain is not her own, and a domain not checked is not ready.
    const added = await call('POST', '/v1/ext/channels/domains', member, { name: 'lumen.example' });
    expect(added.statusCode, added.body).toBe(200);
    expect(await next()).toMatchObject({ domain: 'none', next: 'domain' });
    const checked = await call(
      'POST',
      `/v1/ext/channels/domains/${added.json().domain.id}/check`,
      member,
      {},
    );
    expect(checked.json().domain.status).toBe('ready');
    expect(await next()).toMatchObject({ domain: 'ready', next: null });
  });

  it('asks for her domain’s new records once the email service changes kind (C-139)', async () => {
    // Her records came from the mail server; the server moves to SES, which gives its own.
    setRecordSource(new FakeRecordSource());
    try {
      expect(await next()).toMatchObject({ domain: 'again', next: 'domain-again' });
    } finally {
      setRecordSource(smtpSource);
    }
    expect(await next()).toMatchObject({ domain: 'ready', next: null });
  });

  it('moves on once she has seen where her mail goes from: her mail is the server’s, even with a domain (C-144)', async () => {
    // Her domain is named, so she has seen the page; a ready one still never sends as her here.
    setRecordSource(RESEND);
    try {
      expect(await next()).toMatchObject({ domain: 'server', next: null });
    } finally {
      setRecordSource(smtpSource);
    }
  });

  it('is offered to other packages by key, and only to a signed-in member', async () => {
    expect((await call('GET', '/v1/ext/reach/setup/next', owner)).statusCode).toBe(403);
    expect((await call('GET', '/v1/ext/reach/setup/next', null)).statusCode).toBe(401);
  });
});

describe('home with neither channels nor contacts', () => {
  let t: TestApp;
  beforeAll(async () => {
    const product = productOf({ reach: grants.reach, channels: STAND_IN_GRANT });
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());

  it('skips what is missing instead of breaking: the first email stays next, no people, no domain', async () => {
    const call = caller(t);
    await call('POST', '/v1/ext/reach/site/answers', member, {
      name: 'Lumen Notes',
      what: 'Notes.',
      who: 'Everyone.',
    });
    const answer = await call('GET', '/v1/ext/reach/setup/next');
    expect(answer.statusCode, answer.body).toBe(200);
    expect(answer.json()).toEqual({
      siteRead: true,
      emailSent: false,
      peopleCount: 0,
      domain: 'none',
      next: 'first-email',
      tile: null,
    });
  });
});

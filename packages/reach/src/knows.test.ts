// @vitest-environment node
// What the site read gives `knowledge` as its first documents (C-030): moved once, by key, with
// `knowledge` stood in for here, since a package is tested without the others installed.
import { defineProduct } from '@buffcore/config';
import { route } from '@buffcore/contracts';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { SiteProfileEntity } from './entity.ts';
import { fromSource, sourceFor, titleOfFact, titleOfFile } from './knows-page.ts';
import extension from './server.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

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

/** What the stand-in `knowledge` was asked to remember, in order; and whether it is down. */
const remembered: Record<string, unknown>[] = [];
let down = false;

const remember = route({
  method: 'POST',
  path: '/v1/ext/knowledge/items',
  body: z.record(z.string(), z.unknown()),
  response: z.object({ status: z.string() }),
  name: 'remember',
  action: { risk: 'low' },
  description:
    'Stand-in for the knowledge package in this test: keeps what it is asked to remember, which the test reads.',
  closedBecause: 'A stand-in for a package this change does not build',
});
const knowledge = defineExtension({
  key: 'knowledge',
  description: 'A stand-in for the knowledge package, which has its own tests.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['knowledge.remember'],
  routes: [
    handle(remember, async ({ body }) => {
      if (down) throw new Error('knowledge is down');
      remembered.push(body);
      return { status: 'kept' };
    }),
  ],
});

const grants = {
  reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
  knowledge: { package: 'knowledge-extension', reads: [], hosts: [] },
};
const productOf = (extensions: Record<string, (typeof grants)[keyof typeof grants]>) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys', 'ai'],
    extensions: { ...extensions, channels: STAND_IN_GRANT },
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

const start = async (extensions: Parameters<typeof productOf>[0], withKnowledge: boolean) => {
  const product = productOf(extensions);
  const t = await createProductTestApp({
    product,
    modules: [
      ...buffcoreModules(product, { ai }),
      ...(withKnowledge ? [knowledge] : []),
      channelsEvent,
      extension,
    ],
    settings: { reach: { sharedDomain: 'mail.test.example' } },
  });
  return { t, call: caller(t) };
};

const understand = (call: ReturnType<typeof caller>) =>
  call('POST', '/v1/ext/reach/site/answers', member, {
    name: 'Lumen Notes',
    what: 'Notes that sort themselves.',
    who: 'People who keep too many notes.',
    voice: 'Warm and brief',
  });
const move = (call: ReturnType<typeof caller>, as: object | null = member) =>
  call('POST', '/v1/ext/reach/site/knowledge', as, {});
const movedAt = async (t: TestApp) =>
  (await t.app.orm.em.fork().findOne(SiteProfileEntity, { accountId: MINIMAL.account.id }))
    ?.knowledgeMovedAt ?? null;

describe('three answers become the first documents', () => {
  let t: TestApp;
  let call: ReturnType<typeof caller>;
  beforeAll(async () => {
    ({ t, call } = await start(grants, true));
  });
  afterAll(() => t?.close());

  it('moves nothing before the business is understood', async () => {
    expect((await move(call)).json()).toEqual({ moved: false });
    expect(remembered).toEqual([]);
  });

  it('moves what was understood in as the business and its tone, once', async () => {
    expect((await understand(call)).statusCode).toBe(200);
    const moved = await move(call);
    expect(moved.statusCode, moved.body).toBe(200);
    expect(moved.json()).toEqual({ moved: true });
    expect(remembered).toEqual([
      {
        type: 'document',
        kind: 'website',
        title: 'Lumen Notes',
        text: 'Notes that sort themselves.',
        source: 'answers',
      },
      {
        type: 'document',
        kind: 'tone',
        title: 'Tone',
        text: 'Warm and brief',
        source: 'answers',
      },
    ]);
    expect(await movedAt(t)).toBeInstanceOf(Date);
    // Never again: what she erases or changes there does not come back.
    expect((await move(call)).json()).toEqual({ moved: false });
    expect(remembered).toHaveLength(2);
  });

  it('is only for a signed-in member', async () => {
    expect((await move(call, owner)).statusCode).toBe(403);
    expect((await move(call, null)).statusCode).toBe(401);
  });
});

describe('a website read becomes the first documents when setup ends', () => {
  let t: TestApp;
  let call: ReturnType<typeof caller>;
  beforeAll(async () => {
    ({ t, call } = await start(grants, true));
    remembered.length = 0;
    const em = t.app.orm.em.fork();
    em.create(SiteProfileEntity, {
      accountId: MINIMAL.account.id,
      businessName: 'Lumen Notes',
      line: 'Notes that sort themselves.',
      tone: 'Friendly and plain',
      questions: ['Does it work offline?', 'Can I export my notes?'],
      source: 'website',
      edited: false,
      readCostCents: 1,
      knowledgeMovedAt: null,
    });
    await em.flush();
  });
  afterAll(() => t?.close());

  it('writes the first email, and with it the documents: what it is, its tone, its questions', async () => {
    const drafted = await call('POST', '/v1/ext/reach/first-email/draft', member, {});
    expect(drafted.statusCode, drafted.body).toBe(200);
    expect(remembered.map(({ kind, title, source }) => [kind, title, source])).toEqual([
      ['website', 'Lumen Notes', 'website'],
      ['tone', 'Tone', 'website'],
      ['website', 'Does it work offline?', 'website'],
      ['website', 'Can I export my notes?', 'website'],
    ]);
    // The read gives the questions, not their answers: each says so, and waits for hers.
    expect(remembered[2]?.text).toBe('People ask this. Add the answer so Reach can reply.');
    expect(await movedAt(t)).toBeInstanceOf(Date);
    expect((await move(call)).json()).toEqual({ moved: false });
    expect(remembered).toHaveLength(4);
  });
});

describe('knowledge is down, or not installed', () => {
  it('does not stop the first email, and moves them the next time it is asked', async () => {
    const { t, call } = await start(grants, true);
    try {
      remembered.length = 0;
      await understand(call);
      down = true;
      const drafted = await call('POST', '/v1/ext/reach/first-email/draft', member, {});
      expect(drafted.statusCode, drafted.body).toBe(200);
      expect(await movedAt(t)).toBeNull();
      down = false;
      expect((await move(call)).json()).toEqual({ moved: true });
      expect(await movedAt(t)).toBeInstanceOf(Date);
    } finally {
      down = false;
      await t.close();
    }
  });

  it('moves nothing, and marks nothing, without knowledge', async () => {
    const { t, call } = await start({ reach: grants.reach }, false);
    try {
      await understand(call);
      expect((await move(call)).json()).toEqual({ moved: false });
      const drafted = await call('POST', '/v1/ext/reach/first-email/draft', member, {});
      expect(drafted.statusCode, drafted.body).toBe(200);
      expect(await movedAt(t)).toBeNull();
    } finally {
      await t.close();
    }
  });
});

describe('where a thing came from', () => {
  it('is kept as words and read back, whoever wrote it', () => {
    expect(sourceFor('website')).toBe('website');
    expect(sourceFor('file', 'pricing.txt')).toBe('file:pricing.txt');
    expect(fromSource('answers')).toEqual({ from: 'answers', detail: '' });
    expect(fromSource('file:pricing.txt')).toEqual({ from: 'file', detail: 'pricing.txt' });
    expect(fromSource('file:a:b.txt')).toEqual({ from: 'file', detail: 'a:b.txt' });
    expect(fromSource('sentence')).toEqual({ from: 'sentence', detail: '' });
    // Another package's own words are read as from the website, whole.
    expect(fromSource('https://lumen.example/refunds')).toEqual({
      from: 'website',
      detail: 'https://lumen.example/refunds',
    });
  });

  it('names a file without its extension, and a sentence by its first words', () => {
    expect(titleOfFile('Pricing and plans.txt')).toBe('Pricing and plans');
    expect(titleOfFile('notes.v2.md')).toBe('notes.v2');
    expect(titleOfFile('.env')).toBe('.env');
    expect(titleOfFile('README')).toBe('README');
    expect(titleOfFact('We close early on Fridays.')).toBe('We close early on Fridays.');
    const long = titleOfFact(`${'word '.repeat(30)}end`);
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.endsWith('…')).toBe(true);
  });
});

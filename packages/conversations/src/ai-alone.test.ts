// @vitest-environment node
// The AI's sort and drafts (C-022) with other packages missing: with no `knowledge` there is nothing taught,
// so it is off and the inbox works as always; with `knowledge` alone (no `channels`, no `contacts`) it still
// sorts and drafts, with no line to read an address from and no name to put back ("Hi there"). Each is
// asked by key and answers "missing".
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEAMMATE as KNOWLEDGE } from '../../knowledge/src/rights.ts';
import knowledge from '../../knowledge/src/server.ts';
import { TEAMMATE, WATCHER } from './rights.ts';
import extension from './server.ts';

const MAIL = 'Can two of us share one notebook on the team plan?';
const usage = { inputTokens: 700, outputTokens: 80 };
const ai: AiConfig = {
  classes: { conversations: { providers: ['anthropic'], personal: true, receives: ['content'] } },
  profiles: {
    'conversations.decide': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 300, timeoutMs: 20_000 },
    },
    'conversations.write_reply': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 400, timeoutMs: 30_000 },
    },
  },
  fixtures: {
    'conversations.decide': [
      {
        output: {
          kind: 'sales-lead',
          confidence: 0.9,
          why: 'Asks about sharing.',
          needsReply: true,
          forRef: null,
          forConfidence: 0,
          forWhy: '',
        },
        usage,
      },
    ],
    'conversations.write_reply': [
      {
        output: {
          draft: 'Hi {name}, yes you can.',
          confidence: 0.9,
          usedKnown: null,
          enough: true,
        },
        usage,
      },
    ],
  },
};

const identity = {
  accountRoles: { teammate: [...TEAMMATE, ...KNOWLEDGE], watcher: [...WATCHER] },
};
const base = '/v1/ext/conversations';
const LINE = uuidv7();
type Method = 'GET' | 'POST';

async function appWith(withKnowledge: boolean) {
  const extensions = {
    ...(withKnowledge
      ? { knowledge: { package: 'knowledge-extension', reads: ['content', 'contact'], hosts: [] } }
      : {}),
    conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
  };
  const product = defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys', 'ai'],
    extensions,
  });
  return createProductTestApp({
    product,
    modules: [
      ...buffcoreModules(product, { identity, ai }),
      ...(withKnowledge ? [knowledge] : []),
      extension,
    ],
  });
}

describe('the AI with other packages missing (C-022)', () => {
  let without: TestApp;
  let alone: TestApp;
  const call = (app: TestApp, method: Method, url: string, payload?: object) =>
    app.server.inject({
      method,
      url,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });
  const arrives = async (app: TestApp) => {
    const opened = await call(app, 'POST', `${base}/open`, {
      lineId: LINE,
      peer: 'someone@harbor.example',
      body: MAIL,
      reference: `their-${uuidv7()}`,
    });
    expect(opened.statusCode, opened.body).toBe(200);
    await drainJobs(app.app);
    return opened.json().thread.id as string;
  };

  beforeAll(async () => {
    without = await appWith(false);
    alone = await appWith(true);
  });
  afterAll(async () => {
    await without?.close();
    await alone?.close();
  });

  it('is off with no knowledge installed, and the mail is as it came', async () => {
    const id = await arrives(without);
    const said = await call(without, 'GET', `${base}/threads/${id}/ai`);
    expect(said.json()).toEqual({
      status: 'off',
      sort: null,
      forMate: null,
      draft: null,
      remember: false,
    });
    // The dials are `knowledge`'s: without it nothing reads them, and the screens that count still answer.
    const from = encodeURIComponent(new Date(Date.now() - 86_400_000).toISOString());
    const record = await call(without, 'GET', `${base}/ai/record?weekFrom=${from}`);
    expect(record.statusCode, record.body).toBe(200);
    expect(record.json().items).toEqual([]);
    const kinds = await call(without, 'GET', `${base}/ai/kinds?weekFrom=${from}`);
    expect(kinds.json()).toEqual({ items: [], remembered: 0 });
  });

  it('sorts and drafts with knowledge alone: no line to read, no name to put back', async () => {
    const taught = await call(alone, 'POST', '/v1/ext/knowledge/items', {
      type: 'document',
      kind: 'fact',
      title: 'Sharing',
      text: 'On the team plan you can share one notebook.',
      source: 'her',
    });
    expect(taught.statusCode, taught.body).toBe(200);
    const id = await arrives(alone);
    const said = (await call(alone, 'GET', `${base}/threads/${id}/ai`)).json();
    expect(said.sort).toMatchObject({ kind: 'sales-lead', sure: 'high', filed: false });
    expect(said.draft).toMatchObject({ state: 'ready', body: 'Hi there, yes you can.' });
    // Keeping a reply as an answer needs something sent, which there is no `channels` to do.
    const early = await call(alone, 'POST', `${base}/threads/${id}/ai/draft`, { action: 'use' });
    expect(early.statusCode).toBe(200);
  });
});

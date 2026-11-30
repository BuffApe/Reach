// @vitest-environment node
// Forgetting a person (C-042): every memory about them is erased, whole; everyone else's stay.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { createProductTestApp, MINIMAL, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MemoryEntity } from './entity.ts';
import { forgetMemories } from './forget.ts';
import extension from './server.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    knowledge: { package: 'knowledge-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const ACCOUNT = MINIMAL.account.id;
const LENA = uuidv7();
const OTHER = uuidv7();
const ANON = uuidv7();

describe('forgetting what the AI remembers about a person', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
  });
  afterAll(async () => t?.close());

  it('erases their memories, counts them, and leaves everyone else’s', async () => {
    const em = t.app.orm.em.fork();
    for (const [subjectId, text] of [
      [LENA, 'Prefers mornings'],
      [LENA, 'Runs a small bakery'],
      [OTHER, 'Wants the annual plan'],
    ] as const) {
      em.create(MemoryEntity, {
        accountId: ACCOUNT,
        subjectId,
        text,
        source: 'thread:x',
        edited: false,
      });
    }
    await em.flush();

    const answered = await forgetMemories(t.app.ctx(), {
      type: 'contact',
      id: LENA,
      accountId: ACCOUNT,
      anonymousId: ANON,
    });
    expect(answered.removed).toEqual({ memories: 2 });
    const left = await t.app.orm.em.fork().find(MemoryEntity, {});
    expect(left.map((row) => row.text)).toEqual(['Wants the annual plan']);
  });

  it('answers nothing for another subject', async () => {
    expect(
      await forgetMemories(t.app.ctx(), {
        type: 'profile',
        id: OTHER,
        accountId: ACCOUNT,
        anonymousId: ANON,
      }),
    ).toEqual({});
  });
});

// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import extension from './server.ts';
import { STRIPE_GRANT } from './test/stripe.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

describe('the business zone', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), extension],
      settings: { contacts: { zone: 'America/Chicago' } },
    });
  });
  afterAll(() => t?.close());

  it("is the host's setting for a person whose file and phone say nothing of theirs", async () => {
    const made = await t.server.inject({
      method: 'POST',
      url: '/v1/ext/contacts/people',
      headers: actAs(member as never),
      payload: { email: 'sam@example.com' },
    });
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json().person.zone).toEqual({ name: 'America/Chicago', from: 'business' });
  });
});

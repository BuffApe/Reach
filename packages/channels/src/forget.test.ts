// @vitest-environment node
// Forgetting a person (C-042): what came in from them is erased; what went out stays as a row of the send
// (for the results and the balance) but is no longer theirs, and its words are gone. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { createProductTestApp, MINIMAL, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MessageEntity } from './entity.ts';
import { forgetMessages } from './forget.ts';
import extension from './server.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const ACCOUNT = MINIMAL.account.id;
const LENA = uuidv7();
const OTHER = uuidv7();
const ANON = uuidv7();

describe('forgetting a person’s messages', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
  });
  afterAll(async () => t?.close());

  it('erases what they wrote, and makes what was sent to them the request’s, with no words', async () => {
    const em = t.app.orm.em.fork();
    const line = uuidv7();
    const message = (personId: string, direction: 'in' | 'out', peer: string) =>
      em.create(MessageEntity, {
        accountId: ACCOUNT,
        lineId: line,
        channel: 'email',
        direction,
        personId,
        peer,
        subject: 'Hello',
        body: 'Some words',
        status: 'sent',
        costCents: 0.01,
      });
    message(LENA, 'out', 'lena@example.com');
    message(LENA, 'out', 'lena@example.com');
    message(LENA, 'in', 'lena@example.com');
    message(OTHER, 'out', 'other@example.com');
    await em.flush();

    const answered = await forgetMessages(t.app.ctx(), {
      type: 'contact',
      id: LENA,
      accountId: ACCOUNT,
      anonymousId: ANON,
    });
    expect(answered.removed).toEqual({ sends: 2 });

    const left = await t.app.orm.em.fork().find(MessageEntity, {}, { orderBy: { id: 'asc' } });
    expect(left.filter((row) => row.personId === LENA)).toEqual([]);
    const sent = left.filter((row) => row.personId === ANON);
    expect(sent).toHaveLength(2);
    for (const row of sent) {
      expect(row).toMatchObject({
        peer: ANON,
        subject: '',
        body: '',
        direction: 'out',
        costCents: 0.01,
      });
    }
    expect(JSON.stringify(left)).not.toContain('lena@example.com');
    expect(left.find((row) => row.personId === OTHER)).toMatchObject({
      body: 'Some words',
      peer: 'other@example.com',
    });
  });

  it('answers nothing for another subject', async () => {
    expect(
      await forgetMessages(t.app.ctx(), {
        type: 'profile',
        id: LENA,
        accountId: ACCOUNT,
        anonymousId: ANON,
      }),
    ).toEqual({});
  });
});

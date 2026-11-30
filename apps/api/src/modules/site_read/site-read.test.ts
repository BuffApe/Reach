import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition from '../../app.ts';
import { fakeReader, readerFor, SEEDED_SITES } from './reader.ts';

// The whole read through the app's composition: development and tests never reach the internet,
// so `site_read` uses the fake reader and the AI answers from its fixture.
describe('reading the website', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp(composition);
  });
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST' | 'PATCH', url: string, as = member, payload?: object) =>
    t.server.inject({ method, url, headers: actAs(as), ...(payload ? { payload } : {}) });
  const read = (url: string, as = member) => call('POST', '/v1/site/read', as, { url });
  const site = async () => (await call('GET', '/v1/ext/reach/site')).json().profile;
  const balance = async () => (await call('GET', '/v1/ext/reach/balance')).json();

  it('starts with no profile and the whole $2.00 starter credit', async () => {
    expect(await site()).toBeNull();
    expect(await balance()).toMatchObject({ balanceCents: 200, level: 'ok', freeLeft: null });
  });

  it("answers unreadable for a site that can't be read, saves nothing and charges nothing", async () => {
    for (const url of [
      'https://unreadable.example',
      'https://nowhere.example',
      'ftp://lumennotes.example',
    ]) {
      const answer = await read(url);
      expect(answer.statusCode, answer.body).toBe(200);
      expect(answer.json()).toEqual({ status: 'unreadable' });
    }
    expect(await site()).toBeNull();
    expect((await balance()).balanceCents).toBe(200);
  });

  it('reads the Lumen Notes site, saves what it understood and draws the cost from the credit', async () => {
    const answer = await read('lumennotes.example');
    expect(answer.statusCode, answer.body).toBe(200);
    expect(answer.json()).toEqual({
      status: 'read',
      profile: {
        businessName: 'Lumen Notes',
        line: 'Notes that sort themselves, so you find things by asking.',
        tone: 'Friendly and plain',
        questions: ['Does it work offline?', 'Can I export my notes?', 'How much does it cost?'],
        source: 'website',
        edited: false,
        readCostCents: 1,
      },
    });
    expect(await site()).toEqual(answer.json().profile);
    expect(await balance()).toMatchObject({ balanceCents: 199, level: 'ok' });
  });

  it('lets her fix a word of any value, and marks the profile edited', async () => {
    const fixed = await call('PATCH', '/v1/ext/reach/site', member, {
      line: 'Notes that sort themselves, so you can find them by asking.',
      tone: ' Warm and quick ',
    });
    expect(fixed.statusCode, fixed.body).toBe(200);
    expect(fixed.json().profile).toMatchObject({
      businessName: 'Lumen Notes',
      line: 'Notes that sort themselves, so you can find them by asking.',
      tone: 'Warm and quick',
      edited: true,
    });
    expect(
      (await call('PATCH', '/v1/ext/reach/site', member, { businessName: 'Lumen' })).json().profile
        .businessName,
    ).toBe('Lumen');
    expect((await call('PATCH', '/v1/ext/reach/site', member, { line: '  ' })).statusCode).toBe(
      400,
    );
  });

  it('reads again into the same profile, adding to what reading has cost', async () => {
    const again = await read('https://www.lumennotes.example/');
    expect(again.json().profile).toMatchObject({ businessName: 'Lumen Notes', edited: false });
    expect((await balance()).balanceCents).toBe(198);
  });

  it('makes the profile from the answers instead, with no AI and no charge', async () => {
    const answers = await call('POST', '/v1/ext/reach/site/answers', member, {
      name: ' Lumen Notes ',
      what: 'A notes app that sorts itself.',
      who: 'People who keep too many notes.',
      voice: '',
    });
    expect(answers.statusCode, answers.body).toBe(200);
    expect(answers.json().profile).toEqual({
      businessName: 'Lumen Notes',
      line: 'A notes app that sorts itself.',
      tone: 'Friendly and plain',
      questions: [
        'How much does it cost?',
        'How do I get started?',
        'How do I get in touch with you?',
      ],
      source: 'questions',
      edited: false,
      readCostCents: 2,
    });
    expect((await balance()).balanceCents).toBe(198);
    expect(
      (await call('POST', '/v1/ext/reach/site/answers', member, { name: 'x', what: '', who: 'x' }))
        .statusCode,
    ).toBe(400);
  });

  it('refuses a caller who is not signed in, and an operator who acts for no workspace', async () => {
    expect(
      (
        await t.server.inject({
          method: 'POST',
          url: '/v1/site/read',
          payload: { url: 'x.example' },
        })
      ).statusCode,
    ).toBe(401);
    expect((await read('lumennotes.example', owner)).statusCode).toBe(403);
    expect((await call('GET', '/v1/ext/reach/site', owner)).statusCode).toBe(403);
    expect((await call('PATCH', '/v1/ext/reach/site', owner, { line: 'x' })).statusCode).toBe(403);
    expect((await read('')).statusCode).toBe(400);
  });

  it('keeps one profile for the workspace, however many times it was read or answered', async () => {
    const rows = await t.app.orm.em.fork().execute('select account_id from reach_site_profile');
    expect(rows).toEqual([{ account_id: MINIMAL.account.id }]);
  });
});

describe('the readers', () => {
  it('serves only the seeded sites from the fake one, by host', async () => {
    expect(Object.keys(SEEDED_SITES)).toEqual(['lumennotes.example']);
    expect(await fakeReader('https://www.lumennotes.example/pricing')).toContain('Lumen Notes');
    expect(await fakeReader('https://unreadable.example')).toBeNull();
    expect(await fakeReader('not an address')).toBeNull();
  });

  it('chooses the fake or the live one by setting', () => {
    expect(readerFor('fake')).toBe(fakeReader);
    expect(readerFor('live')).not.toBe(fakeReader);
  });
});

// @vitest-environment node
// The gate's fatigue, spam and postal-address checks (C-063), against a real `contacts`. Fatigue counts
// from the gate's own rows, the ones `gate_settle` keeps for each person a message went to. Made-up
// people, words and addresses only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GateDecisionEntity, PostalAddressEntity } from './entity.ts';
import flows from './server.ts';

const product = () =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions: {
      contacts: {
        package: 'contacts-extension',
        reads: ['contact'],
        hosts: ['connect.stripe.com', 'api.stripe.com'],
        places: ['api.stripe.com'],
      },
      flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
    },
  });

interface Said {
  result: 'send' | 'skip' | 'hold';
  check: string;
  reason: string;
  text: string;
  checks: { check: string; result: string; reason: string; text: string }[];
}
interface Answer {
  send: number;
  skip: number;
  hold: number;
  postalAddress: string | null;
  people: Said[];
}

const LINK = 'https://example.com/u/abc123';
/** Noon in New York, so quiet hours never hold what these tests are about. */
const DAY = '2026-07-15T16:00:00.000Z';
const DAY_MS = 24 * 60 * 60 * 1000;
const ADDRESS = '12 Test Street\nExampleville, EX 00000';

const email = (over: object = {}) => ({
  ref: 'update-1',
  channel: 'email',
  body: `News from us. Unsubscribe: ${LINK}`,
  unsubscribeLink: LINK,
  ...over,
});

describe('fatigue, spam signals and the postal address', () => {
  let t: TestApp;
  const open = () =>
    createProductTestApp({
      product: product(),
      modules: [...buffcoreModules(product()), contacts, flows],
    });
  beforeAll(async () => {
    t = await open();
  });
  afterAll(async () => {
    await t?.close();
  });

  const call = (
    app: TestApp,
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
    extra = {},
  ) =>
    app.server.inject({
      method,
      url,
      headers: { ...actAs(member), ...extra },
      ...(payload ? { payload } : {}),
    });
  const saveAddress = async (app: TestApp = t, address = ADDRESS) => {
    const res = await call(app, 'PUT', '/v1/ext/flows/postal-address', { address });
    expect(res.statusCode, res.body).toBe(200);
  };
  let n = 0;
  /** A made-up person who agreed to email. */
  const person = async (app: TestApp = t) => {
    n += 1;
    const made = await call(app, 'POST', '/v1/ext/contacts/people', {
      name: `Person ${n}`,
      email: `person${n}@example.com`,
    });
    expect(made.statusCode, made.body).toBe(200);
    const id = (made.json() as { person: { id: string } }).person.id;
    const done = await call(app, 'POST', `/v1/ext/contacts/people/${id}/consent`, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
    });
    expect(done.statusCode, done.body).toBe(200);
    return id;
  };
  /**
   * What `gate_settle` kept: the person got `count` messages, the first `daysAgo` days before the send,
   * each under its own ref (or all under `ref`).
   */
  const got = async (
    id: string,
    count: number,
    over: {
      daysAgo?: number;
      channel?: string;
      reason?: 'costSent' | 'costTaken';
      ref?: string;
    } = {},
  ) => {
    const em = t.app.orm.em.fork();
    const [saved] = await em.find(PostalAddressEntity, {}, { limit: 1 });
    const accountId = (saved as { accountId: string }).accountId;
    for (let i = 0; i < count; i += 1) {
      em.create(GateDecisionEntity, {
        accountId,
        messageRef: over.ref ?? `went-${id}-${i}`,
        contactId: id,
        checkName: 'cost',
        result: 'send',
        reason: over.reason ?? 'costSent',
        detail: { channel: over.channel ?? 'email' },
        at: new Date(Date.parse(DAY) - (over.daysAgo ?? 1) * DAY_MS + i * 1000),
      });
    }
    await em.flush();
  };
  const gate = async (message: object, people: string[], extra: object = {}, app: TestApp = t) => {
    const res = await call(app, 'POST', '/v1/ext/flows/gate/check', {
      message,
      people,
      at: DAY,
      ...extra,
    });
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as Answer;
  };

  describe('fatigue', () => {
    beforeAll(async () => {
      await saveAddress();
    });

    it('skips someone who already got the limit this week, and says how many and what happens next', async () => {
      const under = await person();
      const at = await person();
      const none = await person();
      await got(under, 4);
      await got(at, 5);
      const out = await gate(email({ ref: 'fatigue-1' }), [under, at, none]);
      expect(out).toMatchObject({ send: 2, skip: 1, hold: 0 });
      expect(out.people.map((one) => [one.result, one.check, one.reason])).toEqual([
        ['send', 'cost', 'costNotMetered'],
        ['skip', 'fatigue', 'fatigueAtLimit'],
        ['send', 'cost', 'costNotMetered'],
      ]);
      expect(out.people[1]?.text).toBe(
        'They already got 5 emails from you in the last 7 days, and your limit is 5 a week, so they are skipped this time. They get the next one.',
      );
      expect(out.people[0]?.checks[1]).toMatchObject({
        check: 'fatigue',
        reason: 'fatigueClear',
        text: 'They got 4 emails from you in the last 7 days, under your limit of 5 a week.',
      });
      // Someone who was skipped for fatigue is not checked for anything after it.
      expect(out.people[1]?.checks.map((one) => one.check)).toEqual(['consent', 'fatigue']);
    });

    it('counts a week back from when it goes, emails only, and only what went out', async () => {
      const old = await person();
      const texts = await person();
      const looked = await person();
      await got(old, 8, { daysAgo: 8 });
      await got(texts, 8, { channel: 'text' });
      // A look at a message writes its own rows, but nothing went out.
      for (let i = 0; i < 8; i += 1) await gate(email({ ref: `look-${i}` }), [looked]);
      const out = await gate(email({ ref: 'fatigue-2' }), [old, texts, looked]);
      expect(out).toMatchObject({ send: 3, skip: 0 });
      expect(out.people[0]?.checks[1]?.text).toBe(
        'They got 0 emails from you in the last 7 days, under your limit of 5 a week.',
      );
      // Sent just inside the week they count; sent just before it, they do not.
      const edge = await person();
      await got(edge, 5, { daysAgo: 6.9 });
      expect((await gate(email({ ref: 'fatigue-3' }), [edge])).skip).toBe(1);
      const past = await person();
      await got(past, 5, { daysAgo: 7.1 });
      expect((await gate(email({ ref: 'fatigue-4' }), [past])).skip).toBe(0);
    });

    it('counts a send that took from the running total and one that did not, but not the message itself', async () => {
      const mixed = await person();
      await got(mixed, 3, { reason: 'costTaken' });
      await got(mixed, 2, { reason: 'costSent' });
      expect((await gate(email({ ref: 'fatigue-8' }), [mixed])).skip).toBe(1);
      // Checking a message again after it has gone does not count it against itself.
      const again = await person();
      await got(again, 5, { ref: 'fatigue-9' });
      expect((await gate(email({ ref: 'fatigue-9' }), [again])).send).toBe(1);
      expect((await gate(email({ ref: 'fatigue-10' }), [again])).skip).toBe(1);
    });

    it('counts what really went out: each send settled through the gate counts, with or without a balance', async () => {
      const id = await person();
      for (const ref of ['went-a', 'went-b']) {
        const held = await gate(email({ ref }), [id], { hold: true, weeklyLimit: 2 });
        expect(held.send).toBe(1);
        const settled = await call(t, 'POST', '/v1/ext/flows/gate/settle', { ref, people: [id] });
        expect(settled.statusCode, settled.body).toBe(200);
      }
      const next = await gate(email({ ref: 'went-c' }), [id], { weeklyLimit: 2 });
      expect(next.people[0]).toMatchObject({ result: 'skip', reason: 'fatigueAtLimit' });
      // One that was held and never went is not counted.
      const never = await person();
      await gate(email({ ref: 'went-d' }), [never], { hold: true });
      expect((await gate(email({ ref: 'went-e' }), [never], { weeklyLimit: 1 })).send).toBe(1);
    });

    it('uses the limit the owner set, and says one email as one', async () => {
      const one = await person();
      await got(one, 1);
      const raised = await gate(email({ ref: 'limit-1' }), [one], { weeklyLimit: 2 });
      expect(raised.send).toBe(1);
      const lowered = await gate(email({ ref: 'limit-2' }), [one], { weeklyLimit: 1 });
      expect(lowered.skip).toBe(1);
      expect(lowered.people[0]?.text).toBe(
        'They already got 1 email from you in the last 7 days, and your limit is 1 a week, so they are skipped this time. They get the next one.',
      );
      for (const weeklyLimit of [0, 51, 2.5]) {
        const res = await call(t, 'POST', '/v1/ext/flows/gate/check', {
          message: email(),
          people: [one],
          weeklyLimit,
        });
        expect(res.statusCode, String(weeklyLimit)).toBe(400);
      }
    });

    it('says why in Spanish', async () => {
      const id = await person();
      await got(id, 5);
      const spanish = await call(
        t,
        'POST',
        '/v1/ext/flows/gate/check',
        { message: email({ ref: 'fatigue-es' }), people: [id], at: DAY },
        { 'accept-language': 'es' },
      );
      expect((spanish.json() as Answer).people[0]?.text).toBe(
        'Ya recibió 5 correos tuyos en los últimos 7 días, y tu límite es de 5 por semana, así que se omite esta vez. Recibirá el siguiente.',
      );
    });

    it('leaves receipts and texts alone: it is about marketing email', async () => {
      const id = await person();
      await got(id, 9);
      const receipt = await gate(
        {
          ref: 'fatigue-5',
          channel: 'email',
          transactional: true,
          contentType: 'receipt',
          body: 'Thanks',
        },
        [id],
      );
      expect(receipt.send).toBe(1);
      expect(receipt.people[0]?.checks.map((one) => one.check)).toEqual([
        'consent',
        'content',
        'quiet-hours',
        'cost',
      ]);
      const text = await gate(
        { ref: 'fatigue-6', channel: 'text', body: 'Sale. Reply STOP to opt out.' },
        [id],
      );
      expect(text.people[0]?.checks.map((one) => one.check)).not.toContain('fatigue');
    });
  });

  describe('spam signals', () => {
    beforeAll(async () => {
      await saveAddress();
    });

    it('holds an email that looks like spam, and says what and how to fix it', async () => {
      const id = await person();
      const out = await gate(email({ ref: 'spam-1', subject: 'FREE MONEY!! Dark mode is here' }), [
        id,
      ]);
      expect(out).toMatchObject({ send: 0, skip: 0, hold: 1 });
      expect(out.people[0]).toMatchObject({ result: 'hold', check: 'spam', reason: 'spamFound' });
      expect(out.people[0]?.text).toBe(
        'Many inboxes would treat this as spam, so it waits for you to fix it. The subject shouts, with capital letters or !!. Write it the way you would say it. The words include a phrase like "free money" or "act now". Say what you mean in your own words.',
      );
    });

    it('says a link shortener, and nothing it did not find', async () => {
      const id = await person();
      const out = await gate(
        email({ ref: 'spam-2', body: `Read https://bit.ly/abc123. Unsubscribe: ${LINK}` }),
        [id],
      );
      expect(out.people[0]?.reason).toBe('spamFound');
      expect(out.people[0]?.text).toBe(
        'Many inboxes would treat this as spam, so it waits for you to fix it. A link goes through a shortener such as bit.ly, which hides where it leads. Use the full link.',
      );
    });

    it('lets a plain email through, with the check said', async () => {
      const id = await person();
      const out = await gate(email({ ref: 'spam-3', subject: 'Dark mode is here' }), [id]);
      expect(out.send).toBe(1);
      expect(out.people[0]?.checks.find((one) => one.check === 'spam')).toEqual({
        check: 'spam',
        result: 'send',
        reason: 'spamClear',
        text: 'Nothing in the subject or the words looks like spam.',
      });
    });

    it('says what to fix in Spanish', async () => {
      const id = await person();
      const res = await call(
        t,
        'POST',
        '/v1/ext/flows/gate/check',
        { message: email({ ref: 'spam-4', subject: 'Act now' }), people: [id], at: DAY },
        { 'accept-language': 'es' },
      );
      expect((res.json() as Answer).people[0]?.text).toContain('Muchas bandejas de entrada');
    });

    it('does not read a receipt or a text for spam, and does not hold a skipped person for it', async () => {
      const id = await person();
      const receipt = await gate(
        {
          ref: 'spam-5',
          channel: 'email',
          transactional: true,
          contentType: 'receipt',
          subject: 'ACT NOW!!',
          body: 'Free money',
        },
        [id],
      );
      expect(receipt.send).toBe(1);
      const stranger = await call(t, 'POST', '/v1/ext/contacts/people', {
        name: 'Silent Person',
        email: 'silent@example.com',
      });
      const silent = (stranger.json() as { person: { id: string } }).person.id;
      const skipped = await gate(email({ ref: 'spam-6', subject: 'ACT NOW!!' }), [silent]);
      expect(skipped.people[0]?.reason).toBe('consentUnknown');
    });
  });

  describe('the postal address', () => {
    it('holds a marketing email until the address is saved, then puts it in the footer of every email', async () => {
      const bare = await open();
      try {
        const id = await person(bare);
        const before = await call(bare, 'GET', '/v1/ext/flows/postal-address');
        expect(before.json()).toEqual({ address: null });
        const held = await gate(email({ ref: 'postal-2' }), [id], {}, bare);
        expect(held).toMatchObject({ send: 0, hold: 1, postalAddress: null });
        expect(held.people[0]).toMatchObject({
          result: 'hold',
          check: 'postal',
          reason: 'postalMissing',
        });
        expect(held.people[0]?.text).toBe(
          'The law asks for a postal address in every marketing email, and you have not added yours yet. Add it once and this can go.',
        );
        // A receipt goes without it, and the answer has nothing to put in its footer yet.
        const receipt = await gate(
          {
            ref: 'postal-3',
            channel: 'email',
            transactional: true,
            contentType: 'receipt',
            body: 'Thanks',
          },
          [id],
          {},
          bare,
        );
        expect(receipt).toMatchObject({ send: 1, postalAddress: null });

        await saveAddress(bare);
        const sent = await gate(email({ ref: 'postal-4' }), [id], {}, bare);
        expect(sent).toMatchObject({ send: 1, postalAddress: ADDRESS });
        expect(sent.people[0]?.checks.find((one) => one.check === 'postal')).toEqual({
          check: 'postal',
          result: 'send',
          reason: 'postalSaved',
          text: 'Your postal address goes at the bottom of the email.',
        });
        // A receipt carries it too.
        expect(
          (
            await gate(
              {
                ref: 'postal-5',
                channel: 'email',
                transactional: true,
                contentType: 'receipt',
                body: 'Thanks',
              },
              [id],
              {},
              bare,
            )
          ).postalAddress,
        ).toBe(ADDRESS);
      } finally {
        await bare.close();
      }
    });

    it('saves one address for the workspace, written over when it changes, trimmed', async () => {
      await saveAddress(t, '  1 First Street\nExampleville  ');
      expect((await call(t, 'GET', '/v1/ext/flows/postal-address')).json()).toEqual({
        address: '1 First Street\nExampleville',
      });
      await saveAddress(t, ADDRESS);
      expect((await call(t, 'GET', '/v1/ext/flows/postal-address')).json()).toEqual({
        address: ADDRESS,
      });
      expect(await t.app.orm.em.fork().count(PostalAddressEntity)).toBe(1);
    });

    it('refuses an empty address or one too long, and anyone who is not signed in', async () => {
      for (const address of ['', '   ', 'x'.repeat(501)]) {
        const res = await call(t, 'PUT', '/v1/ext/flows/postal-address', { address });
        expect(res.statusCode, address.slice(0, 5)).toBe(400);
      }
      expect((await call(t, 'PUT', '/v1/ext/flows/postal-address', {})).statusCode).toBe(400);
      for (const method of ['GET', 'PUT'] as const) {
        const res = await t.server.inject({
          method,
          url: '/v1/ext/flows/postal-address',
          ...(method === 'PUT' ? { payload: { address: ADDRESS } } : {}),
        });
        expect([401, 403]).toContain(res.statusCode);
      }
    });
  });
});

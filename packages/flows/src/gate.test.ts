// @vitest-environment node
// The gate (C-061), against a real `contacts`: consent for the channel and topic, a stop over everything,
// quiet hours in each person's own zone, the unsubscribe link and STOP line, transactional messages, and
// why for every person. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GateDecisionEntity, PostalAddressEntity } from './entity.ts';
import migration from './migrations/0001-init.ts';
import stopRules from './migrations/0002-stop-rules.ts';
import costCheck from './migrations/0003-cost-check.ts';
import postalAndChecks from './migrations/0004-postal-and-checks.ts';
import newWorkspaceLimit from './migrations/0013-new-workspace-limit.ts';
import { deleteFlows, exportFlows } from './privacy.ts';
import flows from './server.ts';
import { CHECKS, type Check, REASONS, RESULTS, type Reason, type Result } from './vocabulary.ts';

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
};
const product = (extensions: typeof grant | Pick<typeof grant, 'flows'>) =>
  defineProduct({
    name: 'test',
    buffcore: BUFFCORE_VERSION,
    platforms: ['web'],
    locales: ['en', 'es'],
    features: ['api-keys'],
    extensions,
  });

interface Said {
  person: string;
  result: Result;
  check: Check;
  reason: Reason;
  text: string;
  until: string | null;
  zone: { name: string; from: string } | null;
  checks: { check: Check; result: Result; reason: Reason; text: string }[];
}
interface Answer {
  kind: 'marketing' | 'transactional';
  treatedAsMarketing: boolean;
  send: number;
  skip: number;
  hold: number;
  postalAddress: string | null;
  people: Said[];
}

const LINK = 'https://example.com/u/abc123';
/** Noon in New York, and the same night at 11 pm there (5 am in Madrid, 8 pm in Los Angeles). */
const DAY = '2026-07-15T16:00:00.000Z';
const NIGHT = '2026-07-15T03:00:00.000Z';
const NOBODY = '01928c6e-0000-7000-8000-00000000dead';

const email = (over: object = {}) => ({
  ref: 'update-1',
  channel: 'email',
  body: `News from us. Unsubscribe: ${LINK}`,
  unsubscribeLink: LINK,
  ...over,
});
const text = (over: object = {}) => ({
  ref: 'text-1',
  channel: 'text',
  body: 'Sale today. Reply STOP to opt out.',
  ...over,
});
const receipt = (over: object = {}) => ({
  ref: 'receipt-1',
  channel: 'email',
  transactional: true,
  contentType: 'receipt',
  body: 'Your receipt is below.',
  ...over,
});

describe('the gate', () => {
  let t: TestApp;
  let alone: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product: product(grant),
      modules: [...buffcoreModules(product(grant)), contacts, flows],
    });
    const flowsOnly = { flows: grant.flows };
    alone = await createProductTestApp({
      product: product(flowsOnly),
      modules: [...buffcoreModules(product(flowsOnly)), flows],
    });
    // A marketing email waits for the business's postal address (C-063): these tests are about the
    // other checks, so it is saved. `checks.test.ts` is about the address itself.
    const saved = await t.server.inject({
      method: 'PUT',
      url: '/v1/ext/flows/postal-address',
      headers: actAs(member),
      payload: { address: '12 Test Street\nExampleville' },
    });
    expect(saved.statusCode, saved.body).toBe(200);
  });
  afterAll(async () => {
    await t?.close();
    await alone?.close();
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
  let n = 0;
  /** A made-up person; `said` is what they told us, e.g. { email: 'agreed' }. */
  const person = async (
    said: Partial<Record<'email' | 'text', 'agreed' | 'not-agreed' | 'stopped'>> = {},
    over: { phone?: string; zone?: string } = {},
  ) => {
    n += 1;
    const made = await call(t, 'POST', '/v1/ext/contacts/people', {
      name: `Person ${n}`,
      email: `person${n}@example.com`,
      ...over,
    });
    expect(made.statusCode, made.body).toBe(200);
    const id = (made.json() as { person: { id: string } }).person.id;
    for (const [channel, state] of Object.entries(said)) await answer(id, channel, state);
    return id;
  };
  const answer = async (id: string, channel: string, state: string, topic?: string) => {
    const done = await call(t, 'POST', `/v1/ext/contacts/people/${id}/consent`, {
      channel,
      state,
      source: 'owner',
      ...(topic ? { topic } : {}),
    });
    expect(done.statusCode, done.body).toBe(200);
  };
  const gate = async (message: object, people: string[], at = DAY, extra = {}) => {
    const res = await call(t, 'POST', '/v1/ext/flows/gate/check', { message, people, at }, extra);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as Answer;
  };
  const only = (out: Answer) => out.people[0] as Said;
  const rows = (ref: string) => t.app.orm.em.fork().find(GateDecisionEntity, { messageRef: ref });

  it('sends to someone who agreed, in the day, and says why of each check', async () => {
    const id = await person({ email: 'agreed' });
    const out = await gate(email({ ref: 'sends-1' }), [id]);
    expect(out).toMatchObject({
      kind: 'marketing',
      treatedAsMarketing: false,
      send: 1,
      skip: 0,
      hold: 0,
    });
    expect(only(out)).toMatchObject({
      person: id,
      result: 'send',
      check: 'cost',
      until: null,
      zone: { from: 'business' },
    });
    // Without Reach there is no balance to draw, so what it costs is said, and nothing is metered.
    expect(only(out).checks.map((one) => [one.check, one.result, one.reason])).toEqual([
      ['consent', 'send', 'consentAgreed'],
      ['fatigue', 'send', 'fatigueClear'],
      ['content', 'send', 'contentUnsubscribe'],
      ['spam', 'send', 'spamClear'],
      ['postal', 'send', 'postalSaved'],
      ['quiet-hours', 'send', 'quietClear'],
      ['cost', 'send', 'costNotMetered'],
    ]);
    expect(out.postalAddress).toBe('12 Test Street\nExampleville');
    expect(only(out).checks[0]?.text).toBe('They agreed to email.');
  });

  it('keeps every decision, so a send can say why it was or was not sent', async () => {
    const yes = await person({ email: 'agreed' });
    const no = await person({ email: 'not-agreed' });
    await gate(email({ ref: 'kept-1' }), [yes, no]);
    const kept = await rows('kept-1');
    expect(kept.map((row) => [row.contactId, row.checkName, row.result, row.reason])).toEqual(
      expect.arrayContaining([
        [yes, 'consent', 'send', 'consentAgreed'],
        [yes, 'fatigue', 'send', 'fatigueClear'],
        [yes, 'content', 'send', 'contentUnsubscribe'],
        [yes, 'spam', 'send', 'spamClear'],
        [yes, 'postal', 'send', 'postalSaved'],
        [yes, 'quiet-hours', 'send', 'quietClear'],
        [yes, 'cost', 'send', 'costNotMetered'],
        [no, 'consent', 'skip', 'consentNotAgreed'],
      ]),
    );
    // Someone skipped for consent is not checked on, so there is one row for them.
    expect(kept.filter((row) => row.contactId === no)).toHaveLength(1);
    expect(kept.find((row) => row.checkName === 'consent')?.detail).toEqual({ channel: 'email' });
    expect(kept.find((row) => row.checkName === 'quiet-hours')?.detail).toEqual({
      zone: 'America/New_York',
      from: 'business',
    });
    // Asking again is a new decision, not an edit.
    await gate(email({ ref: 'kept-1' }), [yes]);
    expect(await rows('kept-1')).toHaveLength(kept.length + 7);
  });

  describe('consent for the channel and topic', () => {
    it('skips anyone who has not said yes: no answer, no, or stop', async () => {
      const silent = await person();
      const no = await person({ email: 'not-agreed' });
      const stopped = await person({ email: 'stopped' });
      const out = await gate(email({ ref: 'skip-1' }), [silent, no, stopped]);
      expect(out).toMatchObject({ send: 0, skip: 3, hold: 0 });
      expect(out.people.map((one) => [one.result, one.check, one.reason])).toEqual([
        ['skip', 'consent', 'consentUnknown'],
        ['skip', 'consent', 'consentNotAgreed'],
        ['skip', 'consent', 'consentStopped'],
      ]);
      expect(out.people[0]?.text).toBe(
        'They have not said yes to email, and no answer is never a yes.',
      );
    });

    it('keeps email and texts apart, and a stop covers both', async () => {
      const emailOnly = await person({ email: 'agreed' });
      const both = await person({ email: 'agreed', text: 'agreed' });
      const stopped = await person({ email: 'agreed', text: 'agreed' });
      await answer(stopped, 'text', 'stopped');
      const texts = await gate(text({ ref: 'channel-1' }), [emailOnly, both, stopped]);
      expect(texts.people.map((one) => [one.result, one.checks[0]?.reason])).toEqual([
        ['skip', 'consentUnknown'],
        ['send', 'consentAgreed'],
        ['skip', 'consentStopped'],
      ]);
      // The stop on texts stops email too.
      const mail = await gate(email({ ref: 'channel-2' }), [stopped]);
      expect(only(mail)).toMatchObject({ result: 'skip', reason: 'consentStopped' });
      expect(only(mail).text).toBe(
        'They asked us to stop, so nothing goes to them on any channel.',
      );
    });

    it('asks for the topic too, when the message is about one', async () => {
      const agreed = await person({ email: 'agreed' });
      await answer(agreed, 'email', 'agreed', 'offers');
      const channelOnly = await person({ email: 'agreed' });
      const refused = await person({ email: 'agreed' });
      await answer(refused, 'email', 'not-agreed', 'offers');
      const out = await gate(email({ ref: 'topic-1', topic: 'offers' }), [
        agreed,
        channelOnly,
        refused,
      ]);
      expect(out.people.map((one) => [one.result, one.checks[0]?.reason])).toEqual([
        ['send', 'consentTopicAgreed'],
        ['skip', 'consentTopicUnknown'],
        ['skip', 'consentTopicNotAgreed'],
      ]);
      expect(out.people[0]?.checks[0]?.text).toBe('They agreed to offers by email.');
      expect(out.people[1]?.text).toBe(
        'They have not said yes to offers by email, or it is not one of your topics.',
      );
    });

    it('skips a topic that is not one of hers, and an ID nobody has', async () => {
      const id = await person({ email: 'agreed' });
      const wrong = await gate(email({ ref: 'topic-2', topic: 'not-a-topic' }), [id]);
      expect(only(wrong)).toMatchObject({ result: 'skip', reason: 'consentTopicUnknown' });
      const nobody = await gate(email({ ref: 'nobody-1' }), [NOBODY]);
      // Someone this workspace does not have is answered, but nothing is written about them: the ID may be another workspace's.
      expect(await rows('nobody-1')).toHaveLength(0);
      expect(only(nobody)).toMatchObject({
        result: 'skip',
        reason: 'consentNobody',
        zone: null,
        text: 'Nobody in your list has that ID.',
      });
    });
  });

  describe('quiet hours in the person’s own zone', () => {
    it('holds a late send for 8 am where each person is, and says where the zone came from', async () => {
      const business = await person({ email: 'agreed' });
      const file = await person({ email: 'agreed' }, { zone: 'Europe/Madrid' });
      const area = await person({ email: 'agreed' }, { phone: '+13105550114' });
      const out = await gate(email({ ref: 'quiet-1' }), [business, file, area], NIGHT);
      expect(out).toMatchObject({ send: 1, skip: 0, hold: 2 });
      // 11 pm in New York (the business's own zone), and 5 am in Madrid (from their file).
      expect(out.people[0]).toMatchObject({
        result: 'hold',
        check: 'quiet-hours',
        reason: 'quietOver',
        until: '2026-07-15T12:00:00.000Z',
        zone: { name: 'America/New_York', from: 'business' },
      });
      expect(out.people[1]).toMatchObject({
        result: 'hold',
        until: '2026-07-15T06:00:00.000Z',
        zone: { name: 'Europe/Madrid', from: 'file' },
      });
      // 8 pm in Los Angeles, from their phone's area code: not quiet.
      expect(out.people[2]).toMatchObject({
        result: 'send',
        until: null,
        zone: { name: 'America/Los_Angeles', from: 'area-code' },
      });
      expect(out.people[1]?.text).toBe(
        'It is between 9 PM and 8 AM where they are, so it waits for 8 AM. Their time zone came from their file or event.',
      );
    });

    it('never holds someone for the time who is skipped anyway', async () => {
      const stopped = await person({ email: 'stopped' });
      const out = await gate(email({ ref: 'quiet-2' }), [stopped], NIGHT);
      expect(only(out)).toMatchObject({ result: 'skip', until: null });
    });

    it('checks now when no time is given', async () => {
      const id = await person({ email: 'agreed' });
      const res = await call(t, 'POST', '/v1/ext/flows/gate/check', {
        message: email({ ref: 'now-1' }),
        people: [id],
      });
      expect(res.statusCode, res.body).toBe(200);
      expect((res.json() as Answer).send + (res.json() as Answer).hold).toBe(1);
    });
  });

  describe('the unsubscribe link and the STOP line', () => {
    it('holds an email without its link, until its sender adds it', async () => {
      const id = await person({ email: 'agreed' });
      const bare = await gate(email({ ref: 'link-1', unsubscribeLink: undefined }), [id]);
      expect(only(bare)).toMatchObject({
        result: 'hold',
        check: 'content',
        reason: 'contentNoUnsubscribe',
      });
      expect(only(bare).checks.map((one) => one.check)).toEqual(['consent', 'fatigue', 'content']);
      const elsewhere = await gate(email({ ref: 'link-2', body: 'No link in here.' }), [id]);
      expect(only(elsewhere).reason).toBe('contentNoUnsubscribe');
      const insecure = await gate(
        email({
          ref: 'link-3',
          unsubscribeLink: 'http://example.com/u/x',
          body: 'Bye http://example.com/u/x',
        }),
        [id],
      );
      expect(only(insecure).reason).toBe('contentNoUnsubscribe');
    });

    it('holds a text without its STOP line', async () => {
      const id = await person({ text: 'agreed' });
      const bare = await gate(text({ ref: 'stop-1', body: 'Sale today.' }), [id]);
      expect(only(bare)).toMatchObject({ result: 'hold', reason: 'contentNoStop' });
      expect((await gate(text({ ref: 'stop-2' }), [id])).send).toBe(1);
    });

    it('skips someone who agreed to nothing before it holds the message for its words', async () => {
      const silent = await person();
      const out = await gate(email({ ref: 'link-4', unsubscribeLink: undefined }), [silent]);
      expect(only(out)).toMatchObject({ result: 'skip', reason: 'consentUnknown' });
    });
  });

  describe('receipts, sign-in codes and password resets', () => {
    it('skip marketing consent, quiet hours and the unsubscribe link', async () => {
      const silent = await person();
      const no = await person({ email: 'not-agreed' });
      const out = await gate(receipt({ ref: 'tx-1' }), [silent, no], NIGHT);
      expect(out).toMatchObject({ kind: 'transactional', treatedAsMarketing: false, send: 2 });
      expect(only(out).checks.map((one) => [one.check, one.reason])).toEqual([
        ['consent', 'consentTransactional'],
        ['content', 'contentTransactional'],
        ['quiet-hours', 'quietTransactional'],
        ['cost', 'costNotMetered'],
      ]);
      // Not even a topic is asked of a sign-in code.
      const code = await gate(
        receipt({ ref: 'tx-2', contentType: 'login-code', topic: 'offers' }),
        [silent],
        NIGHT,
      );
      expect(only(code).result).toBe('send');
      expect(only(code).checks[0]?.reason).toBe('consentTransactional');
    });

    it('still go by email to someone who stopped, which ends marketing only, and the answer says so', async () => {
      const stopped = await person({ email: 'stopped' });
      for (const contentType of ['receipt', 'login-code', 'password-reset'] as const) {
        const out = await gate(receipt({ ref: `tx-3-${contentType}`, contentType }), [stopped]);
        expect(only(out).result, contentType).toBe('send');
        expect(only(out).checks[0]).toEqual({
          check: 'consent',
          result: 'send',
          reason: 'consentTransactionalAfterStop',
          text: 'They asked us to stop, which ends marketing. A receipt, sign-in code or password reset still goes to them.',
        });
      }
      // The same person is skipped for marketing, by the other rule.
      const marketing = await gate(email({ ref: 'tx-3-marketing' }), [stopped]);
      expect(only(marketing)).toMatchObject({ result: 'skip', reason: 'consentStopped' });
      // Marketing in disguise is marketing: the stop holds.
      const disguised = await gate(
        receipt({ ref: 'tx-3-disguised', contentType: 'offer', unsubscribeLink: LINK, body: LINK }),
        [stopped],
      );
      expect(only(disguised)).toMatchObject({ result: 'skip', reason: 'consentStopped' });
    });

    it('never go by text to someone who replied STOP, which stops every text', async () => {
      const stopped = await person({ text: 'agreed' });
      await answer(stopped, 'text', 'stopped');
      const out = await gate(receipt({ ref: 'tx-4', channel: 'text', body: 'Code 123456' }), [
        stopped,
      ]);
      expect(only(out)).toMatchObject({
        result: 'skip',
        check: 'consent',
        reason: 'consentStoppedText',
        text: 'They replied STOP, which stops every text, receipts and sign-in codes included.',
      });
      // Their STOP did not take their receipts by email.
      const mail = await gate(receipt({ ref: 'tx-5' }), [stopped]);
      expect(only(mail).checks[0]?.reason).toBe('consentTransactionalAfterStop');
    });

    it('are marketing, and checked as marketing, when they are about a newsletter or an offer', async () => {
      const silent = await person();
      const agreed = await person({ email: 'agreed' });
      const disguised = receipt({
        ref: 'tx-4',
        contentType: 'newsletter',
        body: `Big news. ${LINK}`,
        unsubscribeLink: LINK,
      });
      const out = await gate(disguised, [silent, agreed], NIGHT);
      expect(out).toMatchObject({ kind: 'marketing', treatedAsMarketing: true });
      expect(out.people[0]).toMatchObject({ result: 'skip', reason: 'consentUnknown' });
      // It has the words and consent, so quiet hours are what hold it, and the content row says why it was checked so.
      expect(out.people[1]?.checks.map((one) => one.reason)).toEqual([
        'consentAgreed',
        'fatigueClear',
        'contentDisguised',
        'spamClear',
        'postalSaved',
        'quietOver',
      ]);
      // Without an unsubscribe link, marketing in disguise is held like any other marketing.
      const bare = await gate({ ...disguised, ref: 'tx-5', unsubscribeLink: undefined }, [agreed]);
      expect(only(bare)).toMatchObject({ result: 'hold', reason: 'contentNoUnsubscribe' });
    });
  });

  it('holds everyone, and sends nothing unchecked, when contacts is not there', async () => {
    const res = await call(alone, 'POST', '/v1/ext/flows/gate/check', {
      message: email({ ref: 'alone-1' }),
      people: [NOBODY, '01928c6e-0000-7000-8000-00000000beef'],
      at: DAY,
    });
    expect(res.statusCode, res.body).toBe(200);
    const out = res.json() as Answer;
    expect(out).toMatchObject({ send: 0, skip: 0, hold: 2 });
    expect(out.people.map((one) => [one.result, one.check, one.reason])).toEqual([
      ['hold', 'consent', 'consentUnchecked'],
      ['hold', 'consent', 'consentUnchecked'],
    ]);
    // A receipt is held too: there is no one to say it is not a stop.
    const tx = await call(alone, 'POST', '/v1/ext/flows/gate/check', {
      message: receipt({ ref: 'alone-2' }),
      people: [NOBODY],
    });
    expect((tx.json() as Answer).hold).toBe(1);
    expect(await alone.app.orm.em.fork().count(GateDecisionEntity, { messageRef: 'alone-1' })).toBe(
      2,
    );
  });

  it('says why in the language of the call', async () => {
    const silent = await person();
    const out = await gate(email({ ref: 'es-1' }), [silent], DAY, { 'accept-language': 'es' });
    expect(only(out).text).toBe('No ha dicho que sí a los correos, y no responder nunca es un sí.');
  });

  it('refuses a check that names no one, or a kind of content it does not know', async () => {
    const none = await call(t, 'POST', '/v1/ext/flows/gate/check', {
      message: email(),
      people: [],
    });
    expect(none.statusCode).toBe(400);
    const odd = await call(t, 'POST', '/v1/ext/flows/gate/check', {
      message: email({ contentType: 'chain-letter' }),
      people: [NOBODY],
    });
    expect(odd.statusCode).toBe(400);
  });

  it('is not for machines or the AI, and not for someone who is not signed in', async () => {
    const res = await t.server.inject({
      method: 'POST',
      url: '/v1/ext/flows/gate/check',
      payload: { message: email(), people: [NOBODY] },
    });
    expect([401, 403]).toContain(res.statusCode);
  });

  it('exports its decisions with the account’s data, and deletes them with it', async () => {
    const id = await person({ email: 'agreed' });
    await gate(email({ ref: 'privacy-1' }), [id]);
    const em = t.app.orm.em.fork();
    const accountId = (await em.findOneOrFail(GateDecisionEntity, { messageRef: 'privacy-1' }))
      .accountId;
    const ctx = { em, app: t.app } as never;
    const out = await exportFlows(ctx, { accountId } as never);
    const files = out.json as unknown as {
      'flows/gate-decisions.json': { message: string; personId: string }[];
      'flows/postal-address.json': { address: string | null };
    };
    expect(
      files['flows/gate-decisions.json'].filter((row) => row.message === 'privacy-1'),
    ).toHaveLength(7);
    // The address is the business's, and goes out with its data too.
    expect(files['flows/postal-address.json']).toMatchObject({
      address: '12 Test Street\nExampleville',
    });
    await deleteFlows(ctx, { accountId } as never);
    await em.flush();
    expect(await em.count(GateDecisionEntity, { accountId })).toBe(0);
    expect(await em.count(PostalAddressEntity, { accountId })).toBe(0);
    // With no address saved the export says so.
    const empty = await exportFlows(ctx, { accountId } as never);
    expect(empty.json['flows/postal-address.json']).toEqual({ address: null });
    // Put it back for the tests after this one.
    await call(t, 'PUT', '/v1/ext/flows/postal-address', {
      address: '12 Test Street\nExampleville',
    });
  });

  it('has a migration that goes down and up again, and a table that holds everything the code writes', async () => {
    const em = t.app.orm.em.fork();
    const columns = async () =>
      (
        await em.execute<{ column_name: string }[]>(
          `select column_name from information_schema.columns where table_name = 'flows_gate_decision' order by column_name`,
        )
      ).map((row) => row.column_name);
    const before = await columns();
    expect(before).toEqual([
      'account_id',
      'at',
      'check_name',
      'contact_id',
      'detail',
      'id',
      'message_ref',
      'reason',
      'result',
    ]);
    const write = (check: string, result: string, reason: string) =>
      em.execute(
        `insert into flows_gate_decision (id, account_id, message_ref, contact_id, check_name, result, reason, detail, at)
         values (gen_random_uuid(), ?, 'round-trip', ?, ?, ?, ?, '{}', now())`,
        [NOBODY, NOBODY, check, result, reason],
      );
    // 0013 (C-096) is taken down first, so the steps below start from 0004's table; its own round trip is in
    // `daily.test.ts`.
    await em.execute(newWorkspaceLimit.down);
    // 0004 on its own: going back drops the address table and what the three new checks wrote, keeps
    // every other decision, and the table then refuses those checks and their reasons.
    const hasAddressTable = async () =>
      (
        await em.execute(
          `select 1 from information_schema.tables where table_name = 'flows_postal_address'`,
        )
      ).length === 1;
    expect(await hasAddressTable()).toBe(true);
    await write('fatigue', 'skip', 'fatigueAtLimit');
    await write('postal', 'hold', 'postalMissing');
    await write('cost', 'send', 'costSent');
    await write('consent', 'send', 'consentAgreed');
    await em.execute(postalAndChecks.down);
    expect(await hasAddressTable()).toBe(false);
    expect(
      await em.execute(`select reason from flows_gate_decision where message_ref = 'round-trip'`),
    ).toEqual([{ reason: 'consentAgreed' }]);
    await expect(write('spam', 'hold', 'spamFound')).rejects.toThrow();
    await expect(write('consent', 'send', 'postalSaved')).rejects.toThrow();
    await em.execute(postalAndChecks.up);
    expect(await hasAddressTable()).toBe(true);
    await em.execute(`delete from flows_gate_decision where message_ref = 'round-trip'`);
    await em.execute(postalAndChecks.down);
    // 0003 on its own: going back drops what the cost check wrote, keeps every other decision, and the
    // table then refuses a cost check and its reasons.
    await write('cost', 'send', 'costHeld');
    await write('consent', 'send', 'consentAgreed');
    await em.execute(costCheck.down);
    expect(
      await em.execute(`select reason from flows_gate_decision where message_ref = 'round-trip'`),
    ).toEqual([{ reason: 'consentAgreed' }]);
    expect(await em.execute(`select 1 from flows_gate_decision where check_name = 'cost'`)).toEqual(
      [],
    );
    await expect(write('cost', 'send', 'costHeld')).rejects.toThrow();
    await expect(write('consent', 'send', 'costHeld')).rejects.toThrow();
    await em.execute(costCheck.up);
    await em.execute(`delete from flows_gate_decision where message_ref = 'round-trip'`);
    // 0002 on its own (below 0003): going back keeps a decision, read as the plain stop it was, and the
    // table then refuses the two reasons it added.
    await em.execute(costCheck.down);
    await write('consent', 'send', 'consentTransactionalAfterStop');
    await em.execute(stopRules.down);
    expect(
      await em.execute(`select reason from flows_gate_decision where message_ref = 'round-trip'`),
    ).toEqual([{ reason: 'consentStopped' }]);
    await expect(write('consent', 'send', 'consentStoppedText')).rejects.toThrow();
    await em.execute(stopRules.up);
    await em.execute(`delete from flows_gate_decision where message_ref = 'round-trip'`);
    // All of them, all the way down and up again.
    await em.execute(stopRules.down);
    await em.execute(migration.down);
    expect(await columns()).toEqual([]);
    await em.execute(migration.up);
    await em.execute(stopRules.up);
    await em.execute(costCheck.up);
    await em.execute(postalAndChecks.up);
    await em.execute(newWorkspaceLimit.up);
    expect(await columns()).toEqual(before);

    // Every check, result and reason the code can write is one the table accepts, and nothing else is.
    for (const check of CHECKS) await write(check, 'send', 'consentAgreed');
    for (const result of RESULTS) await write('consent', result, 'consentAgreed');
    for (const reason of REASONS) await write('consent', 'send', reason);
    await expect(write('consent', 'send', 'made-up')).rejects.toThrow();
    await expect(write('made-up', 'send', 'consentAgreed')).rejects.toThrow();
    await expect(write('consent', 'made-up', 'consentAgreed')).rejects.toThrow();
    const written = await em.execute<{ n: number }[]>(
      `select count(*)::int as n from flows_gate_decision where message_ref = 'round-trip'`,
    );
    expect(written).toEqual([{ n: CHECKS.length + RESULTS.length + REASONS.length }]);
    await em.execute(`delete from flows_gate_decision where message_ref = 'round-trip'`);
  });
});

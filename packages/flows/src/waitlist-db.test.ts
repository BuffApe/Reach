// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  queuedJobs,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import contacts from 'contacts-extension';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { GateDecisionEntity } from './entity.ts';
import { FlowEntity, RunEntity } from './flow-entity.ts';
import waitlistNames from './migrations/0023-waitlist-names.ts';
import { SendPauseEntity } from './results-entity.ts';
import flows from './server.ts';
import { asTeammate, asWatcher, identity, seedStranger, seedTeam } from './test/members.ts';
import { takeNow } from './test/product-flows.ts';
import { delivery, messages, waitlistChannels } from './test/waitlist-channels.ts';
import { wallet, welcomeWallet } from './test/welcome-wallet.ts';
import { PAUSE_DEFAULT } from './update-vocabulary.ts';
import { WaitlistEntity, WaitlistEntryEntity } from './waitlist-entity.ts';
import { exportWaitlist, forgetWaitlist } from './waitlist-privacy.ts';
import { INVITE_MS } from './waitlist-rank.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: [],
  extensions: {
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    contacts: {
      package: 'contacts-extension',
      reads: ['contact'],
      hosts: ['connect.stripe.com', 'api.stripe.com'],
      places: ['api.stripe.com'],
    },
    reach: { package: 'reach-extension', reads: [], hosts: [] },
  },
});
const accountId = member.accountIds?.[0] as string;
const other = { ...member, id: randomUUID(), accountIds: [randomUUID()] };
const root = '/v1/ext/flows/waitlist';
const job = 'flows.waitlist_mail';
let app: TestApp;
let pub: string;

type Caller = typeof member | null;
const call = (
  method: 'GET' | 'POST',
  url: string,
  payload?: object,
  actor: Caller = member,
  language = 'en',
  remoteAddress?: string,
) =>
  app.server.inject({
    method,
    url,
    ...(payload ? { payload } : {}),
    ...(remoteAddress ? { remoteAddress } : {}),
    headers: { ...(actor ? actAs(actor) : {}), 'accept-language': language },
  });
async function ok(...args: Parameters<typeof call>) {
  const response = await call(...args);
  expect(response.statusCode, response.body).toBe(200);
  return response.json();
}
const visit = (key: string, action: 'confirm' | 'leave' | 'resend' | 'accept') =>
  ok('POST', `${pub}/visit`, { key, action }, null);
const signup = (email: string, fields = {}, language = 'en') =>
  ok('POST', pub, { email, ...fields }, null, language);
const mailTo = (address: string) => [...messages.values()].filter((mail) => mail.to === address);
const linkToken = (email: string, param: string) => {
  const links =
    mailTo(email)
      .at(-1)
      ?.body.match(/https:\/\/\S+/g) ?? [];
  const token = links.map((link) => new URL(link).searchParams.get(param)).find(Boolean);
  expect(token).toBeTruthy();
  return token as string;
};
const drain = () => drainJobs(app.app);
async function readyAgain() {
  await app.app.orm.em
    .fork()
    .execute('update buffcore_jobs set run_at = now() where name = ?', [job]);
  await drain();
}

beforeAll(async () => {
  app = await createProductTestApp(
    {
      product,
      modules: [
        ...buffcoreModules(product, { identity }),
        contacts,
        waitlistChannels,
        welcomeWallet,
        flows,
      ],
    },
    { env: { APE_AI_MODE: 'fixture' } },
  );
  app.app.env.APE_APP_URL = 'https://app.example.test';
  await seedTeam(app);
  await seedStranger(app, other);
});

afterAll(() => app?.close());

beforeEach(async () => {
  const em = app.app.orm.em.fork();
  await em.execute('delete from buffcore_jobs where name = ?', [job]);
  await em.nativeDelete(WaitlistEntryEntity, {});
  await em.nativeDelete(WaitlistEntity, {});
  await em.nativeDelete(GateDecisionEntity, {});
  await em.nativeDelete(SendPauseEntity, {});
  messages.clear();
  Object.assign(delivery, { ready: true, refused: '' });
  wallet.cents = 200;
  expect((await ok('GET', root)).state).toBe('ready');
  await ok('POST', `${root}/reward`, { reward: 'Early access for three months' });
  await ok('POST', `${root}/state`, { open: true, moveByFriends: true, capAt250: false });
  const list = await ok('GET', root);
  pub = `/v1/ext/flows${new URL(list.url).pathname}`;
});

it('confirms only through the mailed key, resends once in Spanish and protects account boundaries', async () => {
  expect((await call('GET', root, undefined, null)).statusCode).toBe(401);
  expect((await ok('GET', pub, undefined, null)).state).toBe('open');
  expect((await ok('GET', root, undefined, other)).state).toBe('ready');
  expect((await ok('GET', root, undefined, asTeammate)).reward).toBe(
    'Early access for three months',
  );
  const state = { open: false, moveByFriends: true, capAt250: false };
  await ok('POST', `${root}/state`, state, asTeammate);
  expect((await ok('GET', pub, undefined, null)).state).toBe('closed');
  await ok('POST', `${root}/state`, { ...state, open: true }, asTeammate);
  expect((await ok('GET', pub, undefined, null)).state).toBe('open');
  for (const [path, input, right, refused] of [
    ['state', state, 'flows.set_waitlist', [asWatcher]],
    ['reward', { reward: 'Other' }, 'flows.save_waitlist_reward', [asTeammate, asWatcher]],
    [
      'invite',
      { count: 1, lineVersion: 'a'.repeat(64) },
      'flows.invite_waitlist',
      [asTeammate, asWatcher],
    ],
  ] as const) {
    for (const actor of refused) {
      const response = await call('POST', `${root}/${path}`, input, actor);
      expect(response.statusCode, response.body).toBe(403);
      expect(response.json().details.right).toBe(right);
    }
  }
  const invalid = await call('POST', pub, { email: 'oops' }, null, 'es');
  expect(invalid.statusCode).toBe(400);
  expect(invalid.json().details.issues[0].path).toContain('email');
  expect(invalid.json().message).not.toBe(
    (await call('POST', pub, { email: 'oops' }, null, 'en')).json().message,
  );
  const email = 'pending@example.test';
  await signup('bot@example.test', { company: 'Bot' });
  const { receipt } = await signup(email, {}, 'es');
  await signup(email.toUpperCase());
  expect(await ok('GET', root)).toMatchObject({ pending: 1, confirmed: 0 });
  expect(await ok('GET', `/v1/ext/contacts/find?email=${email}`)).toMatchObject({ id: null });
  await drain();
  expect(mailTo(email)).toHaveLength(1);
  expect(mailTo(email)[0]?.subject).toBe('Confirma tu puesto en la lista');
  await visit(receipt, 'resend');
  await visit(receipt, 'resend');
  await drain();
  expect(mailTo(email)).toHaveLength(2);
  expect(messages.size).toBe(2);
  const key = linkToken(email, 'key');
  expect((await ok('GET', `${pub}?key=${key}`, undefined, null)).state).toBe('confirm');
  expect((await ok('GET', root)).confirmed).toBe(0);
  expect(await visit(key, 'confirm')).toMatchObject({
    state: 'confirmed',
    position: { place: 1, friends: 0 },
  });
  expect(await visit(key, 'confirm')).toMatchObject({ state: 'already' });
  expect(await ok('GET', `${pub}?key=${key}&again=1`, undefined, null)).toMatchObject({
    state: 'already',
    position: { place: 1 },
  });
  const used = await app.app.orm.em
    .fork()
    .count(GateDecisionEntity, { accountId, reason: 'costTaken' });
  expect(used).toBe(2);
  expect((await ok('GET', root)).confirmed).toBe(1);
});

it('preserves rank through closing and holds confirmation and invite mail for a pause and money', async () => {
  wallet.cents = 0;
  await signup('first@example.test');
  await drain();
  expect(messages.size).toBe(0);
  expect((await queuedJobs(app.app, job)).map((row) => row.state)).toEqual(['waiting']);
  expect(await ok('GET', root)).toMatchObject({ confirmationsWaiting: 1, balanceCents: 0 });
  wallet.cents = 200;
  await readyAgain();
  const first = await visit(linkToken('first@example.test', 'key'), 'confirm');
  const ref = new URL(first.position.url).searchParams.get('ref');
  await signup('friend@example.test', { ref });
  const em = app.app.orm.em.fork();
  const pause = em.create(SendPauseEntity, {
    accountId,
    ...PAUSE_DEFAULT,
    pausedAt: new Date(),
    pausedBy: null,
    reason: null,
    resumedFor: null,
    resumedAt: null,
  });
  await em.flush();
  await drain();
  expect(messages.size).toBe(1);
  const snapshot = await ok('GET', root);
  const blocked = await call(
    'POST',
    `${root}/invite`,
    { count: 1, lineVersion: snapshot.lineVersion },
    member,
    'es',
  );
  expect(blocked.statusCode).toBe(409);
  expect(blocked.json().message).toContain('en pausa');
  em.remove(pause);
  await em.flush();
  await readyAgain();
  const secondKey = linkToken('friend@example.test', 'key');
  await visit(secondKey, 'confirm');
  const ready = await ok('GET', root);
  expect(ready.top[0]).toMatchObject({ email: 'first@example.test', friends: 1, place: 1 });
  await ok('POST', `${root}/state`, { open: false, moveByFriends: true, capAt250: false });
  expect((await signup('closed@example.test')).state).toBe('closed');
  expect((await ok('GET', `${pub}?key=${secondKey}`, undefined, null)).position.place).toBe(2);
  await ok('POST', `${root}/state`, { open: true, moveByFriends: true, capAt250: false });
  const input = { count: 1, lineVersion: ready.lineVersion };
  await ok('POST', `${root}/invite`, input);
  wallet.cents = 0;
  await drain();
  expect(messages.size).toBe(2);
  expect((await ok('GET', root)).sendingInvites).toBe(true);
  wallet.cents = 200;
  await readyAgain();
  expect(mailTo('first@example.test')).toHaveLength(2);
  expect((await call('POST', `${root}/invite`, input)).statusCode).toBe(409);
  const invite = linkToken('first@example.test', 'invite');
  expect(await ok('GET', `${pub}?invite=${invite}`, undefined, null)).toMatchObject({
    state: 'invite',
  });
  expect(await visit(invite, 'accept')).toMatchObject({ state: 'accepted' });
  expect(await visit(invite, 'accept')).toMatchObject({ state: 'accepted' });
  const row = await app.app.orm.em
    .fork()
    .findOneOrFail(WaitlistEntryEntity, { inviteToken: invite });
  expect(row.contactId).toEqual(expect.any(String));
  const ctx = app.app.ctx({ actor: member });
  const data = await exportWaitlist(ctx, accountId);
  expect(data?.entries.find((entry) => entry.email === row.email)).toMatchObject({
    place: 1,
    friends: 1,
  });
  expect(JSON.stringify(data)).not.toContain(invite);
  await ctx.em.transactional(async (em) => {
    expect(await forgetWaitlist({ ...ctx, em }, accountId, row.contactId as string)).toBe(1);
  });
  expect((await ok('GET', root)).confirmed).toBe(1);
});

it('holds confirmations until the line is ready and retries a partly sent batch without duplicates', async () => {
  const first = 'earliest@example.test';
  const next = 'next@example.test';
  delivery.ready = false;
  await signup(first);
  await signup(next);
  await drain();
  expect(messages.size).toBe(0);
  expect(await ok('GET', root)).toMatchObject({ line: null, confirmationsWaiting: 2 });
  delivery.ready = true;
  await readyAgain();
  await visit(linkToken(first, 'key'), 'confirm');
  await visit(linkToken(next, 'key'), 'confirm');
  const list = await ok('GET', root);
  await ok('POST', `${root}/invite`, { count: 2, lineVersion: list.lineVersion });
  delivery.refused = next;
  await drain();
  expect(mailTo(first)).toHaveLength(2);
  expect(mailTo(next)).toHaveLength(1);
  expect((await ok('GET', root)).sendingInvites).toBe(true);
  delivery.refused = '';
  await readyAgain();
  expect(mailTo(first)).toHaveLength(2);
  expect(mailTo(next)).toHaveLength(2);
  expect(await ok('GET', root)).toMatchObject({ state: 'off', lastInvite: { count: 2 } });
});

it('keeps old reward promises, expires invites and honors leaving', async () => {
  const email = 'waiter@example.test';
  await signup(email);
  const warning = await ok('POST', `${root}/reward`, { reward: 'A seat in the beta' });
  expect(warning).toMatchObject({ changed: false, count: 1 });
  expect(
    (await ok('POST', `${root}/reward`, { reward: 'A seat in the beta', version: warning.version }))
      .changed,
  ).toBe(true);
  await drain();
  const confirmed = await visit(linkToken(email, 'key'), 'confirm');
  const list = await ok('GET', root);
  expect(list.promises).toEqual([{ reward: 'Early access for three months', count: 1 }]);
  await ok('POST', `${root}/invite`, { count: 1, lineVersion: list.lineVersion });
  await drain();
  expect(await ok('GET', root)).toMatchObject({ state: 'off', lastInvite: { count: 1 } });
  const token = linkToken(email, 'invite');
  const em = app.app.orm.em.fork();
  await em.nativeUpdate(
    WaitlistEntryEntity,
    { inviteToken: token },
    { invitedAt: new Date(Date.now() - INVITE_MS - 1) },
  );
  expect(await ok('GET', `${pub}?invite=${token}`, undefined, null)).toMatchObject({
    state: 'expired',
  });
  expect(await visit(token, 'accept')).toMatchObject({ state: 'expired' });
  const leave = linkToken(email, 'leave');
  expect(await ok('GET', `${pub}?leave=${leave}`, undefined, null)).toMatchObject({
    state: 'leave',
    position: { place: 1 },
  });
  expect((await ok('GET', root)).confirmed).toBe(1);
  expect(await visit(leave, 'leave')).toMatchObject({ state: 'left' });
  const ref = new URL(confirmed.position.url).searchParams.get('ref');
  expect((await ok('GET', `${pub}?ref=${ref}`, undefined, null)).state).toBe('closed');
  expect((await ok('GET', root)).confirmed).toBe(0);
});

it('welcomes each person who confirms by first name, once turned on, and says whom it welcomed (C-136)', async () => {
  const before = await ok('GET', root);
  expect(before.welcome).toBeNull();
  expect(before.welcomeEmail.subject).toBe('You’re on the list, {first name}');
  expect((await ok('GET', pub, undefined, null)).welcomes).toBe(false);
  const refused = await call('POST', `${root}/welcome`, {}, asWatcher);
  expect(refused.statusCode).toBe(403);
  expect(refused.json().details.right).toBe('flows.turn_on_waitlist_welcome');
  const { flow } = await ok('POST', `${root}/welcome`, {}, asTeammate);
  // Once: turning it on again is the same flow.
  expect((await ok('POST', `${root}/welcome`, {})).flow).toBe(flow);
  expect((await ok('GET', root)).welcome).toEqual({ flow, on: true, sent: 0, last: null });
  expect((await ok('GET', pub, undefined, null)).welcomes).toBe(true);
  const email = 'priya@example.test';
  await signup(email, { firstName: '  Priya ' });
  await drain();
  expect(mailTo(email)[0]?.body).toContain('Hi Priya,');
  // Nobody is a person, and nothing starts, before they confirm.
  expect(await ok('GET', `/v1/ext/contacts/find?email=${email}`)).toMatchObject({ id: null });
  await visit(linkToken(email, 'key'), 'confirm');
  await takeNow(app.app);
  const welcome = mailTo(email).at(-1);
  expect(welcome?.subject).toBe('You’re on the list, Priya');
  expect((await ok('GET', root)).welcome).toEqual({
    flow,
    on: true,
    sent: 1,
    last: { name: 'Priya', place: 1 },
  });
  const em = app.app.orm.em.fork();
  const run = await em.findOneOrFail(RunEntity, { flowId: flow });
  expect(run).toMatchObject({ state: 'done', data: { position: 1 } });
  // Every variable filled: her business from the waitlist until Reach has read her site.
  expect(welcome?.body).toContain((await ok('GET', root)).business);
  expect(welcome?.body).not.toMatch(/[{}]/);
  // Off again for the tests after this one: the page's words say so.
  await em.nativeUpdate(FlowEntity, { id: flow }, { state: 'paused' });
  expect((await ok('GET', root)).welcome).toMatchObject({ on: false });
  expect((await ok('GET', pub, undefined, null)).welcomes).toBe(false);
});

it('has a migration for first names that goes down and up again, keeping every place (C-136)', async () => {
  await signup('named@example.test', { firstName: 'Noor' });
  const em = app.app.orm.em.fork();
  const columns = async () =>
    (
      await em.execute<{ column_name: string }[]>(
        `select column_name from information_schema.columns
         where table_name = 'flows_waitlist_entry' and column_name in ('first_name', 'person_id')
         order by column_name`,
      )
    ).map((row) => row.column_name);
  expect(await columns()).toEqual(['first_name', 'person_id']);
  await em.execute(waitlistNames.down);
  expect(await columns()).toEqual([]);
  expect(await em.execute('select count(*)::int as n from flows_waitlist_entry')).toEqual([
    { n: 1 },
  ]);
  await em.execute(waitlistNames.up);
  expect(await columns()).toEqual(['first_name', 'person_id']);
  // A place kept through it reads as having given no name.
  expect(await em.execute('select first_name, person_id from flows_waitlist_entry')).toEqual([
    { first_name: '', person_id: null },
  ]);
});

it('uses BuffCore’s per-client-address limit, records each abuse reason and closes at 250', async () => {
  const forwarded = '198.51.100.77';
  for (let i = 0; i < 8; i += 1) {
    expect(
      (
        await call(
          'POST',
          pub,
          { email: 'target@example.test', company: 'bot' },
          null,
          'en',
          forwarded,
        )
      ).statusCode,
    ).toBe(200);
  }
  expect(
    (
      await call(
        'POST',
        pub,
        { email: 'target@example.test', company: 'bot' },
        null,
        'en',
        forwarded,
      )
    ).statusCode,
  ).toBe(429);
  const device = randomUUID();
  for (let i = 0; i < 16; i += 1) {
    await signup(`cohort-${i}@example.test`, i < 4 ? { device } : {});
  }
  await signup('throwaway@mailinator.com');
  const em = app.app.orm.em.fork();
  const notes = await em.find(WaitlistEntryEntity, { reason: { $ne: null } });
  expect(notes.map(({ reason }) => reason).sort()).toEqual(['burst', 'device', 'throwaway']);
  const seed = notes[0];
  if (!seed) throw new Error('Expected an abuse fixture');
  const { id: _id, ...fields } = seed;
  for (let i = 1; i < 250; i += 1) {
    em.create(WaitlistEntryEntity, {
      ...fields,
      email: `seed-${i}@example.test`,
      position: i,
      reason: null,
      mailPending: false,
      referral: randomUUID(),
      receipt: randomUUID(),
      confirmation: randomUUID(),
      confirmedAt: new Date(),
    });
  }
  await em.flush();
  await ok('POST', `${root}/state`, { open: false, moveByFriends: true, capAt250: false });
  await ok('POST', `${root}/state`, { open: true, moveByFriends: true, capAt250: true });
  const entries = await em.find(
    WaitlistEntryEntity,
    { accountId, confirmedAt: null },
    { limit: 2 },
  );
  const results = await Promise.all(entries.map((entry) => visit(entry.confirmation, 'confirm')));
  expect(results.map((result) => result.state).sort()).toEqual(['confirmed', 'full']);
  expect((await ok('GET', pub, undefined, null)).state).toBe('full');
  expect(await signup('after-cap@example.test')).toEqual({ receipt: null, state: 'full' });
  expect((await ok('GET', root)).milestone).toMatchObject({ passed: 250 });
});

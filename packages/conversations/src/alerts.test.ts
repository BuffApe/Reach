// @vitest-environment node
// Team push alerts (C-024), against a real `channels` and BuffCore's push: what each member chose,
// what buzzes by itself (mail to someone's own address, a handover), the team asked by key, quiet
// hours, and that a push never carries a word anyone wrote. Made-up people and a fake push service.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { User } from '@buffcore/modules/identity';
import { fakePushes } from '@buffcore/modules/push';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  MINIMAL,
  member,
  owner as operator,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import channels from '../../channels/src/server.ts';
import { AlertPreferenceEntity } from './alert-entity.ts';
import { deleteConversations, exportConversations } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'push'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    conversations: {
      package: 'conversations-extension',
      reads: ['content', 'contact'],
      hosts: [],
    },
  },
});

const SAM = '01928c6e-0000-7000-8000-0000000000b1';
const WES = '01928c6e-0000-7000-8000-0000000000b3';
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';
const WORDS = 'My card was charged twice, please refund me';

describe('team push alerts', () => {
  let t: TestApp;
  /** Sam's own address, and the team's shared one. */
  let sams: string;
  let hello: string;

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), channels, extension],
      settings: { channels: { footer: null } },
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
    const domain = (
      await call('POST', '/v1/ext/channels/domains', member, { name: 'shop.example' })
    ).json().domain.id as string;
    await call('POST', `/v1/ext/channels/domains/${domain}/check`, member, {});
    sams = await address(domain, 'sam', as(SAM), true);
    hello = await address(domain, 'hello', member, false);
    // Each phone has registered once, as the app does after the person allows notifications.
    for (const [who, token] of [
      [member, 'token-owner-0001'],
      [as(SAM), 'token-sam-0001'],
      [as(WES), 'token-wes-0001'],
    ] as const) {
      const made = await call('POST', '/v1/push/tokens', who, { kind: 'fcm', token });
      expect(made.statusCode, made.body).toBe(200);
    }
  });
  afterAll(async () => t?.close());

  const call = (
    method: 'GET' | 'POST' | 'PUT' | 'PATCH',
    url: string,
    who: object = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  async function address(domain: string, name: string, who: object, own: boolean) {
    const made = await call('POST', `/v1/ext/channels/domains/${domain}/addresses`, who, {
      name,
      purpose: 'founder',
      own,
    });
    expect(made.statusCode, made.body).toBe(200);
    return made.json().line.id as string;
  }
  let arrivals = 0;
  /** Something comes in on a line, as the inbound mail does: a new message, from a new address. */
  const arrive = (lineId: string, extra: object = {}) =>
    call('POST', `${base}/open`, member, {
      lineId,
      peer: `buyer${++arrivals}@example.com`,
      body: WORDS,
      reference: `ref-${arrivals}`,
      ...extra,
    });
  /** The pushes that were sent since last asked, oldest first, after the worker has run. */
  const sent = async () => {
    await drainJobs(t.app);
    const pushes = fakePushes(t.app).map((push) => push);
    fakePushes(t.app).length = 0;
    return pushes;
  };
  const settings = (who: object = member) => call('GET', `${base}/alert-settings`, who);
  const change = (who: object, payload: object) =>
    call('PUT', `${base}/alert-settings`, who, payload);
  const on = async (who: object) =>
    Object.fromEntries(
      (await settings(who)).json().kinds.map((k: { id: string; on: boolean }) => [k.id, k.on]),
    );

  it('starts with every alert on, and each member changes only their own', async () => {
    const start = (await settings()).json();
    expect(start.none).toBe(false);
    expect(start.kinds.map((k: { id: string }) => k.id)).toEqual([
      'mine',
      'mention',
      'reminder',
      'handed',
      'paused',
      'milestone',
    ]);
    expect(start.kinds.every((k: { on: boolean }) => k.on)).toBe(true);

    const mine = await change(member, { kinds: [{ id: 'milestone', on: false }] });
    expect(mine.statusCode, mine.body).toBe(200);
    expect(mine.json().kinds.find((k: { id: string }) => k.id === 'milestone').on).toBe(false);
    // Sam has his own: his milestone is still on.
    expect((await on(as(SAM))).milestone).toBe(true);
    expect((await on(member)).milestone).toBe(false);

    // Only what is sent changes: turning all off keeps each kind's own choice for later.
    const none = await change(member, { none: true });
    expect(none.json().none).toBe(true);
    expect((await on(member)).milestone).toBe(false);
    expect((await on(member)).mine).toBe(true);
    await change(member, { none: false, kinds: [{ id: 'milestone', on: true }] });
    expect((await settings()).json()).toMatchObject({ none: false });
    expect((await on(member)).milestone).toBe(true);
    // Saving the same thing twice is the same answer, not a second row.
    await change(member, { kinds: [{ id: 'milestone', on: true }] });
    expect(
      await t.app.orm.em
        .fork()
        .count(AlertPreferenceEntity, { memberId: member.id, kind: 'milestone' }),
    ).toBe(1);
  });

  it('a watcher changes their own settings, and a stranger has none', async () => {
    const watcher = as(WES);
    const made = await change(watcher, { kinds: [{ id: 'mine', on: false }] });
    expect(made.statusCode, made.body).toBe(200);
    expect((await on(watcher)).mine).toBe(false);
    expect((await on(member)).mine).toBe(true);
    await change(watcher, { kinds: [{ id: 'mine', on: true }] });
    // Someone with no workspace here is refused, and an unknown kind is not a kind.
    expect(
      (
        await call('GET', `${base}/alert-settings`, {
          ...member,
          id: '01928c6e-0000-7000-8000-00000000dead',
        })
      ).statusCode,
    ).toBe(403);
    expect((await change(member, { kinds: [{ id: 'nonsense', on: false }] })).statusCode).toBe(400);
  });

  it('mail to someone’s own address buzzes them, and says nothing of what was written', async () => {
    await sent();
    const opened = await arrive(sams);
    expect(opened.statusCode, opened.body).toBe(200);
    const pushes = await sent();
    expect(pushes).toHaveLength(1);
    const [push] = pushes;
    expect(push?.to).toEqual({ kind: 'member', id: SAM });
    expect(push?.title).toBe('New mail for you');
    expect(push?.link).toBe(`/inbox/${opened.json().thread.id}`);
    // A lock screen shows a push: it holds no word of the message, the sender or the subject.
    const everything = JSON.stringify(push);
    expect(everything).not.toContain('refund');
    expect(everything).not.toContain('buyer');
  });

  it('the same message twice, a shared address and mail going out buzz nobody', async () => {
    await sent();
    const first = await arrive(sams, { reference: 'once' });
    await sent();
    await call('POST', `${base}/open`, member, {
      lineId: sams,
      peer: first.json().thread.peer,
      body: WORDS,
      reference: 'once',
    });
    expect(await sent()).toEqual([]);
    expect((await arrive(hello)).statusCode).toBe(200);
    expect(await arrive(sams, { direction: 'out' })).toBeTruthy();
    expect(await sent()).toEqual([]);
  });

  it('a kind they turned off, or every alert off, buzzes nobody; back on, it buzzes again', async () => {
    await sent();
    await change(as(SAM), { kinds: [{ id: 'mine', on: false }] });
    await arrive(sams);
    expect(await sent()).toEqual([]);
    await change(as(SAM), { kinds: [{ id: 'mine', on: true }], none: true });
    await arrive(sams);
    expect(await sent()).toEqual([]);
    await change(as(SAM), { none: false });
    await arrive(sams);
    expect(await sent()).toHaveLength(1);
  });

  it('a conversation handed to someone buzzes them, and one they take themselves does not', async () => {
    await sent();
    const thread = (await arrive(hello)).json().thread.id as string;
    await sent();
    const handed = await call('POST', `${base}/threads/${thread}/assign`, member, {
      memberId: SAM,
    });
    expect(handed.statusCode, handed.body).toBe(200);
    const pushes = await sent();
    expect(pushes.map((push) => [push.to.id, push.title])).toEqual([
      [SAM, 'A conversation is yours now'],
    ]);
    expect(pushes[0]?.link).toBe(`/inbox/${thread}`);
    // "I'm on it": the owner takes it back and hands it to themselves; nobody is told.
    await call('POST', `${base}/threads/${thread}/assign`, member, { memberId: member.id });
    expect(await sent()).toEqual([]);
    // Letting go of it (no member) tells nobody either.
    await call('POST', `${base}/threads/${thread}/assign`, member, { memberId: null });
    expect(await sent()).toEqual([]);
    // Sam's own handover alert, turned off.
    await change(as(SAM), { kinds: [{ id: 'handed', on: false }] });
    await call('POST', `${base}/threads/${thread}/assign`, member, { memberId: SAM });
    expect(await sent()).toEqual([]);
    await change(as(SAM), { kinds: [{ id: 'handed', on: true }] });
  });

  it('is told in the member’s own language', async () => {
    await t.app.orm.em.fork().nativeUpdate(User, { id: SAM }, { locale: 'es' });
    await sent();
    await arrive(sams);
    const [push] = await sent();
    expect(push?.title).toBe('Correo nuevo para ti');
    await t.app.orm.em.fork().nativeUpdate(User, { id: SAM }, { locale: 'en' });
  });

  describe('asked by key (conversations.alert)', () => {
    const alert = (who: object, payload: object) => call('POST', `${base}/alert`, who, payload);

    it('tells the team, never a watcher, once for each reference', async () => {
      await sent();
      const made = await alert(as(SAM), {
        ref: 'flow-run-1-2',
        text: 'A beta user finished setup.',
      });
      expect(made.statusCode, made.body).toBe(200);
      expect(made.json()).toEqual({ ok: true, told: 2 });
      const pushes = await sent();
      expect(pushes.map((push) => push.to.id).sort()).toEqual([member.id, SAM].sort());
      expect(pushes.every((push) => push.title === 'A milestone')).toBe(true);
      // Their own words are theirs: a push never carries them.
      expect(JSON.stringify(pushes)).not.toContain('beta user');
      // A flow that tries again does not buzz twice.
      expect((await alert(as(SAM), { ref: 'flow-run-1-2' })).json()).toEqual({ ok: true, told: 0 });
      expect(await sent()).toEqual([]);
    });

    it('names a kind and one member, and opens the person it is about', async () => {
      await sent();
      const person = '01928c6e-0000-7000-8000-0000000000c1';
      const made = await alert(member, {
        ref: 'reminder-1',
        kind: 'reminder',
        memberId: SAM,
        personId: person,
      });
      expect(made.json()).toEqual({ ok: true, told: 1 });
      const [push] = await sent();
      expect(push).toMatchObject({ to: { id: SAM }, title: 'A reminder came due' });
      expect(push?.link).toBe(`/people/${person}`);
      // Someone who is not a member of this workspace is never buzzed.
      const stranger = await alert(member, {
        ref: 'reminder-2',
        memberId: '01928c6e-0000-7000-8000-00000000dead',
      });
      expect(stranger.json()).toEqual({ ok: true, told: 0 });
    });

    it('a member who turned that kind off is not buzzed, and a watcher may not ask', async () => {
      await sent();
      await change(as(SAM), { kinds: [{ id: 'paused', on: false }] });
      const made = await alert(member, { ref: 'pause-1', kind: 'paused' });
      expect(made.json().told).toBe(1);
      expect((await sent()).map((push) => push.to.id)).toEqual([member.id]);
      await change(as(SAM), { kinds: [{ id: 'paused', on: true }] });
      expect((await alert(as(WES), { ref: 'pause-2', kind: 'paused' })).statusCode).toBe(403);
    });
  });

  // C-130: Reach's team paused the workspace's sending. A staff call about one workspace tells its owners, in Reach's
  // words and with where to go, never why and never a name; it is for Reach's Owner operators alone.
  describe("when Reach's team pauses a workspace (conversations.alert_paused_by_reach)", () => {
    const ACCOUNT = MINIMAL.account.id;
    const told = (who: object, payload: object) =>
      call('POST', `${base}/admin/alert-paused-by-reach`, who, payload);
    const support = { ...operator, id: SAM, roles: ['support'] } as typeof operator;

    it('tells the owners, not the team, in Reach’s words and with no “see why”, once for a reference', async () => {
      await sent();
      const made = await told(operator, { accountId: ACCOUNT, ref: 'reach-pause:1' });
      expect(made.statusCode, made.body).toBe(200);
      expect(made.json()).toEqual({ ok: true, told: 1 });
      const pushes = await sent();
      expect(pushes.map((push) => push.to.id)).toEqual([member.id]);
      expect(pushes[0]).toMatchObject({
        title: 'Reach’s team paused your sending',
        body: 'Open Reach to write to us.',
        link: '/',
      });
      expect(JSON.stringify(pushes)).not.toMatch(/see why/i);
      // Asked again with the same reference, it buzzes nobody.
      expect((await told(operator, { accountId: ACCOUNT, ref: 'reach-pause:1' })).json()).toEqual({
        ok: true,
        told: 0,
      });
      expect(await sent()).toEqual([]);
    });

    it('is the sending-pause alert, so an owner who turned it off, or every alert, is not buzzed', async () => {
      await sent();
      await change(member, { kinds: [{ id: 'paused', on: false }] });
      expect((await told(operator, { accountId: ACCOUNT, ref: 'reach-pause:2' })).json().told).toBe(
        0,
      );
      await change(member, { kinds: [{ id: 'paused', on: true }] });
      await change(member, { none: true });
      expect((await told(operator, { accountId: ACCOUNT, ref: 'reach-pause:3' })).json().told).toBe(
        0,
      );
      await change(member, { none: false });
      expect(await sent()).toEqual([]);
    });

    it('is told in the owner’s own language', async () => {
      await t.app.orm.em.fork().nativeUpdate(User, { id: member.id }, { locale: 'es' });
      await sent();
      await told(operator, { accountId: ACCOUNT, ref: 'reach-pause:4' });
      const [push] = await sent();
      expect(push).toMatchObject({
        title: 'El equipo de Reach pausó tu envío',
        body: 'Abre Reach para escribirnos.',
      });
      await t.app.orm.em.fork().nativeUpdate(User, { id: member.id }, { locale: 'en' });
    });

    it('refuses a workspace’s own member, even its owner, and Support: only an Owner operator asks', async () => {
      for (const who of [member, as(SAM), support]) {
        expect((await told(who, { accountId: ACCOUNT, ref: 'reach-pause:5' })).statusCode).toBe(
          403,
        );
      }
      expect(await sent()).toEqual([]);
    });

    it('buzzes nobody for a workspace that is not there', async () => {
      const made = await told(operator, {
        accountId: '01928c6e-0000-7000-8000-00000000dead',
        ref: 'reach-pause:6',
      });
      expect(made.json()).toEqual({ ok: true, told: 0 });
    });
  });

  it('holds a push for their quiet hours, which are BuffCore’s, until they end', async () => {
    await sent();
    // Quiet all day, in UTC.
    const quiet = await call('PUT', '/v1/notifications/settings', as(SAM), {
      off: {},
      quietHours: { from: '00:00', to: '23:59', timeZone: 'UTC' },
    });
    expect(quiet.statusCode, quiet.body).toBe(200);
    await arrive(sams);
    expect(await sent()).toEqual([]);
    await call('PUT', '/v1/notifications/settings', as(SAM), { off: {}, quietHours: null });
  });

  it('is part of the account’s data: exported with it, deleted with it', async () => {
    const people = { accountId: MINIMAL.account.id, userIds: [member.id], subjects: {} };
    await change(as(SAM), { kinds: [{ id: 'mention', on: false }] });
    const exported = await exportConversations(t.app.ctx(), people);
    expect(exported.json['conversations/alert-preferences.json']).toContainEqual({
      memberId: SAM,
      kind: 'mention',
      on: false,
    });
    await deleteConversations(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect(
      await t.app.orm.em.fork().count(AlertPreferenceEntity, { accountId: MINIMAL.account.id }),
    ).toBe(0);
  });
});

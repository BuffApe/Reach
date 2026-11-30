// @vitest-environment node
// "Remind me if no reply" (C-116), against a real `contacts`, `channels` and `flows` and BuffCore's
// push: a reminder set as an email goes, the worker bringing the conversation back to For me when no
// one answered, a reply that ends it quietly, "Cancel reminder", and that nothing is ever sent to
// the person. Times are fixed moments, never today's date: the queued job is moved to now to make a
// reminder's time come. Made-up people and a fake push service.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { fakePushes } from '@buffcore/modules/push';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DomainEntity } from '../../channels/src/entity.ts';
import { TEAMMATE as CHANNELS } from '../../channels/src/rights.ts';
import channels from '../../channels/src/server.ts';
import contacts from '../../contacts/src/server.ts';
import { TEAMMATE as FLOWS } from '../../flows/src/rights.ts';
import flows from '../../flows/src/server.ts';
import { deleteConversations, exportConversations } from './privacy.ts';
import { ReminderEntity } from './reminder-entity.ts';
import { reminderJob } from './reminders.ts';
import { TEAMMATE, WATCHER } from './rights.ts';
import extension from './server.ts';
import { seedMembers } from './test/members.ts';

const grant = {
  contacts: {
    package: 'contacts-extension',
    reads: ['contact'],
    hosts: ['connect.stripe.com', 'api.stripe.com'],
    places: ['api.stripe.com'],
  },
  channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
  conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
};
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'push'],
  extensions: grant,
});
const identity = {
  accountRoles: { teammate: [...TEAMMATE, ...CHANNELS, ...FLOWS], watcher: [...WATCHER] },
};

const ACCOUNT = member.accountIds?.[0] as string;
const SAM = '01928c6e-0000-7000-8000-0000000000d1';
const WES = '01928c6e-0000-7000-8000-0000000000d3';
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';
/** A moment far ahead: the job is moved to now by hand, so the day it names never matters. */
const LATER = '2031-03-03T08:00:00.000Z';
const WORDS = 'Here is the deck we talked about.';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

describe('remind me if no reply (C-116)', () => {
  let t: TestApp;
  let hello: string;
  let emails = 0;
  const call = (method: Method, url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), contacts, channels, flows, extension],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
    const em = t.app.orm.em.fork();
    em.create(DomainEntity, {
      id: uuidv7(),
      accountId: ACCOUNT,
      name: 'shop.example',
      status: 'ready',
      checkedAt: null,
      createdAt: new Date(),
    });
    await em.flush();
    const made = await call('POST', '/v1/ext/channels/lines', member, {
      kind: 'email',
      address: 'hello@shop.example',
      purpose: 'support',
    });
    hello = made.json().line.id;
    for (const [who, token] of [
      [member, 'token-owner-0116'],
      [as(SAM), 'token-sam-0116'],
    ] as const) {
      await call('POST', '/v1/push/tokens', who, { kind: 'fcm', token });
    }
  });
  afterAll(async () => t?.close());

  async function person(name: string) {
    const email = `${name.toLowerCase()}${++emails}@harbor.example`;
    const made = await call('POST', '/v1/ext/contacts/people', member, { name, email });
    return { address: email, personId: made.json().person.id as string };
  }
  const write = (payload: object, who: object = member) =>
    call('POST', `${base}/write`, who, {
      lineId: hello,
      subject: 'The deck',
      body: WORDS,
      ...payload,
    });
  const read = async (id: string, who: object = member) =>
    (await call('GET', `${base}/threads/${id}`, who)).json();
  const mine = async (who: object = member) =>
    (await call('GET', `${base}/threads?view=mine&limit=100`, who)).json().items as {
      id: string;
      noReplySince: string | null;
    }[];
  const rows = (threadId: string) =>
    t.app.orm.em.fork().find(ReminderEntity, { accountId: ACCOUNT, threadId });
  const sentCount = async () =>
    (await call('GET', `/v1/ext/channels/messages?lineId=${hello}&limit=100`)).json().items.length;
  /** Their time comes: the queued job is moved to now, and the worker runs. */
  const timeComes = async () => {
    await t.app.orm.em
      .fork()
      .execute(`update buffcore_jobs set run_at = now() where name = 'conversations.reminder'`);
    await drainJobs(t.app);
  };
  const buzzes = () => {
    const sent = fakePushes(t.app).map((push) => push);
    fakePushes(t.app).length = 0;
    return sent;
  };
  /** Let what is already queued (a handover's buzz) go out, and forget it. */
  const quiet = async () => {
    await drainJobs(t.app);
    buzzes();
  };
  /** A reply arrives from the person, as inbound mail does. */
  const theyReply = (address: string) =>
    call('POST', `${base}/open`, member, {
      lineId: hello,
      peer: address,
      body: 'Thanks, reading it now.',
      reference: `their-${++emails}`,
    });
  /** She writes with a reminder, and holds the conversation; Sam is handed it so For me is hers only by the reminder. */
  async function remindedOn(who: { address: string; personId: string }, remindAt = LATER) {
    const sent = await write({ to: [who], remindAt });
    expect(sent.statusCode, sent.body).toBe(200);
    const id = sent.json().threadIds[0] as string;
    const handed = await call('POST', `${base}/threads/${id}/assign`, member, { memberId: SAM });
    expect(handed.statusCode, handed.body).toBe(200);
    return id;
  }

  it('refuses a time that has come, and sets nothing when nothing went', async () => {
    const dana = await person('Dana');
    const before = await sentCount();
    const past = await write({ to: [dana], remindAt: '2020-01-01T08:00:00.000Z' });
    expect(past.statusCode).toBe(400);
    expect(past.json().message).toContain('has not come yet');
    expect(await sentCount()).toBe(before);

    // Nothing is set without a time, and a watcher cannot send at all.
    const plain = await write({ to: [dana] });
    expect(await rows(plain.json().threadIds[0])).toHaveLength(0);
    expect((await write({ to: [dana], remindAt: LATER }, as(WES))).statusCode).toBe(403);
  });

  it('waits for its time, then brings the conversation back to For me and buzzes once', async () => {
    const dana = await person('Dana');
    const id = await remindedOn(dana);
    const [waiting] = await rows(id);
    expect(waiting).toMatchObject({ memberId: member.id, status: 'waiting', doneAt: null });
    expect(waiting?.dueAt.toISOString()).toBe(LATER);
    // Handed to Sam, so it is not hers yet; she finished with it meanwhile.
    expect((await mine()).map((x) => x.id)).not.toContain(id);
    await call('PATCH', `${base}/threads/${id}`, as(SAM), { status: 'done' });
    await quiet();

    const messages = await sentCount();
    await timeComes();

    const row = (await mine()).find((x) => x.id === id);
    expect(row?.noReplySince).toBe((await read(id)).items[0].at);
    const thread = (await read(id)).thread;
    expect(thread).toMatchObject({ status: 'open', snoozedUntil: null });
    expect((await rows(id))[0]?.status).toBe('back');
    // Sam does not see her reminder, and nothing was written to Dana.
    expect((await read(id, as(SAM))).thread.noReplySince).toBeNull();
    expect(await sentCount()).toBe(messages);
    const sent = buzzes();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: { kind: 'member', id: member.id },
      title: 'A reminder came due',
      link: `/inbox/${id}`,
    });
    expect(JSON.stringify(sent)).not.toContain(WORDS);

    // The worker running again changes nothing and buzzes nobody.
    await timeComes();
    expect(buzzes()).toHaveLength(0);
  });

  it('cancels quietly when they reply before the time, and nothing comes back', async () => {
    const dana = await person('Dana');
    const id = await remindedOn(dana);
    await quiet();
    expect((await theyReply(dana.address)).statusCode).toBe(200);
    expect((await rows(id))[0]).toMatchObject({ status: 'answered' });
    await timeComes();
    expect((await mine()).map((x) => x.id)).not.toContain(id);
    expect(buzzes().filter((push) => push.title === 'A reminder came due')).toHaveLength(0);
  });

  it('stops saying "no reply" when they answer after it came back', async () => {
    const dana = await person('Dana');
    const id = await remindedOn(dana);
    await timeComes();
    expect((await read(id)).thread.noReplySince).not.toBeNull();
    await theyReply(dana.address);
    expect((await read(id)).thread.noReplySince).toBeNull();
    expect((await rows(id))[0]?.status).toBe('answered');
  });

  it('is ended by one reply from anyone on the To line, and comes back for all when none answer', async () => {
    const [ana, ben] = [await person('Ana'), await person('Ben')];
    const sent = await write({ to: [ana, ben], remindAt: LATER });
    const [first, second] = sent.json().threadIds as string[];
    expect(first && (await rows(first))[0]?.groupId).toBe(
      second && (await rows(second))[0]?.groupId,
    );
    await theyReply(ben.address);
    expect(first && (await rows(first))[0]?.status).toBe('answered');
    expect(second && (await rows(second))[0]?.status).toBe('answered');

    // Nobody answers the next one: both conversations come back.
    const silent = await write({ to: [ana, ben], remindAt: LATER, subject: 'Again' });
    const ids = silent.json().threadIds as string[];
    for (const id of ids)
      await call('POST', `${base}/threads/${id}/assign`, member, { memberId: SAM });
    await quiet();
    await timeComes();
    expect((await mine()).filter((x) => ids.includes(x.id)).map((x) => x.noReplySince)).toEqual([
      expect.any(String),
      expect.any(String),
    ]);
    // One buzz for the email, not one for each person.
    expect(buzzes().filter((push) => push.title === 'A reminder came due')).toHaveLength(1);
  });

  it('reminds on a plain reply too, and refuses a time that has come', async () => {
    const dana = await person('Dana');
    const opened = await call('POST', `${base}/open`, member, {
      lineId: hello,
      peer: dana.address,
      personId: dana.personId,
      body: 'A question',
      reference: `q-${++emails}`,
    });
    const id = opened.json().thread.id as string;
    expect(
      (
        await call('POST', `${base}/threads/${id}/reply`, member, {
          text: 'Hi',
          remindAt: '2020-01-01T08:00:00.000Z',
        })
      ).statusCode,
    ).toBe(400);
    const answered = await call('POST', `${base}/threads/${id}/reply`, member, {
      text: 'An answer',
      remindAt: LATER,
    });
    expect(answered.json().sent).toBe(true);
    expect(await rows(id)).toHaveLength(1);
    await call('POST', `${base}/threads/${id}/assign`, member, { memberId: SAM });
    await timeComes();
    expect((await read(id)).thread.noReplySince).toEqual(expect.any(String));
  });

  it('is ended by "Cancel reminder", only by who set it', async () => {
    const dana = await person('Dana');
    const id = await remindedOn(dana);
    // Sam did not set it: nothing is cancelled, and a watcher cannot.
    expect((await call('DELETE', `${base}/threads/${id}/reminder`, as(SAM))).json()).toEqual({
      cancelled: false,
    });
    expect((await call('DELETE', `${base}/threads/${id}/reminder`, as(WES))).statusCode).toBe(403);
    expect((await call('DELETE', `${base}/threads/${uuidv7()}/reminder`)).statusCode).toBe(404);
    expect((await rows(id))[0]?.status).toBe('waiting');

    await timeComes();
    expect((await read(id)).thread.noReplySince).not.toBeNull();
    const ended = await call('DELETE', `${base}/threads/${id}/reminder`);
    expect(ended.json()).toEqual({ cancelled: true });
    expect((await read(id)).thread.noReplySince).toBeNull();
    expect((await mine()).map((x) => x.id)).not.toContain(id);
    expect((await rows(id))[0]).toMatchObject({ status: 'cancelled' });
    expect((await call('DELETE', `${base}/threads/${id}/reminder`)).json()).toEqual({
      cancelled: false,
    });
  });

  it('brings it back without a buzz when she turned reminders off', async () => {
    const dana = await person('Dana');
    const id = await remindedOn(dana);
    await call('PUT', `${base}/alert-settings`, member, { kinds: [{ id: 'reminder', on: false }] });
    await quiet();
    await timeComes();
    expect((await read(id)).thread.noReplySince).not.toBeNull();
    expect(buzzes()).toHaveLength(0);
    await call('PUT', `${base}/alert-settings`, member, { kinds: [{ id: 'reminder', on: true }] });
  });

  it('does nothing when the worker comes for a reminder that is gone, and keeps the newest day', async () => {
    const dana = await person('Dana');
    const id = await remindedOn(dana);
    const [one] = await rows(id);
    await call('DELETE', `${base}/threads/${id}/reminder`);
    await quiet();
    await reminderJob.run({ group: one?.groupId }, t.app.ctx());
    expect((await rows(id))[0]?.status).toBe('cancelled');
    expect(buzzes()).toHaveLength(0);

    // Two emails with a reminder each: the thread says since the newer one.
    const older = await remindedOn(dana);
    const newer = await write({ to: [dana], remindAt: LATER, subject: 'Again' });
    expect(newer.json().threadIds).toEqual([older]);
    await timeComes();
    const items = (await read(older)).items as { at: string; direction: string }[];
    const sentAt = items.filter((x) => x.direction === 'out').map((x) => x.at);
    expect((await read(older)).thread.noReplySince).toBe(sentAt.sort().at(-1));
  });

  it('goes with the account’s export and deletion', async () => {
    const dana = await person('Dana');
    const id = await remindedOn(dana);
    const people = { accountId: ACCOUNT, userIds: [member.id], subjects: {} };
    const exported = await exportConversations(t.app.ctx(), people);
    expect(exported.json['conversations/reminders.json']).toEqual(
      expect.arrayContaining([expect.objectContaining({ threadId: id, memberId: member.id })]),
    );
    await deleteConversations(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect(await rows(id)).toHaveLength(0);
  });
});

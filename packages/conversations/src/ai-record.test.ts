// @vitest-environment node
// What the AI did (C-032), against a real `contacts`, `channels`, `flows`, `knowledge` and `reach`, with the AI
// answering from fixtures (APE_AI_MODE=fixture): the record is read from C-022's own rows, so every row says
// what its thread says (on and off); it counts this week from the same rows; the AI's one switch, the Owner's,
// stops every purpose (a new mail, Try again, a reminder's nudge) while what it did stays and drafts already
// waiting stay usable. Made-up people only.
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
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DomainEntity } from '../../channels/src/entity.ts';
import { TEAMMATE as CHANNELS } from '../../channels/src/rights.ts';
import channels from '../../channels/src/server.ts';
import contacts from '../../contacts/src/server.ts';
import { TEAMMATE as FLOWS } from '../../flows/src/rights.ts';
import flows from '../../flows/src/server.ts';
import { TEAMMATE as KNOWLEDGE } from '../../knowledge/src/rights.ts';
import knowledge from '../../knowledge/src/server.ts';
import { TEAMMATE as REACH } from '../../reach/src/rights.ts';
import reach from '../../reach/src/server.ts';
import { AiDecisionEntity, AiDraftEntity } from './ai-entity.ts';
import { RECORD_PAGE } from './ai-record-contract.ts';
import { ThreadEntity } from './entity.ts';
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
  knowledge: { package: 'knowledge-extension', reads: ['content', 'contact'], hosts: [] },
  reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
  conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
};

const SAM = '01928c6e-0000-7000-8000-0000000000d1';
const WES = '01928c6e-0000-7000-8000-0000000000d3';
const ACCOUNT = member.accountIds?.[0] as string;
const as = (id: string) => ({ ...member, id });
const base = '/v1/ext/conversations';

const SEATS =
  'We are eight people and want the team plan billed yearly. Can two of us share one notebook before we buy?';
const DIGEST = 'Your weekly calendar digest: three events next week.';
const SCHOOL = 'Hello, is this something for schools?';
const MONEY = 'Hello, I want my money back for the double charge and nothing else.';
const HELP = 'How do I sign in on a tablet?';
const LATER = 'Can you tell me if the team plan has a yearly price?';

const usage = { inputTokens: 700, outputTokens: 80 };
const sort = (text: string, kind: string, confidence: number, over: object = {}) => ({
  when: { text },
  output: {
    kind,
    confidence,
    why: 'Asks about something.',
    needsReply: true,
    forRef: null,
    forConfidence: 0,
    forWhy: '',
    ...over,
  },
  usage,
});
const wrote = (kind: string, draft: string, over: object = {}) => ({
  when: { kind },
  output: { draft, confidence: 0.9, usedKnown: null, enough: true, ...over },
  usage: { inputTokens: 1200, outputTokens: 120 },
});
const writing = [
  wrote('sales-lead', 'Hi {name}, yes: on the team plan two of you can share one notebook.', {
    usedKnown: 1,
  }),
  // It promises money nobody offered: thrown away, so the draft has no words but still cost.
  wrote('billing', 'Hi {name}, sorry about that. I will refund you right away.'),
  {
    when: { followUp: true },
    output: {
      draft: 'Hi {name}, just checking in on what I sent. Does it help?',
      confidence: 0.74,
      usedKnown: null,
      enough: true,
    },
    usage: { inputTokens: 600, outputTokens: 60 },
  },
];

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
      sort(SEATS, 'sales-lead', 0.92),
      sort(DIGEST, 'notification', 0.95, { needsReply: false }),
      sort(SCHOOL, 'sales-lead', 0.41, { needsReply: false }),
      sort(MONEY, 'billing', 0.88),
      sort(HELP, 'support', 0.8),
      sort(LATER, 'sales-lead', 0.9),
    ],
    'conversations.write_reply': writing,
  },
};

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'push', 'ai'],
  extensions: grant,
});
const identity = {
  accountRoles: {
    teammate: [...TEAMMATE, ...CHANNELS, ...FLOWS, ...KNOWLEDGE, ...REACH],
    watcher: [...WATCHER],
  },
};

type Method = 'GET' | 'POST';
interface Row {
  id: string;
  purpose: 'decide' | 'write';
  conversationId: string | null;
  name: string;
  kind: string | null;
  followUp: boolean;
  used: string;
  result: string;
  sentBy: string | null;
  holder: string | null;
  costMicros: number;
  at: string;
}
interface Record {
  off?: { by: string | null; at: string };
  week: { sorted: number; drafts: number; sent: number; costMicros: number; drawnCents: number };
  earlier: number;
  handled: number;
  items: Row[];
}
interface Ai {
  status: string;
  sort: { kind: string; filed: boolean } | null;
  draft: { state: string; body: string } | null;
  off?: { by: string | null; at: string };
}

describe('what the AI did (C-032)', () => {
  let t: TestApp;
  let hello: string;
  let n = 0;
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
      modules: [
        ...buffcoreModules(product, { identity, ai }),
        contacts,
        channels,
        flows,
        knowledge,
        reach,
        extension,
      ],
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
    const taught = await call('POST', '/v1/ext/knowledge/items', member, {
      type: 'document',
      kind: 'policy',
      title: 'Sharing help',
      text: 'On the team plan you can share one notebook with two people. Every other notebook stays private.',
      source: 'https://shop.example/sharing',
    });
    expect(taught.statusCode).toBe(200);
  });
  afterAll(async () => t?.close());
  afterEach(() => vi.useRealTimers());

  async function arrives(text: string, who: string) {
    const email = `${who.toLowerCase()}${++n}@harbor.example`;
    const person = await call('POST', '/v1/ext/contacts/people', member, { name: who, email });
    const opened = await call('POST', `${base}/open`, member, {
      lineId: hello,
      peer: email,
      personId: person.json().person.id,
      body: text,
      reference: `their-${++n}`,
    });
    expect(opened.statusCode, opened.body).toBe(200);
    await drainJobs(t.app);
    return opened.json().thread.id as string;
  }
  const readAi = async (id: string, who: object = member) =>
    (await call('GET', `${base}/threads/${id}/ai`, who)).json() as Ai;
  /** The record as the Owner sees it, with this week starting an hour ago unless a test says. */
  const record = async (
    over: { limit?: number; weekFrom?: string; who?: object } = {},
  ): Promise<Record> => {
    const weekFrom = over.weekFrom ?? new Date(Date.now() - 3_600_000).toISOString();
    const limit = over.limit ? `&limit=${over.limit}` : '';
    const res = await call(
      'GET',
      `${base}/ai/record?weekFrom=${encodeURIComponent(weekFrom)}${limit}`,
      over.who,
    );
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as Record;
  };
  const rowsOf = async (id: string) =>
    (await record({ limit: 100 })).items.filter((r) => r.conversationId === id);
  const draft = (id: string, action: string, who: object = member) =>
    call('POST', `${base}/threads/${id}/ai/draft`, who, { action });
  const turn = (on: boolean, who: object = member) =>
    call('POST', '/v1/ext/knowledge/ai/switch', who, { on });

  let seats: string;
  let digest: string;
  let school: string;
  let money: string;
  let help: string;

  it('lists every sort and draft, newest first, a mail’s draft above its sort, each with what it went on and cost', async () => {
    seats = await arrives(SEATS, 'Tomas');
    digest = await arrives(DIGEST, 'Cal');
    school = await arrives(SCHOOL, 'Rosa');
    money = await arrives(MONEY, 'Ines');
    help = await arrives(HELP, 'Dev');
    // The draft for `help` has no answer yet: after the time it takes, it didn't come.
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 10 * 60_000 });
    const got = await record({
      limit: 100,
      weekFrom: new Date(Date.now() - 3_600_000).toISOString(),
    });
    const by = (conv: string, purpose: string) =>
      got.items.find((r) => r.conversationId === conv && r.purpose === purpose);

    expect(by(seats, 'decide')).toMatchObject({
      name: 'Tomas',
      kind: 'sales-lead',
      used: 'Asks about something.',
      result: 'sorted',
      costMicros: 500,
      sentBy: null,
      holder: null,
    });
    expect(by(seats, 'write')).toMatchObject({
      name: 'Tomas',
      kind: null,
      used: 'From Sharing help',
      result: 'waiting',
      costMicros: 1_000,
      followUp: false,
    });
    expect(by(digest, 'decide')).toMatchObject({ result: 'filed', kind: 'notification' });
    // Not sure, it left the mail to her: a sort, and nothing was written or charged for a draft.
    expect(by(school, 'decide')).toMatchObject({ result: 'unsure' });
    expect(by(school, 'write')).toBeUndefined();
    // A draft thrown away for promising what nobody offered cost what it cost, and didn't work.
    expect(by(money, 'write')).toMatchObject({ result: 'failed', costMicros: 1_000, used: '' });
    // One that was due and never came: no row of its own, so it is the sort's time and costs nothing.
    expect(by(help, 'decide')).toMatchObject({ result: 'sorted', kind: 'support' });
    expect(by(help, 'write')).toMatchObject({ result: 'failed', costMicros: 0 });

    // Newest first; at the same moment a draft stands above its sort.
    const times = got.items.map((r) => r.at);
    expect(times).toEqual([...times].sort().reverse());
    const mine = got.items.filter((r) => r.conversationId === seats).map((r) => r.purpose);
    expect(mine).toEqual(['write', 'decide']);
    // Every row opens its mail, and none of them is from the AI sending alone: no such result exists.
    expect(got.items.every((r) => r.conversationId)).toBe(true);
    expect(got.items.map((r) => r.result)).not.toContain('sent-alone');
  });

  it('counts this week from the same rows it lists, and what left the balance', async () => {
    const all = await record({ limit: 100 });
    const sorts = all.items.filter((r) => r.purpose === 'decide');
    const drafts = all.items.filter((r) => r.purpose === 'write' && r.used !== '');
    expect(all.week.sorted).toBe(sorts.length);
    expect(all.handled).toBe(new Set(sorts.map((r) => r.conversationId)).size);
    expect(await record({ limit: 1 })).toMatchObject({ handled: all.handled, week: all.week });
    expect(all.week.drafts).toBe(drafts.length);
    expect(all.week.sent).toBe(0);
    const micros = all.items.reduce((sum, r) => sum + r.costMicros, 0);
    expect(all.week.costMicros).toBe(micros);
    // Nothing before this week: a cent is drawn each time the total reaches one, and reach drew the same.
    expect(all.week.drawnCents).toBe(Math.floor(micros / 10_000));
    const balance = (await call('GET', '/v1/ext/reach/balance')).json() as { balanceCents: number };
    expect(200 - balance.balanceCents).toBe(all.week.drawnCents);
    // A week that starts later holds none of it, and what was carried in does not draw again.
    const next = await record({ weekFrom: new Date(Date.now() + 3_600_000).toISOString() });
    expect(next.week).toEqual({ sorted: 0, drafts: 0, sent: 0, costMicros: 0, drawnCents: 0 });
    expect(next.handled).toBe(0);
  });

  it('pages: twenty at first, and Show more asks for more', async () => {
    expect(RECORD_PAGE).toBe(20);
    const total = (await record({ limit: 100 })).items.length;
    const first = await record({ limit: 3 });
    expect(first.items).toHaveLength(3);
    expect(first.earlier).toBe(total - 3);
    const more = await record({ limit: 5 });
    expect(more.items.slice(0, 3)).toEqual(first.items);
    expect(more.earlier).toBe(total - 5);
    expect((await record()).earlier).toBe(0);
    expect((await call('GET', `${base}/ai/record?weekFrom=soon`)).statusCode).toBe(400);
    expect(
      (await call('GET', `${base}/ai/record?limit=0&weekFrom=2026-11-16T05:00:00Z`)).statusCode,
    ).toBe(400);
  });

  it('says what its thread says: used, sent by whom, put away, put back', async () => {
    const result = async (id: string, purpose: string) =>
      (await rowsOf(id)).find((r) => r.purpose === purpose)?.result;
    // Waiting, then in her reply (nothing sent), then sent by her own Send, and the thread agrees.
    expect(await result(seats, 'write')).toBe('waiting');
    expect((await draft(seats, 'use')).statusCode).toBe(200);
    expect(await result(seats, 'write')).toBe('in-reply');
    expect((await readAi(seats)).draft?.state).toBe('used');
    const body = (await readAi(seats)).draft?.body ?? '';
    const sent = await call('POST', `${base}/threads/${seats}/reply`, member, { text: body });
    expect(sent.statusCode, sent.body).toBe(200);
    expect((await readAi(seats)).draft?.state).toBe('sent');
    expect((await rowsOf(seats)).find((r) => r.purpose === 'write')).toMatchObject({
      result: 'sent',
      sentBy: member.id,
    });
    // Her team sees who sent it, and the week counts it.
    expect((await record({ who: as(SAM) })).week.sent).toBe(1);
    const withReply = await record({ limit: 100 });
    expect(withReply.handled).toBe(
      new Set(withReply.items.filter((r) => r.purpose === 'decide').map((r) => r.conversationId))
        .size,
    );
    const since = encodeURIComponent(new Date(Date.now() - 3_600_000).toISOString());
    const brief = await call(
      'GET',
      `${base}/threads?view=open&limit=1&briefFrom=${since}`,
      as(SAM),
    );
    expect(brief.statusCode, brief.body).toBe(200);
    expect(brief.json()).toMatchObject({
      items: [{ brief: { mail: true, mentioned: false } }],
      brief: { receivedMail: true, answered: [{ memberId: member.id, count: 1 }] },
    });

    // A filed mail is put back: the row says so, and the thread no longer says filed.
    expect(await result(digest, 'decide')).toBe('filed');
    const back = await call('POST', `${base}/threads/${digest}/ai/unfile`, member, {});
    expect(back.statusCode, back.body).toBe(200);
    expect(await result(digest, 'decide')).toBe('put-back');
    expect((await readAi(digest)).sort?.filed).toBe(false);

    // A waiting draft put away.
    const again = await arrives(LATER, 'Mina');
    expect(await result(again, 'write')).toBe('waiting');
    expect((await draft(again, 'away')).statusCode).toBe(200);
    expect(await result(again, 'write')).toBe('put-away');
    expect((await readAi(again)).draft).toBeNull();
  });

  it('lets a teammate and a watcher read it, and nobody outside the workspace', async () => {
    for (const who of [member, as(SAM), as(WES)]) {
      expect((await record({ who })).items.length).toBeGreaterThan(0);
    }
    const noOne = await t.server.inject({
      method: 'GET',
      url: `${base}/ai/record?weekFrom=2026-11-16T05:00:00Z`,
    });
    expect([401, 403]).toContain(noOne.statusCode);
  });

  it('turns every purpose off with its one switch, and what it did stays', async () => {
    const filed = await arrives(DIGEST, 'Cyd');
    const waiting = await arrives(SEATS, 'Pia');
    const before = await record({ limit: 100 });
    expect((await readAi(waiting)).draft?.state).toBe('ready');
    const sortedBefore = (await call('GET', `${base}/ai?ids=${waiting}`)).json().items;
    expect(sortedBefore).toHaveLength(1);

    // Only the Owner switches it.
    expect((await turn(false, as(SAM))).statusCode).toBe(403);
    expect((await turn(false, as(WES))).statusCode).toBe(403);
    expect((await record()).off).toBeUndefined();
    const off = await turn(false);
    expect(off.statusCode, off.body).toBe(200);

    // The record says who and when; every row is as it was.
    const now = await record({ limit: 100 });
    expect(now.off).toEqual({ by: member.id, at: off.json().at });
    expect(now.items.filter((r) => before.items.some((b) => b.id === r.id))).toEqual(before.items);
    // The thread says so, still holds its sort and its waiting draft, and is never "drafting" or "failed".
    expect(await readAi(waiting)).toMatchObject({
      status: 'on',
      sort: { kind: 'sales-lead' },
      draft: { state: 'ready' },
      off: { by: member.id },
    });
    // Past sorts keep answering for the rows of a list.
    expect((await call('GET', `${base}/ai?ids=${waiting}`)).json().items).toEqual(sortedBefore);
    // A waiting draft stays usable, and her own Send sends it.
    expect((await draft(waiting, 'use')).json().draft.state).toBe('used');
    expect((await draft(waiting, 'unuse')).json().draft.state).toBe('ready');

    // Nothing new is sorted or drafted: a mail, "Try again", a reminder's nudge.
    const rows = async () =>
      (await t.app.orm.em.fork().count(AiDecisionEntity, { accountId: ACCOUNT })) +
      (await t.app.orm.em.fork().count(AiDraftEntity, { accountId: ACCOUNT }));
    const kept = await rows();
    const fresh = await arrives(SEATS, 'Quin');
    expect(await readAi(fresh)).toMatchObject({ status: 'on', sort: null, draft: null, off: {} });
    expect((await call('POST', `${base}/threads/${fresh}/ai/retry`, member, {})).statusCode).toBe(
      200,
    );
    expect(await rows()).toBe(kept);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 10 * 60_000 });
    expect((await readAi(fresh)).status).toBe('on');
    vi.useRealTimers();

    // A mail it filed before can still be put back by a person: that is hers, not the AI's.
    const back = await call('POST', `${base}/threads/${filed}/ai/unfile`, member, {});
    expect(back.statusCode, back.body).toBe(200);
    expect((await rowsOf(filed)).find((r) => r.purpose === 'decide')?.result).toBe('put-back');
  });

  it('sorts and drafts again once it is switched back on, with a second event', async () => {
    const on = await turn(true);
    expect(on.json()).toMatchObject({ on: true, by: member.id });
    expect((await record()).off).toBeUndefined();
    const again = await arrives(SEATS, 'Rey');
    expect(await readAi(again)).toMatchObject({ status: 'on', sort: { kind: 'sales-lead' } });
    expect((await readAi(again)).off).toBeUndefined();
    // Asking the AI for something while it is on works, and the one it skipped while off stays unsorted.
    const skipped = (await record({ limit: 100 })).items.filter((r) => r.name === 'Quin');
    expect(skipped).toEqual([]);
  });

  it('names a mail from someone it has no name for by their address, and opens nothing for a mail that is gone', async () => {
    const opened = await call('POST', `${base}/open`, member, {
      lineId: hello,
      peer: 'stranger@harbor.example',
      body: SEATS,
      reference: `their-${++n}`,
    });
    expect(opened.statusCode, opened.body).toBe(200);
    await drainJobs(t.app);
    const id = opened.json().thread.id as string;
    expect((await rowsOf(id)).map((r) => r.name)).toEqual([
      'stranger@harbor.example',
      'stranger@harbor.example',
    ]);
    // Its mail goes (forgotten with its person, say): the rows stay as facts and open nothing.
    await t.app.orm.em.fork().nativeDelete(ThreadEntity, { id });
    const left = (await record({ limit: 100 })).items.filter((r) => r.name === '');
    expect(left.map((r) => [r.purpose, r.conversationId])).toEqual([
      ['write', null],
      ['decide', null],
    ]);
  });
});

// @vitest-environment node
// The AI obeys its dial (C-075), against a real `contacts`, `channels`, `flows` and `knowledge`, with the AI
// answering from fixtures (APE_AI_MODE=fixture): only Alone files a mail; on Off no draft is written, a
// draft already waiting is held back and comes back when the dial moves up, and the record says "not
// offered"; legal and about a child are flags the sort sets on any mail, and a flagged mail follows its
// flag's dial (a child's first), never filed; the thread says which dial it follows; the week says what fell
// into each kind. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { fakePushes } from '@buffcore/modules/push';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DomainEntity } from '../../channels/src/entity.ts';
import { TEAMMATE as CHANNELS } from '../../channels/src/rights.ts';
import channels from '../../channels/src/server.ts';
import contacts from '../../contacts/src/server.ts';
import { TEAMMATE as FLOWS } from '../../flows/src/rights.ts';
import flows from '../../flows/src/server.ts';
import { DialEntity } from '../../knowledge/src/entity.ts';
import { TEAMMATE as KNOWLEDGE } from '../../knowledge/src/rights.ts';
import knowledge from '../../knowledge/src/server.ts';
import { TEAMMATE as REACH } from '../../reach/src/rights.ts';
import reach from '../../reach/src/server.ts';
import { dialsFrom } from './ai-dials.ts';
import { AiDecisionEntity, AiDraftEntity, AiSuggestionEntity } from './ai-entity.ts';
import { ItemEntity, ThreadEntity } from './entity.ts';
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
const base = '/v1/ext/conversations';
const DIAL = '/v1/ext/knowledge/ai/dial';

const SEATS = 'We are eight people and want the team plan billed yearly. Can we share a notebook?';
const LAWYER = 'My lawyer says your terms break the contract and asks how you will answer.';
const CHILD = 'My daughter is twelve and would like a seat on the team plan.';
const CHILD_LAWYER = 'A lawyer writes for a twelve year old about a contract on the team plan.';
const COLD = 'We guarantee page one rankings in seven days for a small fee.';
const COLD_LAW = 'A law firm offers to review your contracts for a small fee, no obligation.';
const DIGEST = 'Your weekly calendar digest: three events next week.';
const SCHOOL = 'Hello, is this something for schools?';
const HELP = 'How do I sign in on a tablet?';

const usage = { inputTokens: 700, outputTokens: 80 };
const sort = (
  text: string,
  kind: string,
  confidence: number,
  over: Record<string, unknown> = {},
) => ({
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
const wrote = (kind: string, draft: string) => ({
  when: { kind },
  output: { draft, confidence: 0.9, usedKnown: 1, enough: true },
  usage: { inputTokens: 1200, outputTokens: 120 },
});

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
      sort(LAWYER, 'support', 0.9, { legal: true }),
      sort(CHILD, 'sales-lead', 0.9, { minor: true }),
      sort(CHILD_LAWYER, 'support', 0.9, { legal: true, minor: true }),
      sort(COLD, 'spam', 0.94, { needsReply: false }),
      sort(COLD_LAW, 'spam', 0.94, { needsReply: false, legal: true }),
      sort(DIGEST, 'notification', 0.95, { needsReply: false }),
      sort(SCHOOL, 'sales-lead', 0.41, { needsReply: false }),
      sort(HELP, 'support', 0.8),
    ],
    'conversations.write_reply': [
      wrote('sales-lead', 'Hi {name}, yes: on the team plan you can share one notebook.'),
      wrote(
        'support',
        'Hi {name}, sorry about that. I am looking at it now and will write back today.',
      ),
      {
        when: { followUp: true },
        output: {
          draft: 'Hi {name}, just checking in.',
          confidence: 0.74,
          usedKnown: null,
          enough: true,
        },
        usage: { inputTokens: 600, outputTokens: 60 },
      },
    ],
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

interface Ai {
  status: string;
  sort: { kind: string; filed: boolean; dial: { kind: string; setting: string } } | null;
  draft: { id: string; state: string; body: string } | null;
  remember: boolean;
}
interface Listed {
  items: { purpose: string; kind: string | null; flag: string | null; result: string }[];
}

describe('the AI obeys its dial (C-075)', () => {
  let t: TestApp;
  let hello: string;
  let n = 0;
  type Method = 'GET' | 'POST';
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
    fakePushes(t.app);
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
    hello = (
      await call('POST', '/v1/ext/channels/lines', member, {
        kind: 'email',
        address: 'hello@shop.example',
        purpose: 'support',
      })
    ).json().line.id;
    const taught = await call('POST', '/v1/ext/knowledge/items', member, {
      type: 'document',
      kind: 'policy',
      title: 'Sharing help',
      text: 'On the team plan you can share one notebook with two people.',
      source: 'https://shop.example/sharing',
    });
    expect(taught.statusCode, taught.body).toBe(200);
  });
  afterAll(async () => t?.close());
  beforeEach(async () => {
    // Every test starts on the cautious start with nothing sorted before it.
    const em = t.app.orm.em.fork();
    await em.nativeDelete(DialEntity, { accountId: ACCOUNT });
    await em.nativeDelete(AiDecisionEntity, { accountId: ACCOUNT });
    await em.nativeDelete(AiDraftEntity, { accountId: ACCOUNT });
    await em.nativeDelete(AiSuggestionEntity, { accountId: ACCOUNT });
  });
  afterEach(() => vi.useRealTimers());

  const dial = (kind: string, setting: string) => call('POST', DIAL, member, { kind, setting });
  async function arrives(text: string, who = 'Dana') {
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
    return { threadId: opened.json().thread.id as string };
  }
  const read = async (id: string) => (await call('GET', `${base}/threads/${id}/ai`)).json() as Ai;
  async function sorted(text: string, who?: string) {
    const one = await arrives(text, who);
    await drainJobs(t.app);
    return { ...one, ai: await read(one.threadId) };
  }
  /** Minutes later, so a draft that was due and never came would show as failed. */
  const later = () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 5 * 60_000);
  };
  const FROM = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const record = async () =>
    (
      await call('GET', `${base}/ai/record?limit=50&weekFrom=${encodeURIComponent(FROM)}`)
    ).json() as Listed;
  const kinds = async () =>
    (await call('GET', `${base}/ai/kinds?weekFrom=${encodeURIComponent(FROM)}`)).json() as {
      items: { kind: string; count: number; costMicros: number; people: string[] }[];
      remembered: number;
    };
  const thread = (id: string) => t.app.orm.em.fork().findOneOrFail(ThreadEntity, { id });
  const drafts = (threadId: string) =>
    t.app.orm.em.fork().find(AiDraftEntity, { threadId }, { orderBy: { at: 'asc' } });
  const sent = (threadId: string) =>
    t.app.orm.em.fork().find(ItemEntity, { threadId, direction: 'out' });

  describe('Suggest and Ask first', () => {
    it('says which dial the mail follows, and drafts on Suggest', async () => {
      const one = await sorted(SEATS);
      expect(one.ai.sort?.dial).toEqual({ kind: 'sales-lead', setting: 'suggest' });
      expect(one.ai.draft).toMatchObject({ state: 'ready' });
      expect(one.ai.remember).toBe(true);
    });

    it('on Ask first the draft is as finished as ever and nothing goes: sending is her tap', async () => {
      expect((await dial('sales-lead', 'ask')).statusCode).toBe(200);
      const one = await sorted(SEATS);
      expect(one.ai.sort?.dial).toEqual({ kind: 'sales-lead', setting: 'ask' });
      expect(one.ai.draft).toMatchObject({ state: 'ready' });
      expect(await sent(one.threadId)).toHaveLength(0);
      expect((await thread(one.threadId)).status).toBe('open');
    });
  });

  describe('Off', () => {
    it('writes no draft, and says it is not behind: not drafting, not failed', async () => {
      await dial('sales-lead', 'off');
      const one = await sorted(SEATS);
      expect(one.ai.sort?.dial).toEqual({ kind: 'sales-lead', setting: 'off' });
      expect(one.ai.draft).toBeNull();
      expect(await drafts(one.threadId)).toHaveLength(0);
      later();
      expect((await read(one.threadId)).status).toBe('on');
      // It still sorted the mail and left it in her inbox, and a draft never went missing.
      expect((await thread(one.threadId)).status).toBe('open');
      const rows = (await record()).items;
      expect(rows.map((r) => [r.purpose, r.result])).toEqual([['decide', 'sorted']]);
    });

    it('holds a waiting draft back, says not offered, and brings it back when the dial moves up', async () => {
      const one = await sorted(SEATS);
      expect(one.ai.draft?.state).toBe('ready');
      await dial('sales-lead', 'off');
      const held = await read(one.threadId);
      expect(held.draft).toBeNull();
      expect(held.status).toBe('on');
      expect((await drafts(one.threadId))[0]?.body).toMatch(/team plan/);
      expect((await record()).items.find((r) => r.purpose === 'write')?.result).toBe('not-offered');
      await dial('sales-lead', 'suggest');
      expect((await read(one.threadId)).draft).toMatchObject({ state: 'ready' });
      expect((await record()).items.find((r) => r.purpose === 'write')?.result).toBe('waiting');
    });

    it('leaves a draft already in her reply as it is', async () => {
      const one = await sorted(SEATS);
      const used = await call('POST', `${base}/threads/${one.threadId}/ai/draft`, member, {
        action: 'use',
      });
      expect(used.statusCode).toBe(200);
      await dial('sales-lead', 'off');
      expect((await read(one.threadId)).draft).toMatchObject({ state: 'used' });
      expect((await record()).items.find((r) => r.purpose === 'write')?.result).toBe('in-reply');
    });

    it('writes nothing when she tries again, until the dial moves up', async () => {
      await dial('sales-lead', 'off');
      const one = await sorted(SEATS);
      const again = await call('POST', `${base}/threads/${one.threadId}/ai/retry`, member, {});
      expect(again.json().draft).toBeNull();
      expect(await drafts(one.threadId)).toHaveLength(0);
      await dial('sales-lead', 'suggest');
      later();
      expect((await read(one.threadId)).status).toBe('failed');
      const retried = await call('POST', `${base}/threads/${one.threadId}/ai/retry`, member, {});
      expect(retried.json().draft).toMatchObject({ state: 'ready' });
    });

    it('writes no nudge when a reminder comes due on a mail whose dial is Off', async () => {
      await dial('sales-lead', 'off');
      const one = await sorted(SEATS);
      const replied = await call('POST', `${base}/threads/${one.threadId}/reply`, member, {
        text: 'Thanks, one moment.',
        remindAt: '2031-03-03T08:00:00.000Z',
      });
      expect(replied.statusCode, replied.body).toBe(200);
      await t.app.orm.em
        .fork()
        .execute(`update buffcore_jobs set run_at = now() where name = 'conversations.reminder'`);
      await drainJobs(t.app);
      await drainJobs(t.app);
      expect(await drafts(one.threadId)).toHaveLength(0);
      // On Suggest the same nudge is written.
      await dial('sales-lead', 'suggest');
      const two = await sorted(SEATS, 'Pat');
      expect(two.ai.draft?.state).toBe('ready');
    });

    it('lets a nudge on a mail nothing was sorted on follow the support dial', async () => {
      /** She writes to someone with a reminder; when it comes due the AI would write the nudge. */
      const nudged = async () => {
        const address = `pat-${++n}@harbor.example`;
        const person = await call('POST', '/v1/ext/contacts/people', member, {
          name: 'Pat',
          email: address,
        });
        const wrote = await call('POST', `${base}/write`, member, {
          lineId: hello,
          subject: 'The deck',
          body: 'Here is the deck we talked about.',
          to: [{ address, personId: person.json().person.id as string }],
          remindAt: '2031-03-03T08:00:00.000Z',
        });
        expect(wrote.statusCode, wrote.body).toBe(200);
        await t.app.orm.em
          .fork()
          .execute(`update buffcore_jobs set run_at = now() where name = 'conversations.reminder'`);
        await drainJobs(t.app);
        await drainJobs(t.app);
        return wrote.json().threadIds[0] as string;
      };
      await dial('support', 'off');
      const none = await nudged();
      expect(await drafts(none)).toHaveLength(0);
      await dial('support', 'suggest');
      const some = await nudged();
      expect(await drafts(some)).toHaveLength(1);
      expect((await read(some)).draft).toMatchObject({ state: 'ready' });
      // It is held back when that dial goes Off, as any waiting draft is.
      await dial('support', 'off');
      expect((await read(some)).draft).toBeNull();
      expect((await record()).items.find((r) => r.purpose === 'write')?.result).toBe('not-offered');
    });

    it('does not offer to keep an answer when that dial is Off, and refuses a stale tap on it', async () => {
      const one = await sorted(SEATS);
      await dial('remember', 'off');
      expect((await read(one.threadId)).remember).toBe(false);
      const refused = await call('POST', `${base}/threads/${one.threadId}/ai/draft`, member, {
        action: 'remember',
      });
      expect(refused.statusCode).toBe(409);
      await dial('remember', 'suggest');
      expect((await read(one.threadId)).remember).toBe(true);
    });
  });

  describe('filing', () => {
    it('files spam and notifications on the cautious start, and only on Alone', async () => {
      const spam = await sorted(COLD);
      expect(spam.ai.sort).toMatchObject({ kind: 'spam', filed: true });
      expect(spam.ai.sort?.dial).toEqual({ kind: 'spam', setting: 'alone' });
      expect((await thread(spam.threadId)).spam).toBe(true);
      await dial('spam', 'suggest');
      await dial('notification', 'off');
      for (const text of [COLD, DIGEST]) {
        const one = await sorted(text);
        expect(one.ai.sort?.filed).toBe(false);
        const row = await thread(one.threadId);
        expect([row.status, row.spam]).toEqual(['open', false]);
        // Nothing to answer, so no draft either.
        expect(one.ai.draft).toBeNull();
      }
    });

    it('files again when the dial goes back to Alone', async () => {
      await dial('spam', 'ask');
      expect((await sorted(COLD)).ai.sort?.filed).toBe(false);
      await dial('spam', 'alone');
      expect((await sorted(COLD)).ai.sort?.filed).toBe(true);
    });
  });

  describe('legal and about a child', () => {
    it('follows the flag’s dial whatever its kind’s is, and keeps the kind it sorted', async () => {
      await dial('legal', 'off');
      const one = await sorted(LAWYER);
      expect(one.ai.sort).toMatchObject({
        kind: 'support',
        dial: { kind: 'legal', setting: 'off' },
      });
      expect(one.ai.draft).toBeNull();
      // Support itself is Suggest: an ordinary support mail still gets its draft.
      expect((await sorted(HELP)).ai.draft?.state).toBe('ready');
    });

    it('puts a child first when a mail is both, and the flag wins over a sales lead too', async () => {
      await dial('minor', 'off');
      const both = await sorted(CHILD_LAWYER);
      expect(both.ai.sort?.dial).toEqual({ kind: 'minor', setting: 'off' });
      expect(both.ai.draft).toBeNull();
      const child = await sorted(CHILD);
      expect(child.ai.sort).toMatchObject({
        kind: 'sales-lead',
        dial: { kind: 'minor', setting: 'off' },
      });
      expect(child.ai.draft).toBeNull();
    });

    it('is never filed, even when it is spam and filing is Alone, and stays with a person', async () => {
      const one = await sorted(COLD_LAW);
      expect(one.ai.sort).toMatchObject({
        kind: 'spam',
        filed: false,
        dial: { kind: 'legal', setting: 'suggest' },
      });
      const row = await thread(one.threadId);
      expect([row.status, row.spam]).toEqual(['open', false]);
    });

    it('is marked on the record: the flag, and nothing for a mail that has none', async () => {
      await sorted(LAWYER);
      await sorted(CHILD);
      await sorted(SEATS);
      const flags = (await record()).items
        .filter((r) => r.purpose === 'decide')
        .map((r) => r.flag)
        .sort();
      expect(flags).toEqual(['legal', 'minor', null]);
    });
  });

  describe('what fell into each kind this week', () => {
    it('is empty before any mail', async () => {
      expect(await kinds()).toEqual({ items: [], remembered: 0 });
    });

    it('counts what it was sure of under its dial, with what it cost and who, a flag under its flag', async () => {
      await sorted(SEATS, 'Omar');
      await sorted(SEATS, 'Marcus');
      await sorted(SEATS, 'Tomas');
      await sorted(SEATS, 'Fourth');
      await sorted(LAWYER, 'Ines');
      await sorted(COLD, 'Cal');
      // Not sure: left to a person, so it counts under no kind.
      await sorted(SCHOOL, 'Rosa');
      const got = await kinds();
      const of = (kind: string) => got.items.find((item) => item.kind === kind);
      expect(of('sales-lead')).toMatchObject({ count: 4, costMicros: 4 * (500 + 1_000) });
      // Newest first, three at most.
      expect(of('sales-lead')?.people).toEqual(['Fourth', 'Tomas', 'Marcus']);
      expect(of('legal')).toMatchObject({ count: 1, people: ['Ines'] });
      // The support draft the lawyer's mail got goes to its flag's dial, with its sort.
      expect(of('legal')?.costMicros).toBe(500 + 1_000);
      expect(of('spam')).toMatchObject({ count: 1, costMicros: 500 });
      expect(of('support')).toBeUndefined();
      expect(got.items.some((item) => item.people.includes('Rosa'))).toBe(false);
    });

    it('counts the answers she kept this week, and none from before it', async () => {
      const one = await sorted(SEATS);
      const [row] = await drafts(one.threadId);
      const em = t.app.orm.em.fork();
      await em.nativeUpdate(AiDraftEntity, { id: row?.id }, { rememberedAt: new Date() });
      expect((await kinds()).remembered).toBe(1);
      await em.nativeUpdate(
        AiDraftEntity,
        { id: row?.id },
        { rememberedAt: new Date(Date.now() - 30 * 86_400_000) },
      );
      expect((await kinds()).remembered).toBe(0);
    });

    it('is read by everyone in the workspace', async () => {
      for (const who of [
        { ...member, id: SAM },
        { ...member, id: WES },
      ]) {
        const res = await call('GET', `${base}/ai/kinds?weekFrom=${encodeURIComponent(FROM)}`, who);
        expect(res.statusCode).toBe(200);
      }
    });
  });

  it('is Suggest for a kind nobody named, and for everything when knowledge is missing', () => {
    expect(dialsFrom([]).of('spam')).toBe('suggest');
    expect(dialsFrom([{ kind: 'spam', setting: 'alone' }]).of('spam')).toBe('alone');
    expect(dialsFrom([{ kind: 'spam', setting: 'alone' }]).of('legal')).toBe('suggest');
  });

  it('names someone by their address when contacts has no name, and once however many mails', async () => {
    const opened = await call('POST', `${base}/open`, member, {
      lineId: hello,
      peer: 'nameless@harbor.example',
      body: SEATS,
      reference: `their-${++n}`,
    });
    expect(opened.statusCode, opened.body).toBe(200);
    await drainJobs(t.app);
    await sorted(SEATS, 'Omar');
    await sorted(SEATS, 'Omar');
    const found = (await kinds()).items.find((item) => item.kind === 'sales-lead');
    expect(found?.count).toBe(3);
    expect(found?.people.sort()).toEqual(['Omar', 'nameless@harbor.example']);
  });

  it('goes with the account’s export: the flags it kept', async () => {
    await sorted(LAWYER);
    const { exportConversations } = await import('./privacy.ts');
    const exported = await exportConversations(
      { em: t.app.orm.em.fork() } as never,
      { accountId: ACCOUNT } as never,
    );
    const files = exported.json as unknown as Record<string, { legal: boolean; minor: boolean }[]>;
    const decisions = files['conversations/ai-decisions.json'];
    expect(decisions?.[0]).toMatchObject({ legal: true, minor: false });
  });
});

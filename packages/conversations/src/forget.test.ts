// @vitest-environment node
// Forgetting a person (C-042): their conversations, messages, notes, holders, the AI's sorts, drafts and
// suggestions about them and the replies' links go; someone else's stay. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AiDecisionEntity, AiDraftEntity, AiSuggestionEntity } from './ai-entity.ts';
import { HolderEntity, ItemEntity, NoteEntity, ReplyLinkEntity, ThreadEntity } from './entity.ts';
import { forgetConversations } from './forget.ts';
import extension from './server.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const ACCOUNT = MINIMAL.account.id;
const LINE = '01928c6e-0000-7000-8000-0000000000b1';
const LENA = '01928c6e-0000-7000-8000-0000000000c1';
const OTHER = '01928c6e-0000-7000-8000-0000000000c2';
const MEMBER = MINIMAL.member.id;
const ANON = '01928c6e-0000-7000-8000-0000000000d1';

describe('forgetting a person’s conversations', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
  });
  afterAll(async () => t?.close());

  it('erases their conversations whole, counts each part, and leaves everyone else’s', async () => {
    const em = t.app.orm.em.fork();
    const now = new Date();
    const mine = em.create(ThreadEntity, {
      accountId: ACCOUNT,
      lineId: LINE,
      peer: 'lena@example.com',
      personId: LENA,
    });
    const theirs = em.create(ThreadEntity, {
      accountId: ACCOUNT,
      lineId: LINE,
      peer: 'other@example.com',
      personId: OTHER,
    });
    await em.flush();
    const item = (threadId: string, direction: 'in' | 'out', reference: string) =>
      em.create(ItemEntity, {
        accountId: ACCOUNT,
        threadId,
        kind: 'message',
        direction,
        body: 'words',
        reference,
        at: now,
      });
    const first = item(mine.id, 'in', 'r1');
    const second = item(mine.id, 'out', 'r2');
    const other = item(theirs.id, 'in', 'r3');
    await em.flush();
    em.create(NoteEntity, {
      accountId: ACCOUNT,
      threadId: mine.id,
      authorId: MEMBER,
      text: 'about Lena',
      mentions: [],
    });
    em.create(HolderEntity, {
      accountId: ACCOUNT,
      threadId: mine.id,
      memberId: MEMBER,
      since: now,
    });
    em.create(AiDecisionEntity, {
      accountId: ACCOUNT,
      threadId: mine.id,
      itemId: first.id,
      chosen: 'support',
      options: ['support'],
      confidence: 90,
      at: now,
    });
    em.create(AiDraftEntity, {
      accountId: ACCOUNT,
      threadId: mine.id,
      itemId: second.id,
      confidence: 80,
      at: now,
    });
    em.create(AiSuggestionEntity, {
      accountId: ACCOUNT,
      threadId: mine.id,
      itemId: first.id,
      memberId: MEMBER,
      confidence: 70,
      at: now,
    });
    em.create(AiDecisionEntity, {
      accountId: ACCOUNT,
      threadId: theirs.id,
      itemId: other.id,
      chosen: 'billing',
      options: ['billing'],
      confidence: 90,
      at: now,
    });
    em.create(ReplyLinkEntity, {
      accountId: ACCOUNT,
      messageId: LENA,
      answeredId: LENA,
      peer: 'lena@example.com',
      personId: LENA,
      kind: 'conversation',
      at: now,
    });
    await em.flush();

    const run = t.app.orm.em.fork();
    const answered = await forgetConversations(
      { ...t.app.ctx(), em: run },
      {
        type: 'contact',
        id: LENA,
        accountId: ACCOUNT,
        anonymousId: ANON,
      },
    );
    expect(answered.removed).toEqual({
      conversations: 1,
      messages: 2,
      notes: 1,
      ai: 2,
      suggestions: 1,
    });

    const left = t.app.orm.em.fork();
    expect(await left.count(ThreadEntity, { personId: LENA })).toBe(0);
    const on = { threadId: mine.id };
    expect(await left.count(ItemEntity, on)).toBe(0);
    expect(await left.count(NoteEntity, on)).toBe(0);
    expect(await left.count(HolderEntity, on)).toBe(0);
    expect(await left.count(AiDecisionEntity, on)).toBe(0);
    expect(await left.count(AiDraftEntity, on)).toBe(0);
    expect(await left.count(AiSuggestionEntity, on)).toBe(0);
    expect(await left.count(ReplyLinkEntity, { personId: LENA })).toBe(0);
    // Somebody else's conversation is whole.
    expect(await left.count(ThreadEntity, { personId: OTHER })).toBe(1);
    expect(await left.count(ItemEntity, { threadId: theirs.id })).toBe(1);
    expect(await left.count(AiDecisionEntity, { threadId: theirs.id })).toBe(1);
  });

  it('answers nothing for another subject, and a person with no conversations loses nothing', async () => {
    const ctx = t.app.ctx();
    expect(
      await forgetConversations(ctx, {
        type: 'profile',
        id: LENA,
        accountId: ACCOUNT,
        anonymousId: ANON,
      }),
    ).toEqual({});
    const none = await forgetConversations(ctx, {
      type: 'contact',
      id: ANON,
      accountId: ACCOUNT,
      anonymousId: ANON,
    });
    expect(none.removed).toEqual({
      conversations: 0,
      messages: 0,
      notes: 0,
      ai: 0,
      suggestions: 0,
    });
  });

  it('says how many conversations the workspace holds, for anyone in it', async () => {
    const counted = await t.server.inject({
      method: 'GET',
      url: '/v1/ext/conversations/count',
      headers: actAs(member),
    });
    expect(counted.statusCode, counted.body).toBe(200);
    // Lena's went; the other person's stays.
    expect(counted.json()).toEqual({ total: 1 });
  });
});

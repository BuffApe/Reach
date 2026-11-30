// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import type { RouteInput } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { AiSuggestionEntity } from './ai-entity.ts';
import { list, open } from './contract.ts';
import { ItemEntity, NoteEntity } from './entity.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';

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

const BASE = '/v1/ext/conversations';
const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const ANA = '01928c6e-0000-7000-8000-0000000000a2';
const accountId = member.accountIds?.[0] as string;
const at = (hour: number) => new Date(Date.UTC(2026, 10, 20, hour)).toISOString();
const briefFrom = at(8);

describe('the inbox reads for the morning brief (C-031)', () => {
  let t: TestApp;
  let lineId: string;

  beforeEach(async ({ onTestFinished }) => {
    const app = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    onTestFinished(() => app.close());
    t = app;
    lineId = uuidv7();
    await seedMembers(t, [
      { userId: SAM, role: 'teammate' },
      { userId: ANA, role: 'teammate' },
    ]);
  });

  async function call(method: 'GET' | 'POST', url: string, payload?: object) {
    const response = await t.server.inject({
      method,
      url,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });
    expect(response.statusCode, response.body).toBe(200);
    return response.json();
  }

  async function start(label: string, details: Partial<RouteInput<typeof open>['body']> = {}) {
    return open.response.parse(
      await call('POST', `${BASE}/open`, {
        lineId,
        peer: `${label}@example.test`,
        at: at(6),
        ...details,
      }),
    );
  }

  async function threads(query: Record<string, string>) {
    return list.response.parse(await call('GET', `${BASE}/threads?${new URLSearchParams(query)}`));
  }

  it("includes an open For you ask in the caller's Mine only while unheld", async () => {
    const forCaller = await start('for-caller');
    const forSam = await start('for-sam');
    const heldBySam = await start('held-by-sam');
    const turnedDown = await start('turned-down');
    await call('POST', `${BASE}/threads/${heldBySam.thread.id}/assign`, { memberId: SAM });

    const em = t.app.orm.em.fork();
    for (const [opened, memberId, answer] of [
      [forCaller, member.id, 'open'],
      [forSam, SAM, 'open'],
      [heldBySam, member.id, 'open'],
      [turnedDown, member.id, 'no'],
    ] as const) {
      em.create(AiSuggestionEntity, {
        accountId,
        threadId: opened.thread.id,
        itemId: opened.item.id,
        memberId,
        confidence: 90,
        why: 'This teammate usually answers.',
        answer,
        answeredBy: answer === 'no' ? member.id : null,
        at: new Date(at(7)),
      });
    }
    await em.flush();

    const mine = await threads({ view: 'mine' });
    expect(mine.items.map(({ id }) => id)).toEqual([forCaller.thread.id]);
    expect(mine.items[0]?.holder).toBeNull();
  });

  it('returns workspace activity only on the first open page and counts replies in the window', async () => {
    const firstContact = await start('first-contact', { direction: 'out' });
    const voicemail = await start('voicemail', { kind: 'voicemail' });
    const em = t.app.orm.em.fork();
    // A sent message before the first inbound mail stays excluded, even after the person replies.
    em.create(ItemEntity, {
      accountId,
      threadId: firstContact.thread.id,
      kind: 'message',
      direction: 'out',
      authorId: SAM,
      at: new Date(at(9)),
    });
    await em.flush();
    const before = await threads({ view: 'open', briefFrom });
    expect(before.brief).toEqual({
      receivedMail: false,
      answered: [],
    });
    expect(before.items.find(({ id }) => id === voicemail.thread.id)?.brief).toEqual({
      mail: false,
      mentioned: false,
    });

    await start('first-contact', { at: at(10) });
    const { thread } = await start('existing-conversation');
    for (const [authorId, hour, forwarded] of [
      [SAM, 7, false],
      [SAM, 8, false],
      [SAM, 9, false],
      [ANA, 10, false],
      [ANA, 11, true],
    ] as const) {
      em.create(ItemEntity, {
        accountId,
        threadId: thread.id,
        kind: 'message',
        direction: 'out',
        authorId,
        at: new Date(at(hour)),
        mail: forwarded ? { blocks: [], forwarded: true } : null,
      });
    }
    await em.flush();

    const first = await threads({ view: 'open', briefFrom, limit: '1' });
    expect(first.brief?.receivedMail).toBe(true);
    expect(first.brief?.answered).toHaveLength(2);
    expect(first.brief?.answered).toEqual(
      expect.arrayContaining([
        { memberId: SAM, count: 2 },
        { memberId: ANA, count: 1 },
      ]),
    );
    expect(first.nextCursor).toBeTruthy();
    const second = await threads({
      view: 'open',
      briefFrom,
      limit: '1',
      cursor: first.nextCursor ?? '',
    });
    expect(second.items).toHaveLength(1);
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
    expect(second.items[0]).toHaveProperty('brief');
    expect(second).not.toHaveProperty('brief');
    const withoutWorkspaceBrief: Record<string, string>[] = [
      { view: 'mine', briefFrom },
      { view: 'open', briefFrom, lineId },
      { view: 'open' },
    ];
    for (const query of withoutWorkspaceBrief) {
      expect(await threads(query)).not.toHaveProperty('brief');
    }
  });

  it("marks a row's last item as mail and only counts mentions after the caller's last word", async () => {
    const fresh = await start('fresh-mention');
    const replied = await start('replied-after-mention');
    const noted = await start('noted-after-mention');
    await call('POST', `${BASE}/threads/${fresh.thread.id}/take`, {});
    const em = t.app.orm.em.fork();
    for (const [threadId, mentionAt, replyAt, noteAt] of [
      [fresh.thread.id, 12, 11, 10],
      [replied.thread.id, 10, 11, 9],
      [noted.thread.id, 10, 9, 11],
    ] as const) {
      em.create(NoteEntity, {
        accountId,
        threadId,
        authorId: SAM,
        text: 'Can you take this?',
        mentions: [member.id],
        createdAt: new Date(at(mentionAt)),
      });
      em.create(ItemEntity, {
        accountId,
        threadId,
        authorId: member.id,
        kind: 'message',
        direction: 'out',
        at: new Date(at(replyAt)),
      });
      em.create(NoteEntity, {
        accountId,
        threadId,
        authorId: member.id,
        text: 'Taking a look.',
        mentions: [],
        createdAt: new Date(at(noteAt)),
      });
    }
    await em.flush();

    const mine = await threads({ view: 'mine', briefFrom });
    const byId = new Map(mine.items.map((row) => [row.id, row.brief]));
    expect(byId.get(fresh.thread.id)).toEqual({ mail: true, mentioned: true });
    expect(byId.get(replied.thread.id)).toEqual({ mail: true, mentioned: false });
    expect(byId.get(noted.thread.id)).toEqual({ mail: true, mentioned: false });
    const regular = await threads({ view: 'mine' });
    expect(regular.items).toHaveLength(3);
    for (const row of regular.items) expect(row).not.toHaveProperty('brief');
  });
});

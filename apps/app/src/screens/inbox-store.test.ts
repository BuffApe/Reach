import { describe, expect, it } from 'vitest';
import { conversations } from '../../../../prototype/data/inbox-threads.ts';
import { countOf, lastAt, listOf, reminderDue, search } from '../../../../prototype/inbox-model.ts';
import { signerFor } from '../../../../prototype/inbox-page.ts';
import { aboutOf } from '../../../../prototype/inbox-rows.ts';
import { C, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import {
  type Inbox,
  type InboxAction,
  inboxScreen,
  morning,
  reduceInbox,
} from '../../../../prototype/inbox-store.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { noLook } from '../../../../prototype/look-store.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { inboxStates, isInboxState } from '../../../../prototype/seeds-inbox.ts';
import { reduce } from '../../../../prototype/store.ts';

const sign = signerFor(noLook);
const play = (b: Inbox, ...actions: InboxAction[]) =>
  actions.reduce((x, a) => reduceInbox(x, a, sign), b);
const conv = (b: Inbox, id: string) => b.convs.find((x) => x.id === id);
const on = (id: string, act: Extract<InboxAction, { type: 'inbox-thread' }>['act']) =>
  ({ type: 'inbox-thread', id, act }) as const;
const asSam: InboxAction = { type: 'inbox-as', as: 'sam' };
/** Priya's tags question, to hello@: Maya holds it, and the team's address can be handed. */
const TAGS = 'conversation-priya-tags';

describe('the inbox counts from one model (J10, C-020)', () => {
  it('For me has 4 and Shared 7, and every view says the same number its list shows', () => {
    const want = {
      'for-me': 4,
      shared: 7,
      everything: 11,
      maya: 3,
      sam: 1,
      hello: 5,
      support: 2,
      snoozed: 2,
      done: 3,
      // Sent lists what the team wrote; Drafts are the slice's own, not conversations (C-111).
      sent: 8,
      drafts: 0,
      spam: 2,
    } as const;
    for (const [key, n] of Object.entries(want)) {
      const k = key as keyof typeof want;
      expect(countOf(conversations, k, 'maya'), key).toBe(n);
      expect(listOf(conversations, k, 'maya'), key).toHaveLength(n);
    }
  });

  it('lists the newest first, and For me is what is hers or mentions her', () => {
    const ids = listOf(conversations, 'for-me', 'maya').map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining([C.priya, C.wen, C.lena, C.omar]));
    const shared = listOf(conversations, 'shared', 'maya');
    const at = shared.map((x) => lastAt(x).at);
    expect([...at].sort().reverse()).toEqual(at);
  });

  it('finds the investor she met at demo day in plain words, and nothing for words in no email', () => {
    const found = search(conversations, 'the investor I met at demo day', aboutOf(commonFor()));
    expect(found[0]?.conversation.id).toBe(C.priya);
    expect(search(conversations, 'a submarine in winter', aboutOf(commonFor()))).toEqual([]);
  });
});

describe('who holds a conversation (C-021, Q9)', () => {
  it('"I\'m on it" holds what nobody holds, with Undo', () => {
    const b = play(morning, { type: 'inbox-open', id: C.hana }, on(C.hana, { kind: 'hold' }));
    expect(conv(b, C.hana)?.holder).toBe('maya');
    expect(b.toast).toEqual({ kind: 'held' });
    expect(conv(play(b, { type: 'inbox-undo' }), C.hana)?.holder).toBeNull();
  });

  it('mail to her own address is hers from the start: the bar tells Sam, and it is not handed', () => {
    for (const id of [C.priya, C.wen]) expect(conv(morning, id)?.holder).toBe('maya');
    for (const kind of ['hold', 'take'] as const) {
      const b = play(morning, asSam, on(C.priya, { kind }));
      expect(conv(b, C.priya)?.holder, kind).toBe('maya');
      expect(b.denied, kind).toBe(true);
      // The bar says whose it is: no toast says it again (INBOX-13).
      expect(b.toast, kind).toBeNull();
    }
    const kept = play(morning, on(C.wen, { kind: 'hand' }));
    expect(kept.convs).toEqual(morning.convs);
  });

  it('the first to pick it up holds it: the second is told', () => {
    const b = play(
      morning,
      on(C.tomas, { kind: 'mate-holds', mate: 'sam' }),
      on(C.tomas, { kind: 'hold' }),
    );
    expect(conv(b, C.tomas)?.holder).toBe('sam');
    expect(b.raced).toBe(true);
  });

  it('the owner takes back any; a teammate only what nobody holds', () => {
    const took = play(morning, on(C.omar, { kind: 'take' }));
    expect(conv(took, C.omar)?.holder).toBe('maya');
    expect(conv(took, C.omar)?.events.at(-1)).toMatchObject({ kind: 'took', other: 'sam' });
    const denied = play(morning, asSam, on(C.wen, { kind: 'take' }));
    expect(conv(denied, C.wen)?.holder).toBe('maya');
    expect(denied.denied).toBe(true);
    const free = play(morning, asSam, on(C.hana, { kind: 'take' }));
    expect(conv(free, C.hana)?.holder).toBe('sam');
  });

  it('hands over in one step; handing her own to the one who has it says nothing', () => {
    const b = play(morning, on(TAGS, { kind: 'hand' }));
    expect(conv(b, TAGS)?.holder).toBe('sam');
    expect(b.toast).toEqual({ kind: 'handed', count: 1, to: 'sam' });
    const free = play(morning, asSam, on(C.hana, { kind: 'hand' }));
    expect(conv(free, C.hana)?.holder).toBe('maya');
    const same = play(morning, asSam, on(TAGS, { kind: 'hand' }));
    expect(same.convs).toEqual(morning.convs);
    expect(same.toast).toBeNull();
  });

  it('a watcher reads and writes notes, and holds nothing', () => {
    let b = play(morning, { type: 'inbox-as', as: 'watcher' }, { type: 'inbox-open', id: C.omar });
    expect(b.mode).toBe('note');
    b = play(b, { type: 'inbox-mode', mode: 'reply' }, on(C.omar, { kind: 'hold' }));
    expect(b.mode).toBe('note');
    expect(conv(b, C.omar)?.holder).toBe('sam');
    b = play(b, { type: 'inbox-draft', text: 'Worth a call, I think.' }, { type: 'inbox-send' });
    expect(conv(b, C.omar)?.notes.at(-1)).toMatchObject({ by: 'ali' });
    expect(conv(b, C.omar)?.messages).toHaveLength(1);
  });
});

describe('done, snooze and selection (C-020, C-021)', () => {
  it('two chosen are done at once, and Undo puts both back', () => {
    const b = play(morning, { type: 'inbox-bulk', action: 'done', ids: [C.priya, C.wen] });
    expect(b.convs.filter((x) => x.state === 'done')).toHaveLength(5);
    expect(b.toast).toEqual({ kind: 'done', count: 2 });
    expect(play(b, { type: 'inbox-undo' }).convs).toEqual(morning.convs);
  });

  it('snoozing asks until when, leaves the thread and comes back then', () => {
    const until = '2026-11-26T13:00:00.000Z';
    let b = play(morning, { type: 'inbox-bulk', action: 'snooze', ids: [C.omar] });
    expect(b.sheet).toBe('snooze');
    b = play(b, { type: 'inbox-snooze', until });
    expect(conv(b, C.omar)).toMatchObject({ state: 'snoozed', snoozedUntil: until });
    expect(countOf(b.convs, 'for-me', 'maya')).toBe(3);
    expect(b.toast).toEqual({ kind: 'snoozed', until, count: 1 });
  });

  it('a thread done from its head goes back to the list it came from', () => {
    const open = play(morning, { type: 'inbox-open', id: C.priya });
    const a = on(C.priya, { kind: 'done' });
    const b = play(open, a);
    expect(b.open).toBeNull();
    expect(inboxScreen(a, b)).toBe('inbox-view');
    const found = play(morning, { type: 'inbox-search' }, { type: 'inbox-open', id: C.priya });
    expect(inboxScreen({ type: 'inbox-back' }, play(found, { type: 'inbox-back' }))).toBe(
      'inbox-search',
    );
  });
});

describe('writing back (C-020, C-114, C-116)', () => {
  const open = play(
    morning,
    { type: 'inbox-view', view: 'for-me' },
    { type: 'inbox-open', id: C.priya },
  );

  it('a reply goes from the address the mail came to, signed, and picks it up', () => {
    const b = play(open, { type: 'inbox-draft', text: 'Hi Priya.' }, { type: 'inbox-send' });
    const last = conv(b, C.priya)?.messages.at(-1);
    expect(last?.from).toBe('maya');
    expect(last?.body).toBe(`Hi Priya.\n\n${sign('maya', 'maya')}`);
    expect(sign('maya', 'maya')).not.toBe('');
    expect(conv(b, C.priya)?.holder).toBe('maya');
    expect(b.sent).toBe(true);
    expect(play(b, { type: 'inbox-undo' }).convs).toEqual(open.convs);
  });

  it('nothing empty is sent', () => {
    expect(play(open, { type: 'inbox-draft', text: '  ' }, { type: 'inbox-send' })).toEqual(
      play(open, { type: 'inbox-draft', text: '  ' }),
    );
  });

  it('asks before a second reply when Sam replied a minute ago, and can still send', () => {
    let b = play(morning, { type: 'inbox-open', id: C.dana }, on(C.dana, { kind: 'mate-sends' }));
    b = play(b, { type: 'inbox-draft', text: 'Hi Dana.' }, { type: 'inbox-send' });
    expect(b.asking).toBe(true);
    expect(conv(b, C.dana)?.messages.at(-1)?.from).toBe('sam');
    expect(play(b, { type: 'inbox-ask-cancel' }).asking).toBe(false);
    b = play(b, { type: 'inbox-send-anyway' });
    expect(conv(b, C.dana)?.messages.at(-1)?.from).toBe('maya');
  });

  it('a note mentions Sam with "@", only the team sees it, and his phone buzzes', () => {
    let b = play(
      open,
      { type: 'inbox-mode', mode: 'note' },
      { type: 'inbox-draft', text: 'Thanks, @' },
    );
    b = play(b, { type: 'inbox-mention', who: 'sam' });
    expect(b.draft).toBe('Thanks, @Sam ');
    b = play(b, { type: 'inbox-draft', text: `${b.draft}can you take the second question?` });
    b = play(b, { type: 'inbox-send' });
    expect(conv(b, C.priya)?.notes.at(-1)?.body).toBe(
      'Thanks, @Sam can you take the second question?',
    );
    expect(b.toast).toEqual({ kind: 'noted', mentioned: 'sam' });
  });

  it('a reminder with no reply comes back, and she can cancel it', () => {
    const lena = conv(morning, C.lena);
    expect(lena && reminderDue(lena, morning.now)).toBe(true);
    const b = play(morning, on(C.lena, { kind: 'cancel-reminder' }));
    expect(conv(b, C.lena)?.remindAt).toBeUndefined();
    expect(b.toast).toEqual({ kind: 'reminder' });
  });
});

describe('the inbox states and journeys', () => {
  it('every state is listed, seeds the page and opens what its script opens', () => {
    expect(inboxStates.map((s) => s.key).sort()).toEqual(Object.keys(scripts).sort());
    expect(isInboxState('section-inbox')).toBe(false);
    for (const { key } of inboxStates) {
      const page = seed(key);
      const { inbox, screen } = playInbox(scripts[key], sign);
      expect(page.screen, key).toBe(screen);
      expect(page.inbox.open, key).toBe(inbox.open);
    }
    expect(seed('inbox-offline').net).toBe('offline');
    expect(seed('inbox-nothing').inbox.convs).toEqual([]);
  });

  for (const key of ['j3-inbox', 'j10-inbox']) {
    it(`${key}: every step lands on its screen`, () => {
      const j = journeys.find((x) => x.key === key);
      expect(j).toBeDefined();
      let page = seed(j?.base ?? 'inbox-views');
      j?.steps.forEach((step, i) => {
        page = step.actions.reduce(reduce, page);
        expect(page.screen, `${key} step ${i + 1}`).toBe(step.screen);
      });
    });
  }
});

import { describe, expect, it, vi } from 'vitest';
import { aiMorning } from '../../../../prototype/ai-scripts.ts';
import { aiDrafts, aiFors } from '../../../../prototype/data/inbox-ai.ts';
import { conversations } from '../../../../prototype/data/inbox-threads.ts';
import { meOf } from '../../../../prototype/inbox-model.ts';
import { mayAsFor, signerOf } from '../../../../prototype/inbox-page.ts';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import {
  baseOf,
  type InboxState,
  mayAsOfScript,
  playInbox,
  scripts,
} from '../../../../prototype/inbox-scripts.ts';
import { type Inbox, reduceInbox } from '../../../../prototype/inbox-store.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { MARCUS_YEARLY } from '../../../../prototype/reply-scripts.ts';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed, states } from '../../../../prototype/seeds.ts';
import { noSendAs } from '../../../../prototype/sendas-store.ts';
import { type Page, reduce } from '../../../../prototype/store.ts';
import { ownerOf } from '../../../../prototype/write-model.ts';
import { yesToday } from '../../../../prototype/write-scripts.ts';

/** What the team had sent before any state or journey played: the data's own mail. */
const before = new Set(conversations.flatMap((c) => c.messages.map((m) => m.id)));

/**
 * The critique's first three rows (J3, J10, C-113): a member sends only from a shared address,
 * his own, or one with a yes in force; every send as the owner is in her record; and mail to
 * someone's own address is theirs, never held or taken by a teammate.
 */
function holds(page: Page, where: string) {
  for (const c of page.inbox.convs) {
    const owner = ownerOf(c.to);
    if (!owner) continue;
    expect(c.holder, `${where}: ${c.id} on ${c.to}@ held by another`).toBe(owner);
    for (const m of c.messages) {
      if (m.from === 'them' || m.from === owner || before.has(m.id)) continue;
      expect(m.as, `${where}: ${m.from} sent from ${c.to}@ not as its owner`).toBe(owner);
      const used = page.sendAs.uses.some((u) => u.to === c.with && u.at === m.at);
      expect(used, `${where}: ${m.from} sent as ${owner} with no use in her record`).toBe(true);
    }
  }
}

describe('who sends from an address, and who holds its mail (J3, J10, C-113)', () => {
  it('holds in every named state', () => {
    for (const s of states) holds(seed(s.key), s.key);
  });

  for (const j of journeys) {
    it(`${j.key}: holds after every step`, () => {
      let page = seed(j.base);
      holds(page, `${j.key} base`);
      j.steps.forEach((step, i) => {
        page = step.actions.reduce(reduce, page);
        holds(page, `${j.key} step ${i + 1}`);
      });
    });
  }

  it('with her yes, Sam’s reply on maya@ goes as Maya, signed as her, and is in her record', () => {
    const page = seed('inbox-reply-as');
    const c = page.inbox.convs.find((x) => x.id === MARCUS_YEARLY);
    const m = c?.messages.at(-1);
    const hers = signerOf(page)('maya', 'maya');
    expect(m).toMatchObject({ from: 'sam', as: 'maya' });
    expect(hers).not.toBe('');
    expect(m?.body.endsWith(hers)).toBe(true);
    expect(page.sendAs.uses.at(-1)).toMatchObject({
      to: 'Marcus Bell',
      subject: expect.any(String),
    });
  });

  it('a new email as her is a use too, the moment it goes', () => {
    const page = seed('inbox-write-as');
    const sent = reduce(page, { type: 'inbox-write-send' });
    expect(sent.sendAs.uses).toHaveLength(page.sendAs.uses.length + 1);
    expect(sent.sendAs.uses.at(-1)).toMatchObject({
      to: 'Marcus Bell',
      subject: 'Your yearly plan',
    });
  });

  it('once her yes ends, his reply on her mail is a note, and says only Maya sends from it', () => {
    const ended = mayAsFor({ ...noSendAs, grants: [yesToday] }, '2026-11-21T00:00:00.000Z');
    const open = playInbox(
      {
        actions: [
          { type: 'inbox-as', as: 'sam' },
          { type: 'inbox-open', id: MARCUS_YEARLY },
          { type: 'inbox-mode', mode: 'reply' },
          { type: 'inbox-draft', text: 'Hi Marcus, it is on your account now.' },
        ],
      },
      sign,
    );
    const thread = inboxPropsOf(
      open.inbox,
      open.screen,
      'phone',
      sign,
      commonFor(),
      vi.fn(),
      ended,
    ).thread;
    expect(open.inbox.mode).toBe('note');
    expect(thread?.composer.canReply).toBe(false);
    expect(thread?.composer.onlyOwner).toEqual({ name: 'Maya', address: 'maya@' });
    const tried = reduceInbox(open.inbox, { type: 'inbox-send' }, sign, ended);
    const c = tried.convs.find((x) => x.id === MARCUS_YEARLY);
    expect(c?.messages).toEqual(conversations.find((x) => x.id === MARCUS_YEARLY)?.messages);
    expect(c?.notes.at(-1)).toMatchObject({ by: 'sam' });
  });
});

/** Her own sends: the composer's Send, and Send anyway. Every draft goes by these (Suggest). */
const SENDS = new Set(['inbox-send', 'inbox-send-anyway']);

/** The team's messages that carry an AI draft's words, by id. */
const drafted = (b: Inbox) =>
  new Set(
    b.convs.flatMap((c) =>
      c.messages
        .filter(
          (m) =>
            m.from !== 'them' && aiDrafts.some((d) => d.conv === c.id && m.body.startsWith(d.body)),
        )
        .map((m) => m.id),
    ),
  );

/** No action but her own send puts a draft's words in a sent message. */
function notAlone(before: Inbox, type: string, after: Inbox, where: string): number {
  const now = drafted(after);
  if (SENDS.has(type)) return now.size;
  const had = drafted(before);
  for (const id of now) expect(had.has(id), `${where}: ${type} sent the AI's draft`).toBe(true);
  return now.size;
}

describe('the AI never sends by itself (C-022)', () => {
  it('in every named state, action by action', () => {
    let seen = 0;
    for (const s of states) {
      const script = scripts[s.key as InboxState];
      if (!script) continue;
      const mayAs = mayAsOfScript(script);
      let b = baseOf(script);
      for (const a of script.actions) {
        const next = reduceInbox(b, a, sign, mayAs);
        seen += notAlone(b, a.type, next, s.key);
        b = next;
      }
    }
    // Not vacuous: her own Send does put a draft out in some state.
    expect(seen).toBeGreaterThan(0);
  });

  for (const j of journeys) {
    it(`${j.key}: after every action`, () => {
      let page = seed(j.base);
      j.steps.forEach((step, i) => {
        for (const a of step.actions) {
          const next = reduce(page, a);
          notAlone(page.inbox, a.type, next.inbox, `${j.key} step ${i + 1}`);
          page = next;
        }
      });
    });
  }
});

const holderOn = (b: Inbox, id: string) => b.convs.find((c) => c.id === id)?.holder ?? null;

/** The mail an answer or a send picks up: the suggestion's, or the open thread a reply went on. */
function pickedUp(before: Inbox, a: { type: string }, after: Inbox): string | undefined {
  const x = a as { type: string; id?: string; yes?: boolean };
  if (x.type === 'inbox-ai-for') {
    return x.yes ? after.ai.fors.find((f) => f.id === x.id)?.conv : undefined;
  }
  if (!SENDS.has(x.type) || !before.open) return undefined;
  const count = (b: Inbox) => b.convs.find((c) => c.id === before.open)?.messages.length ?? 0;
  return count(after) > count(before) ? before.open : undefined;
}

/**
 * One holder (Q9, J3, J10): "For you? Yes", "For Sam? Yes" and a reply each leave the mail with
 * exactly one holder, and a reply never moves it from someone who already held it.
 */
function oneHolder(before: Inbox, a: { type: string }, after: Inbox, where: string): string {
  const id = pickedUp(before, a, after);
  if (!id) return '';
  const was = holderOn(before, id);
  const now = holderOn(after, id);
  expect(now, `${where}: ${a.type} left ${id} with no holder`).not.toBeNull();
  if (was && SENDS.has(a.type))
    expect(now, `${where}: ${a.type} moved ${id} from ${was}`).toBe(was);
  return a.type;
}

describe('one person holds a conversation (Q9, C-022)', () => {
  it('in every named state and every journey, action by action', () => {
    const kinds = new Set<string>();
    for (const s of states) {
      const script = scripts[s.key as InboxState];
      if (!script) continue;
      const mayAs = mayAsOfScript(script);
      let b = baseOf(script);
      for (const a of script.actions) {
        const next = reduceInbox(b, a, sign, mayAs);
        kinds.add(oneHolder(b, a, next, s.key));
        b = next;
      }
    }
    for (const j of journeys) {
      let page = seed(j.base);
      j.steps.forEach((step, i) => {
        for (const a of step.actions) {
          const next = reduce(page, a);
          kinds.add(oneHolder(page.inbox, a, next.inbox, `${j.key} step ${i + 1}`));
          page = next;
        }
      });
    }
    // Not vacuous: answers and sends both happen somewhere.
    expect(kinds).toContain('inbox-ai-for');
    expect(kinds).toContain('inbox-send');
  });

  it('For Sam? Yes makes it his, and her reply after leaves it his', () => {
    const forSam = aiFors.find((f) => f.mate === 'sam');
    let b = reduceInbox(aiMorning, { type: 'inbox-open', id: forSam?.conv ?? '' }, sign);
    b = reduceInbox(b, { type: 'inbox-ai-for', id: forSam?.id ?? '', yes: true }, sign);
    expect(holderOn(b, forSam?.conv ?? '')).toBe('sam');
    b = reduceInbox(b, { type: 'inbox-draft', text: 'Hi Kofi, looking now.' }, sign);
    b = reduceInbox(b, { type: 'inbox-send' }, sign);
    expect(holderOn(b, forSam?.conv ?? '')).toBe('sam');
  });

  it('For you? Yes makes it hers, and Sam answering after leaves it hers', () => {
    const forMe = aiFors.find((f) => f.mate === 'maya');
    let b = reduceInbox(aiMorning, { type: 'inbox-ai-for', id: forMe?.id ?? '', yes: true }, sign);
    expect(holderOn(b, forMe?.conv ?? '')).toBe('maya');
    b = reduceInbox(
      b,
      { type: 'inbox-thread', id: forMe?.conv ?? '', act: { kind: 'mate-sends' } },
      sign,
    );
    expect(holderOn(b, forMe?.conv ?? '')).toBe('maya');
  });
});

/**
 * A mail a teammate holds never shows her the accent (INBOX-03): its draft is never hers to use or
 * send ("Use this draft", "Send to Kofi"), only who has it, quietly, with Put it away.
 */
describe('a mail a teammate holds never shows her the accent (INBOX-03)', () => {
  it('in every named state with a thread open', () => {
    let held = 0;
    for (const s of states) {
      const script = scripts[s.key as InboxState];
      if (!script) continue;
      const { inbox, screen } = playInbox(script, sign);
      const open = inbox.convs.find((c) => c.id === inbox.open);
      const me = meOf(inbox.as);
      if (!open?.holder || me === null || open.holder === me) continue;
      const props = inboxPropsOf(inbox, screen, 'phone', sign, commonFor(), vi.fn());
      const draft = props.thread?.ai?.draft;
      if (!draft) continue;
      expect(draft.state, `${s.key}: her accent on mail ${open.holder} holds`).not.toBe('ready');
      expect(draft.ask, `${s.key}: one tap sends mail ${open.holder} holds`).toBeUndefined();
      held += 1;
    }
    // Not vacuous: "For Sam? Yes" leaves Kofi's draft on a mail Sam holds.
    expect(held).toBeGreaterThan(0);
  });
});

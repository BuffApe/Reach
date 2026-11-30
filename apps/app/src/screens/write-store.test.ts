import { describe, expect, it } from 'vitest';
import { investorAddress } from '../../../../prototype/data/inbox-drafts.ts';
import { conversations } from '../../../../prototype/data/inbox-threads.ts';
import { landInbox } from '../../../../prototype/inbox-lands.ts';
import { reminderDue } from '../../../../prototype/inbox-model.ts';
import { mayAsFor, signerFor } from '../../../../prototype/inbox-page.ts';
import { C, mayAsOfScript, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import {
  type Inbox,
  type InboxAction,
  morning,
  reduceInbox,
} from '../../../../prototype/inbox-store.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { noLook } from '../../../../prototype/look-store.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { noSendAs } from '../../../../prototype/sendas-store.ts';
import { reduce } from '../../../../prototype/store.ts';
import { fromChoices, never, suggestions } from '../../../../prototype/write-model.ts';
import {
  IN_3_DAYS,
  investor,
  MONDAY,
  MONDAY_LATER,
  yesToday,
} from '../../../../prototype/write-scripts.ts';

const sign = signerFor(noLook);
const play = (b: Inbox, ...actions: InboxAction[]) =>
  actions.reduce((x, a) => reduceInbox(x, a, sign), b);
const SEND: InboxAction = { type: 'inbox-write-send' };
const draftOf = (b: Inbox) => b.drafts.find((d) => d.id === b.writing?.draft);
const first = `conversation-new-${conversations.length + 1}`;

describe('the new email (C-111)', () => {
  it('opens a draft and saves each word as she types, with where she started it', () => {
    const b = play(morning, { type: 'inbox-new', on: 'computer' }, ...investor.slice(1));
    const d = draftOf(b);
    expect(d).toMatchObject({
      to: [investorAddress],
      subject: 'Good to meet you at demo day',
      started: 'computer',
      by: 'maya',
      from: 'maya',
    });
    expect(b.drafts).toHaveLength(morning.drafts.length + 1);
  });

  it('closing keeps the draft and says so; an empty one is let go', () => {
    const kept = play(morning, ...investor, { type: 'inbox-write-close' });
    expect(kept.writing).toBeNull();
    expect(kept.toast).toEqual({ kind: 'kept' });
    expect(kept.drafts).toHaveLength(morning.drafts.length + 1);
    const empty = play(morning, { type: 'inbox-new' }, { type: 'inbox-write-close' });
    expect(empty.drafts).toEqual(morning.drafts);
    expect(empty.toast).toBeNull();
  });

  it('To suggests her people by any word of their name, then the address she typed', () => {
    expect(suggestions('ra', [])).toContain('Ravi Menon');
    expect(suggestions('r', [])).toEqual([]);
    expect(suggestions(investorAddress, [])).toEqual([investorAddress]);
    expect(suggestions('ravi', ['Ravi Menon'])).not.toContain('Ravi Menon');
  });

  it('sends as a new conversation from her address, signed, and makes the address a person', () => {
    const b = play(morning, ...investor, SEND);
    const conv = b.convs[0];
    expect(conv?.id).toBe(first);
    expect(conv).toMatchObject({ with: investorAddress, to: 'maya', holder: 'maya' });
    expect(conv?.messages[0]?.body).toContain('Could we find 30 minutes');
    expect(b.added).toEqual([investorAddress]);
    expect(b.toast).toEqual({ kind: 'sent', to: investorAddress, fresh: true });
    expect(b.drafts).toEqual(morning.drafts);
  });

  it('Undo takes the send back, and the email is open again as it was', () => {
    const before = play(morning, ...investor);
    const b = play(before, SEND, { type: 'inbox-undo' });
    expect(b.convs).toEqual(morning.convs);
    expect(b.writing).toEqual(before.writing);
    expect(b.added).toEqual([]);
  });

  it('Bcc is never on the mail the others see; Cc is', () => {
    const b = play(
      morning,
      ...investor,
      { type: 'inbox-write-field', field: 'cc' },
      { type: 'inbox-write-add', who: 'Ravi Menon' },
      { type: 'inbox-write-field', field: 'bcc' },
      { type: 'inbox-write-add', who: 'Omar Haddad' },
      SEND,
    );
    const m = b.convs[0]?.messages[0];
    expect(m?.cc).toEqual(['Ravi Menon']);
    expect(JSON.stringify(b.convs[0])).not.toContain('Omar Haddad');
  });

  it('asks first when someone on it asked us to stop, and she decides', () => {
    const asked = playInbox(scripts['inbox-write-stop'], sign).inbox;
    expect(asked.writing?.asking).toBe(true);
    expect(asked.convs).toEqual(morning.convs);
    const anyway = play(asked, { type: 'inbox-write-send-anyway' });
    expect(anyway.convs[0]?.with).toBe('Hana Okafor');
    const not = play(asked, { type: 'inbox-write-ask-cancel' });
    expect(not.writing?.asking).toBe(false);
  });

  it('waits for a file still uploading, and never sends one too big', () => {
    const up = play(morning, ...investor, { type: 'inbox-write-attach', file: 'file-deck' });
    expect(play(up, SEND).convs).toEqual(morning.convs);
    const done = play(up, { type: 'inbox-write-uploaded' }, SEND);
    expect(done.convs[0]?.messages[0]?.files?.map((f) => f.id)).toEqual(['file-deck']);
    const big = play(morning, ...investor, { type: 'inbox-write-attach', file: 'file-demo' }, SEND);
    expect(big.convs).toEqual(morning.convs);
  });

  it('Send later keeps it in Drafts until its time, with Undo', () => {
    const b = play(morning, ...investor, { type: 'inbox-write-later', at: MONDAY }, SEND);
    expect(b.convs).toEqual(morning.convs);
    expect(b.writing).toBeNull();
    expect(b.toast).toEqual({ kind: 'scheduled', until: MONDAY });
    expect(b.drafts.at(-1)?.sendAt).toBe(MONDAY);
  });

  it('forwards from the address it came to, its files kept, linked to the first', () => {
    const fwd = playInbox(scripts['inbox-forward'], sign).inbox;
    const d = draftOf(fwd);
    expect(d?.subject).toBe('Fwd: Contractor agreement, final');
    expect(d?.files.map((f) => f.id)).toEqual(['wf1', 'wf2', 'wf3']);
    const b = play(fwd, SEND);
    expect(b.convs[0]?.forwardedFrom).toBe(C.wen);
    expect(b.convs[0]?.messages[0]?.forwarded).toBe(true);
  });

  it('a draft from Drafts opens where it was: a reply on its thread, a new email in the composer', () => {
    const reply = play(morning, { type: 'inbox-draft-open', id: 'draft-1' });
    expect(reply.open).toBe('conversation-marcus-quote');
    expect(reply.draft).toContain('Tuesday at 10');
    const mail = play(morning, { type: 'inbox-draft-open', id: 'draft-2' });
    expect(draftOf(mail)?.subject).toBe('Omar, meet Ravi');
  });

  it('a reply she types is a draft of its conversation, gone once sent', () => {
    const b = play(
      morning,
      { type: 'inbox-open', id: C.priya },
      { type: 'inbox-draft', text: 'Hi Priya, yes.', on: 'phone' },
    );
    expect(b.drafts.find((d) => d.conv === C.priya)?.body).toBe('Hi Priya, yes.');
    const sent = play(b, { type: 'inbox-send' });
    expect(sent.drafts.find((d) => d.conv === C.priya)).toBeUndefined();
  });

  it('closing goes back where it was opened; sending opens what it started', () => {
    const at = (actions: InboxAction[]) => playInbox({ actions }, sign).screen;
    expect(at([{ type: 'inbox-view', view: 'drafts' }, { type: 'inbox-new' }])).toBe('inbox-new');
    expect(
      at([{ type: 'inbox-view', view: 'drafts' }, ...investor, { type: 'inbox-write-close' }]),
    ).toBe('inbox-view');
    expect(at([...investor, SEND])).toBe('inbox-thread');
    const back = landInbox(
      { type: 'inbox-new' },
      morning,
      play(morning, { type: 'inbox-new' }),
      'inbox',
    );
    expect(back.inbox.writing?.back).toBe('inbox');
  });
});

describe('sending as a teammate (C-113)', () => {
  it('offers her address in From only while her yes holds', () => {
    const yes = mayAsFor({ ...noSendAs, grants: [yesToday] }, '2026-11-20T15:00:00Z');
    expect(fromChoices('sam', yes)).toContain('maya');
    expect(fromChoices('sam', never)).not.toContain('maya');
    expect(fromChoices('maya', never)).toEqual(['maya', 'hello', 'support']);
    const late = mayAsFor({ ...noSendAs, grants: [yesToday] }, '2026-11-21T00:00:00Z');
    expect(fromChoices('sam', late)).not.toContain('maya');
  });

  it('sends from her address as her, and says who sent it', () => {
    const script = scripts['inbox-write-as'];
    const b = reduceInbox(playInbox(script, sign).inbox, SEND, sign, mayAsOfScript(script));
    expect(b.convs[0]?.messages[0]).toMatchObject({ from: 'sam', as: 'maya' });
    expect(b.convs[0]?.to).toBe('maya');
    expect(b.convs[0]?.holder).toBe('maya');
  });

  it('without her yes, her address sends nothing: the draft stays', () => {
    const ready = playInbox(scripts['inbox-write-as'], sign).inbox;
    const b = reduceInbox(ready, SEND, sign, never);
    expect(b.convs).toEqual(ready.convs);
    expect(draftOf(b)?.from).toBe('maya');
  });
});

describe('remind me if no reply (C-116)', () => {
  it('only reminds her: nothing is sent to anyone, and it comes back when no one answered', () => {
    const b = play(morning, ...investor, { type: 'inbox-write-remind', at: IN_3_DAYS }, SEND);
    const conv = b.convs[0];
    expect(conv?.remindAt).toBe(IN_3_DAYS);
    expect(conv?.messages).toHaveLength(1);
    expect(conv && reminderDue(conv, b.now)).toBe(false);
    const monday = play(b, { type: 'inbox-clock', now: MONDAY_LATER });
    const due = monday.convs[0];
    expect(due && reminderDue(due, monday.now)).toBe(true);
    expect(due?.messages).toHaveLength(1);
  });

  it('a reply can carry one too, and reply all keeps everyone it went to', () => {
    const b = playInbox(scripts['inbox-reply-remind'], sign).inbox;
    expect(b.remind).toBe(IN_3_DAYS);
    const sent = play(b, { type: 'inbox-send' });
    const conv = sent.convs.find((x) => x.id === C.omar);
    expect(conv?.remindAt).toBe(IN_3_DAYS);
    expect(conv?.messages.at(-1)?.cc).toEqual(['Nadia Haddad']);
  });
});

describe('the new email in the prototype (C-111)', () => {
  it('the pen opens it as a task over the Inbox, and its journeys play to their screens', () => {
    const page = reduce(seed('inbox-views'), { type: 'inbox-new', on: 'phone' });
    expect(page.screen).toBe('inbox-new');
    for (const key of ['j10-investor', 'j10-forward', 'j10-reminder']) {
      const j = journeys.find((x) => x.key === key);
      expect(j, key).toBeDefined();
      let p = seed(j?.base ?? 'inbox-views');
      for (const step of j?.steps ?? []) {
        for (const a of step.actions) p = reduce(p, a);
        expect(p.screen, `${key}: ${step.caption}`).toBe(step.screen);
      }
    }
  });
});

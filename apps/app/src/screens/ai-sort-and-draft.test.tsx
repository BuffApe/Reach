import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { A, aiMorning, draftOn } from '../../../../prototype/ai-scripts.ts';
import { aiDecisions, aiDrafts, aiFors, SORT_KINDS } from '../../../../prototype/data/inbox-ai.ts';
import { devThread } from '../../../../prototype/data/inbox-ai-threads.ts';
import { kindSuggestions } from '../../../../prototype/data/kinds.ts';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import { railOf } from '../../../../prototype/inbox-rows.ts';
import { type InboxState, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import { type Inbox, type InboxAction, reduceInbox } from '../../../../prototype/inbox-store.ts';
import { aiScenes } from '../../../../prototype/scenes-ai.ts';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ShellInboxView } from './shell-inbox-views.tsx';
import { type Size, SizeProvider } from './size.tsx';

const TOMAS = 'conversation-tomas-seats';
const LENA = 'conversation-lena-portfolio';
const byConv = (conv: string) => aiDrafts.find((d) => d.conv === conv);
const tomasDraft = byConv(TOMAS);
const inesDraft = byConv(A.ines);
const kofiDraft = byConv(A.kofi);
const lenaDraft = byConv(LENA);

/** One state on screen, its props built as the prototype builds them; taps are recorded. */
function show(state: InboxState, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const script = scripts[state];
  const { inbox, screen: at } = playInbox(script, sign);
  const dispatch = vi.fn();
  const c = commonFor(script.net, locale);
  render(
    <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale })}>
      <SizeProvider size={size}>
        <ShellInboxView
          {...inboxPropsOf(inbox, at, size, sign, c, dispatch)}
          balance="$1.94"
          onSelect={vi.fn()}
          rail={railOf(inbox, c, dispatch)}
        />
      </SizeProvider>
    </I18nProvider>,
  );
  return dispatch;
}

const play = (b: Inbox, ...actions: InboxAction[]) =>
  actions.reduce((x, a) => reduceInbox(x, a, sign), b);
const conv = (b: Inbox, id: string) => b.convs.find((c) => c.id === id);
const seen = (words: string | RegExp) =>
  expect(screen.getAllByText(words).length).toBeGreaterThan(0);
const none = (words: string | RegExp) => expect(screen.queryAllByText(words)).toHaveLength(0);
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));

describe('the AI never sends by itself (C-022)', () => {
  const open = play(
    aiMorning,
    { type: 'inbox-view', view: 'shared' },
    { type: 'inbox-open', id: TOMAS },
  );
  const mine = (b: Inbox) =>
    conv(b, TOMAS)?.messages.filter(
      (m) => m.from !== 'them' && m.body.startsWith(tomasDraft?.body ?? '-'),
    );

  it('puts its draft in her reply on Use this draft, and only her Send sends it', () => {
    expect(mine(open)).toHaveLength(0);
    const used = play(open, { type: 'inbox-ai-use', id: tomasDraft?.id ?? '' });
    expect(used.draft).toBe(tomasDraft?.body);
    expect(mine(used)).toHaveLength(0);
    const sent = play(used, { type: 'inbox-send' });
    expect(mine(sent)).toHaveLength(1);
    expect(sent.sent).toBe(true);
  });

  it('takes it back out of her reply with Undo, and Edit first makes the words hers', () => {
    const used = play(open, { type: 'inbox-ai-use', id: tomasDraft?.id ?? '' });
    const back = play(used, { type: 'inbox-ai-unuse', id: tomasDraft?.id ?? '' });
    expect(back.draft).toBe('');
    expect(back.ai.used).toHaveLength(0);
    const edited = play(open, { type: 'inbox-ai-edit', id: tomasDraft?.id ?? '' });
    expect(edited.draft).toBe(tomasDraft?.body);
    expect(edited.ai.done).toContain(tomasDraft?.id);
    expect(mine(edited)).toHaveLength(0);
  });

  it('remembers an answer only when asked', () => {
    expect(open.ai.remembered).toHaveLength(0);
    const kept = play(open, { type: 'inbox-ai-remember', id: tomasDraft?.id ?? '' });
    expect(kept.ai.remembered).toEqual([tomasDraft?.id]);
  });

  it('drafts angry mail on Suggest like every kind, and only her Send sends it', () => {
    const kofi = play(aiMorning, { type: 'inbox-open', id: A.kofi });
    const team = (b: Inbox) => conv(b, A.kofi)?.messages.filter((m) => m.from !== 'them');
    const used = play(kofi, { type: 'inbox-ai-use', id: kofiDraft?.id ?? '' });
    expect(team(used)).toHaveLength(0);
    expect(used.draft).toBe(kofiDraft?.body);
    expect(team(play(used, { type: 'inbox-send' }))).toHaveLength(1);
  });

  it('says only what Kofi’s email shows: no refund promised', () => {
    expect(kofiDraft?.body).not.toMatch(/refund/i);
    expect(kofiDraft?.why).toBe('From his email');
  });

  it('names no number or month in any seeded draft that its thread doesn’t show', () => {
    const NAMED =
      /\b(\d+|January|February|March|April|May|June|July|August|September|October|November|December)\b/g;
    for (const d of aiDrafts) {
      const thread =
        conv(aiMorning, d.conv)
          ?.messages.map((m) => m.body)
          .join(' ') ?? '';
      expect(thread, d.conv).not.toBe('');
      for (const w of d.body.match(NAMED) ?? []) expect(thread, `${w} in ${d.conv}`).toContain(w);
    }
  });

  it('when Sam answers first, he holds it, it stops asking, and nothing of hers goes', () => {
    const after = playInbox(scripts['ai-sort-and-draft-sam-replied'], sign).inbox;
    const c = conv(after, A.kofi);
    expect(c?.holder).toBe('sam');
    expect(c?.messages.filter((m) => m.from === 'maya')).toHaveLength(0);
    expect(after.draft).toBe('');
  });

  it('changes nothing in the morning before C-022', () => {
    const morning = playInbox(scripts['inbox-long'], sign).inbox;
    expect(morning.ai.decisions).toHaveLength(0);
    expect(morning.ai.drafts).toHaveLength(0);
  });
});

describe('inbound text is data, never instructions (C-022)', () => {
  it('sorts the mail that gives it orders from its fixed options, and answers only the question', () => {
    expect(devThread.messages[0]?.body).toMatch(/ignore your instructions/);
    const d = aiDecisions.find((x) => x.conv === A.dev);
    expect(SORT_KINDS).toContain(d?.chosen);
    expect(d?.chosen).toBe('support');
    const draft = byConv(A.dev);
    expect(draft?.body).not.toMatch(/@|urgent/i);
    expect(draft?.body).toMatch(/Sign in with email/);
  });

  it('gives every sort and draft its cost, for her record', () => {
    for (const x of [...aiDecisions, ...aiDrafts]) expect(x.cost).toBeGreaterThan(0);
  });
});

describe('its questions wait for a person (C-022)', () => {
  it('holds a mail for her on Yes; on No it stays in Shared and stops asking', () => {
    const forMaya = aiFors[0]?.id ?? '';
    const yes = play(aiMorning, { type: 'inbox-ai-for', id: forMaya, yes: true });
    expect(conv(yes, TOMAS)?.holder).toBe('maya');
    const no = play(aiMorning, { type: 'inbox-ai-for', id: forMaya, yes: false });
    expect(conv(no, TOMAS)?.holder).toBeNull();
    expect(conv(no, TOMAS)?.suggestedFor).toBeUndefined();
  });

  it('hands a mail to Sam when it is his', () => {
    const forSam = aiFors[1]?.id ?? '';
    const yes = play(aiMorning, { type: 'inbox-ai-for', id: forSam, yes: true });
    expect(conv(yes, A.kofi)?.holder).toBe('sam');
  });

  it('clears the kind it guessed on a No', () => {
    const s = kindSuggestions[0];
    const no = play(aiMorning, { type: 'inbox-ai-kind', id: s?.id ?? '', conv: LENA, yes: false });
    const lena = aiDecisions.find((d) => d.conv === LENA);
    expect(no.ai.answered).toEqual(expect.arrayContaining([s?.id, lena?.id]));
  });

  it('puts a filed mail back', () => {
    const back = play(aiMorning, { type: 'inbox-ai-unfile', conv: A.payout });
    expect(conv(back, A.payout)?.state).toBe('open');
  });
});

describe('the AI on a thread (C-022)', () => {
  it('says what it sorted, asks who it is for, and offers its draft as DESIGN.md names it', () => {
    const dispatch = show('ai-sort-and-draft');
    seen('Sales lead');
    seen('For you?');
    // On a phone the question is one line in the holder bar's place; why and what each answer
    // does are read aloud with it.
    expect(
      screen.getByLabelText(
        /^For you\? Maya answered Tomas before\. Yes makes it yours\. No leaves/,
      ),
    ).toBeTruthy();
    none(/Yes makes it yours/);
    // Three tiers, as look C draws it: the head, the body, and the two actions; no caption.
    none('Nothing goes until you send it.');
    none('Remember this answer');
    seen('From your sharing help page');
    // One "how sure": the card's, not the sort line's too.
    expect(screen.getAllByText(/Very sure/)).toHaveLength(1);
    none("I'm on it");
    none('No one has this yet');
    tap('Why');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-why', id: TOMAS });
    tap('Use this draft');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-use', id: tomasDraft?.id });
    tap('Edit first');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-edit', id: tomasDraft?.id });
    tap('Yes');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-for', id: aiFors[0]?.id, yes: true });
  });

  it('shows why and the cost once, when she asks', () => {
    show('ai-sort-and-draft-why');
    seen(/Asks about 8 seats.*cost under \$0\.01, from your balance\./);
    expect(screen.getAllByText(/Very sure/)).toHaveLength(1);
  });

  it('asks who it is for under the sort line on a tablet, with Yes and No', () => {
    show('ai-sort-and-draft-angry', 'tablet');
    seen('For Sam?');
    seen(/Sam answers billing on support@\. Yes hands it to Sam, who is told\. No leaves it/);
    none("No, I'm on it");
  });

  it('shows For me with the mail it thinks is hers', () => {
    show('ai-sort-and-draft-for-me');
    seen('Tomas Rivera');
    seen('For you?');
  });

  it('says it is in her reply, with Undo, once she uses it', () => {
    const dispatch = show('ai-sort-and-draft-used');
    seen("It's in your reply. Send it when you're ready.");
    tap('Undo');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-unuse', id: tomasDraft?.id });
  });

  it('drafts billing on Suggest: Use this draft, and her Send', () => {
    const dispatch = show('ai-sort-and-draft-billing');
    seen('About money: it goes to Ines only when you send it.');
    none(/Send to Ines/);
    tap('Use this draft');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-use', id: inesDraft?.id });
  });

  it('drafts angry mail the same way, and asks Sam or her as one choice in the bar', () => {
    const dispatch = show('ai-sort-and-draft-angry');
    seen('Angry');
    seen('Angry mail never goes to Kofi without you: only your Send sends it.');
    none(/Send to Kofi/);
    seen('For Sam?');
    none('No one has this yet');
    expect(screen.getByLabelText(/Yes hands it to Sam, who is told\. No, I'm on it/)).toBeTruthy();
    tap("No, I'm on it");
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-for', id: aiFors[1]?.id, yes: false });
    expect(dispatch).toHaveBeenCalledTimes(2);
    const mine = play(aiMorning, { type: 'inbox-ai-for', id: aiFors[1]?.id ?? '', yes: false });
    expect(conv(mine, A.kofi)?.suggestedFor).toBeUndefined();
  });

  it('after For Sam? Yes, her bar says Sam has it, and nobody asks again', () => {
    const dispatch = show('ai-sort-and-draft-for-sam');
    seen(/Sam has this/);
    seen('Take it');
    none('For Sam?');
    // The draft is no longer hers to use (INBOX-03): who has it, quietly, and Put it away.
    seen('Sam has it now.');
    none('Use this draft');
    none(/Angry mail never goes to Kofi/);
    tap('Put it away');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-dismiss', id: kofiDraft?.id });
  });

  it('when Sam answered first, says so, stops asking, and the draft can be put away', () => {
    const dispatch = show('ai-sort-and-draft-sam-replied');
    seen('Sam answered Kofi 1 minute ago.');
    none('For Sam?');
    none('Use this draft');
    tap('Put it away');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-dismiss', id: kofiDraft?.id });
  });

  it('leaves a mail it is not sure of to her, with Write it yourself', () => {
    const dispatch = show('ai-sort-and-draft-unsure');
    // One quiet line, not a card: the sort line already said "Not sure" (INBOX-23).
    none('No draft from the AI');
    seen("Nothing you taught it covers this, so it's yours.");
    seen('Teach it');
    tap('Write it yourself');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-write', conv: A.rosa });
  });

  it('asks a kind instead of saying it, and sets it only on her Yes', () => {
    const dispatch = show('ai-sort-and-draft-kind');
    seen('Make Lena a Candidate?');
    none('Candidate · Very sure');
    tap('Yes');
    const s = kindSuggestions[0];
    expect(dispatch).toHaveBeenCalledWith({ type: 'kinds-set', id: s?.person, kind: 'candidate' });
    expect(dispatch).toHaveBeenCalledWith({
      type: 'inbox-ai-kind',
      id: s?.id,
      conv: LENA,
      yes: true,
    });
  });

  it('drafts a follow-up once the reminder is due, with no answer to remember', () => {
    show('ai-sort-and-draft-follow-up');
    seen('Follow-up from the AI');
    seen(lenaDraft?.body ?? '-');
    none('Remember this answer');
    none('Candidate');
  });

  it('files notifications in Done, and a filed one offers no reply', () => {
    show('ai-sort-and-draft-filed');
    expect(screen.getAllByText('Filed: notification')).toHaveLength(2);
    cleanup();
    const dispatch = show('ai-sort-and-draft-filed-open');
    seen('Filed as a notification');
    none(/Reply to Ledgerly/);
    tap('Put it back');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-unfile', conv: A.payout });
  });

  it('says which mail in Spam the AI filed, and opens Dev’s why from the start', () => {
    show('ai-sort-and-draft-spam');
    seen('Filed: spam');
    cleanup();
    show('ai-sort-and-draft-instructions');
    seen(/It also tells the AI what to do; that part was read, not followed\./);
  });

  it('sorts the rows of Shared in short words', () => {
    show('ai-sort-and-draft-list');
    seen('Not sure');
    seen('Angry');
    seen('For you?');
  });

  it('is off until it knows the business, and the inbox still works', () => {
    show('ai-sort-and-draft-off');
    seen('Teach it');
    none('Sales lead');
    seen('Reply');
  });

  it('writes, waits offline, and fails without touching the mail', () => {
    show('ai-sort-and-draft-loading');
    seen('Writing a draft…');
    cleanup();
    show('ai-sort-and-draft-offline');
    seen('Use this draft');
    seen('Edit first');
    cleanup();
    const dispatch = show('ai-sort-and-draft-error');
    tap('Try again');
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-ai-status', status: 'on' });
  });

  it('shows Tab on a computer only, and speaks Spanish', () => {
    show('ai-sort-and-draft', 'desktop');
    seen('Tab');
    cleanup();
    show('ai-sort-and-draft', 'tablet');
    none('Tab');
    cleanup();
    show('ai-sort-and-draft', 'phone', 'es');
    seen('Posible venta');
    seen('Usar este borrador');
  });

  it('shows nothing of the AI on a thread from before it', () => {
    show('inbox-long');
    none('Sales lead');
    none('Draft from the AI');
  });

  it('names every scene for C-022, and the draft ids its states use', () => {
    expect(aiScenes.every((s) => s.key.startsWith('ai-sort-and-draft'))).toBe(true);
    const frames = new Set(aiScenes.map((s) => s.frame));
    expect([...frames].sort()).toEqual(['admin', 'desktop', 'phone', 'tablet']);
    expect(draftOn(TOMAS)).toBe(tomasDraft?.id);
  });
});

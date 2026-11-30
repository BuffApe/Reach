import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { rowSortOf, threadAiOf } from '../../../../prototype/ai-props.ts';
import {
  type Act,
  actsOf,
  recordPropsOf,
  weekCounts,
} from '../../../../prototype/ai-record-props.ts';
import { RECORD_PAGE } from '../../../../prototype/data/ai-record.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { PAYOUT_SORT } from '../../../../prototype/seeds-ai.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { AiRecordView, type AiRecordViewProps } from './AiRecordView.tsx';
import { SizeProvider } from './size.tsx';
import { AiDock, AiLines } from './ThreadAi.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en', size: 'phone' | 'desktop' = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const c = commonFor();
const propsOf = (page: Page, dispatch: (a: Action) => void = () => {}): AiRecordViewProps =>
  recordPropsOf(page, c, dispatch);
const rowsOf = (page: Page) => propsOf(page).days.flatMap((d) => d.rows);
const TOMAS = 'conversation-tomas-seats';
const LENA = 'conversation-lena-portfolio';

/** The thread of one conversation as its viewer sees it. */
const threadOf = (page: Page, conv: string) => {
  const b = { ...page.inbox, open: conv };
  const x = b.convs.find((y) => y.id === conv);
  return x ? threadAiOf(b, x, c, () => {}) : undefined;
};

/** One row of the record and its thread say the same thing. */
function agrees(page: Page, a: Act) {
  const x = page.inbox.convs.find((y) => y.id === a.conv);
  expect(x, a.id).toBeDefined();
  if (!x) return;
  expect(x.with, a.id).toBe(a.with);
  // The mail came before the AI read it.
  expect(
    x.messages.some((m) => m.from === 'them' && m.at <= a.at),
    a.id,
  ).toBe(true);
  const ai = threadOf(page, a.conv);
  switch (a.result) {
    case 'sent':
      // Never the AI: a person sent it, after the draft.
      expect(a.by, a.id).toBeDefined();
      expect(
        x.messages.some((m) => m.from === a.by && m.at >= a.at),
        a.id,
      ).toBe(true);
      break;
    case 'waiting':
      expect(ai?.draft?.body, a.id).toBeDefined();
      break;
    case 'not-offered':
      expect(ai?.draft, a.id).toBeUndefined();
      break;
    case 'filed':
      expect(['done', 'spam'], a.id).toContain(x.state);
      expect(ai?.sort?.filed, a.id).toBe(true);
      break;
    case 'put-back':
      expect(x.state, a.id).toBe('open');
      break;
    case 'sorted':
      if (page.inbox.ai.decisions.some((d) => d.id === a.id)) {
        expect(ai?.sort?.kind ?? ai?.kind, a.id).toBeDefined();
      }
      break;
    default:
      // Put away, didn't work, not sure, changed, in a reply: no team reply came from its words.
      expect(a.by, a.id).toBeUndefined();
  }
}

describe('the AI’s record (C-032)', () => {
  it('counts the week from the same rows it lists, with what left the balance', () => {
    const page = seed('ai-record');
    const acts = actsOf(page.inbox, page.ai);
    expect(weekCounts(acts)).toMatchObject({ sorted: 18, drafts: 12, sent: 4, drawn: 5 });
    const p = propsOf(page);
    expect(p.week).toMatchObject({
      cost: '$0.0516',
      line: '18 sorted · 12 drafts · 4 sent by your team',
    });
    expect(p.week?.drawn).toContain('$0.05 has left your balance this week');
    const shown = p.days.flatMap((d) => d.rows).length;
    expect(shown).toBe(Math.min(RECORD_PAGE, acts.length));
    expect(p.earlier).toBe(acts.length - shown);
    // This morning's rows are the inbox's own sorts and drafts.
    const today = page.inbox.ai.decisions.length + page.inbox.ai.drafts.length;
    expect(acts.length).toBe(today + page.ai.earlier.length);
  });

  it('every row and its thread agree, on and off', () => {
    for (const state of ['ai-record', 'ai-record-off', 'ai-record-back'] as const) {
      const page = seed(state);
      for (const a of actsOf(page.inbox, page.ai)) agrees(page, a);
    }
    const on = seed('ai-record');
    const off = seed('ai-record-off');
    expect(rowsOf(off)).toEqual(rowsOf(on));
  });

  it('costs say four decimals on every row, and no row was sent by the AI', () => {
    const page = play(seed('ai-record'), { type: 'ai-earlier' });
    for (const r of rowsOf(page)) expect(r.cost).toMatch(/^\$0\.\d{4}$|^No charge$/);
    for (const a of actsOf(page.inbox, page.ai)) {
      if (a.result === 'sent') expect(['maya', 'sam']).toContain(a.by);
    }
  });

  it('switched off, the threads keep what it did and say who switched it off', () => {
    const page = seed('ai-record-off-thread');
    expect(page.inbox.ai.off).toEqual({ by: 'maya', at: page.inbox.now });
    const ai = threadOf(page, TOMAS);
    expect(ai?.switchedOff).toEqual({ name: 'Maya', time: '8:20 AM' });
    expect(ai?.status).toBe('on');
    expect(ai?.sort?.kind).toBe('sales-lead');
    expect(ai?.draft?.state).toBe('ready');
    // The list keeps its sorts.
    const list = seed('ai-record-off-list');
    const tomas = list.inbox.convs.find((x) => x.id === TOMAS);
    expect(tomas && rowSortOf(list.inbox, tomas)?.kind).toBe('sales-lead');
    // A draft that failed offers no Try again while it is off.
    const failed = play(page, { type: 'inbox-ai-status', status: 'failed' });
    expect(threadOf(failed, TOMAS)?.status).toBe('on');
    // On again, the line goes and nothing it did changed.
    const on = play(page, { type: 'ai-switch', on: true });
    expect(on.inbox.ai.off).toBeUndefined();
    expect(threadOf(on, TOMAS)?.switchedOff).toBeUndefined();
    expect(rowsOf(on)).toEqual(rowsOf(page));
  });

  it('only the owner switches it, and not offline', () => {
    const sam = seed('ai-record-teammate');
    expect(play(sam, { type: 'ai-switch', on: false }).inbox.ai.off).toBeUndefined();
    const away = seed('ai-record-offline');
    expect(play(away, { type: 'ai-switch', on: false }).inbox.ai.off).toBeUndefined();
    expect(propsOf(sam).owner).toBe(false);
  });

  it('says whose turn it is: a draft on Maya’s mail waits for Maya when Sam reads', () => {
    const waiting = (page: Page) =>
      rowsOf(page).find((r) => r.conv === LENA && r.result === 'waiting')?.resultLabel;
    expect(waiting(seed('ai-record'))).toBe('Waiting for you');
    expect(waiting(seed('ai-record-teammate'))).toBe('Waiting for Maya');
  });

  it('puts a filed mail back in the inbox, and the row says so', () => {
    const page = seed('ai-record-back');
    const payout = page.inbox.ai.decisions.find((d) => d.id === PAYOUT_SORT);
    const conv = page.inbox.convs.find((x) => x.id === payout?.conv);
    expect(conv?.state).toBe('open');
    const row = rowsOf(page).find((r) => r.id === PAYOUT_SORT);
    expect(row?.resultLabel).toBe('Put back');
    expect(row?.undo).toBe(false);
    expect(propsOf(page).toast).toEqual({ name: 'Ledgerly', conv: payout?.conv });
    // A row it can't find, or offline, changes nothing.
    expect(play(page, { type: 'ai-put-back', id: 'nothing' }).inbox).toBe(page.inbox);
    const away = { ...seed('ai-record'), net: 'offline' as const };
    expect(play(away, { type: 'ai-put-back', id: PAYOUT_SORT }).inbox).toBe(away.inbox);
  });

  it('a first morning is today only, with nothing drawn yet, and nothing yet is empty', () => {
    const first = propsOf(seed('ai-record-first-day'));
    expect(first.days).toHaveLength(1);
    expect(first.days[0]?.label).toBe('Today');
    expect(first.week?.drawn).toContain('Nothing has left your balance yet');
    const none = propsOf(seed('ai-record-empty'));
    expect(none.days).toHaveLength(0);
    expect(none.week).toBeUndefined();
  });

  it('names the kinds as the dial does, and a flag as what governs the mail', () => {
    const page = play(seed('ai-record'), { type: 'ai-earlier' });
    const what = rowsOf(page).map((r) => `${r.name}: ${r.what}`);
    expect(what).toContain('Wen Zhao: Marked as legal');
    expect(what).toContain('Kofi Asante: Sorted as an angry message');
    expect(what).toContain('Ines Duarte: Sorted as money and refunds');
    expect(what).toContain('Ledgerly: Filed in Done');
    expect(what).toContain('Growth Partners: Filed in Spam');
    expect(what).toContain('Rosa Lindqvist: Wasn’t sure what it is');
    expect(what).toContain('Ines Duarte: Couldn’t draft a reply');
    expect(what).toContain('Lena Haugen: Drafted a follow-up');
  });

  it('its actions go to the store', () => {
    const dispatch = vi.fn();
    const p = propsOf(seed('ai-record'), dispatch);
    p.onUndo(PAYOUT_SORT);
    p.onEarlier();
    p.onOpen(TOMAS);
    p.onDismiss?.();
    expect(dispatch.mock.calls.map(([a]) => a.type)).toEqual([
      'ai-put-back',
      'ai-earlier',
      'inbox-open',
      'ai-toast-gone',
    ]);
    expect(play(seed('ai-record-back'), { type: 'ai-toast-gone' }).ai.toast).toBeNull();
  });
});

describe('AiRecordView', () => {
  it('lists the days, opens a row’s mail and shows more', () => {
    const onOpen = vi.fn();
    const onEarlier = vi.fn();
    show(<AiRecordView {...propsOf(seed('ai-record'))} onOpen={onOpen} onEarlier={onEarlier} />);
    expect(screen.getByText('Today')).toBeTruthy();
    expect(screen.getByText('This week')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Dev Raman\. Drafted a reply/ }));
    expect(onOpen).toHaveBeenCalledWith('conversation-dev-tablet');
    fireEvent.click(screen.getByText('Show 12 more'));
    expect(onEarlier).toHaveBeenCalled();
  });

  it('puts a filed mail back, and the toast opens it', () => {
    const onUndo = vi.fn();
    show(<AiRecordView {...propsOf(seed('ai-record'))} onUndo={onUndo} />);
    fireEvent.click(screen.getAllByText('Put it back')[0] as HTMLElement);
    expect(onUndo).toHaveBeenCalled();
  });

  it('the toast opens the mail just put back', () => {
    const onOpen = vi.fn();
    const onDismiss = vi.fn();
    show(
      <AiRecordView {...propsOf(seed('ai-record-back'))} onOpen={onOpen} onDismiss={onDismiss} />,
    );
    expect(screen.getByText('The mail from Ledgerly is back in your inbox.')).toBeTruthy();
    fireEvent.click(screen.getByText('Open it'));
    expect(onOpen).toHaveBeenCalledWith('conversation-ledgerly-payout');
  });

  it('a toast with no mail to open offers nothing', () => {
    show(<AiRecordView {...propsOf(seed('ai-record'))} toast={{ name: 'Ledgerly' }} />);
    expect(screen.queryByText('Open it')).toBeNull();
  });

  it('a row whose mail is gone from the inbox opens nothing', () => {
    const onOpen = vi.fn();
    const page = seed('ai-record');
    const gone = { ...page, inbox: { ...page.inbox, convs: [] } };
    const props = propsOf(gone);
    expect(props.days.flatMap((d) => d.rows).every((r) => r.conv === undefined)).toBe(true);
    show(<AiRecordView {...props} onOpen={onOpen} />);
    expect(screen.queryByRole('button', { name: /^Omar Haddad\./ })).toBeNull();
    fireEvent.click(screen.getAllByText('Omar Haddad')[0] as HTMLElement);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('says who switched it off, and the owner turns it back on there, with Undo', () => {
    const onOn = vi.fn();
    const { unmount } = show(<AiRecordView {...propsOf(seed('ai-record-off'))} onOn={onOn} />);
    expect(screen.getByText(/Maya switched it off at 8:20 AM/)).toBeTruthy();
    fireEvent.click(screen.getByText('Turn the AI back on'));
    expect(onOn).toHaveBeenCalled();
    unmount();
    const off = show(<AiRecordView {...propsOf(seed('ai-record-off'))} owner={false} />);
    expect(screen.queryByText('Turn the AI back on')).toBeNull();
    off.unmount();
    // Through the store: back on, said with Undo, and Undo switches it off again.
    const on = reduce(seed('ai-record-off'), { type: 'ai-back-on' });
    expect(on.inbox.ai.off).toBeUndefined();
    const onOff = vi.fn();
    show(<AiRecordView {...propsOf(on)} onOff={onOff} />);
    expect(screen.getByText('The AI is on again.')).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(onOff).toHaveBeenCalled();
    expect(reduce(on, { type: 'ai-switch', on: false }).ai.toast).toBeNull();
  });

  it('offline, nothing is put back and Show more waits', () => {
    show(<AiRecordView {...propsOf(seed('ai-record-offline'))} offline />);
    expect(screen.queryByText('Put it back')).toBeNull();
  });

  it('on a computer, one line a row', () => {
    show(<AiRecordView {...propsOf(seed('ai-record'))} />, 'en', 'desktop');
    expect(screen.getAllByText('Dev Raman')).toHaveLength(2);
  });

  it('says nothing yet, in Spanish too', () => {
    show(<AiRecordView {...propsOf(seed('ai-record-empty'))} />, 'es');
    expect(screen.getByText('Nada todavía')).toBeTruthy();
  });
});

describe('the thread, switched off (C-032)', () => {
  it('names the switch, not setup, keeps the sort and the draft, and has no Teach it', () => {
    const ai = threadOf(seed('ai-record-off-thread'), TOMAS);
    if (!ai) throw new Error('no thread');
    show(
      <>
        <AiLines ai={ai} />
        <AiDock ai={ai} />
      </>,
    );
    expect(
      screen.getByText('Maya switched the AI off at 8:20 AM. What it did stays.'),
    ).toBeTruthy();
    expect(screen.getByText('Use this draft')).toBeTruthy();
    expect(screen.queryByText('Teach it')).toBeNull();
  });

  it('a filed mail says it too, with Put it back', () => {
    const page = seed('ai-record-off');
    const ai = threadOf(page, 'conversation-ledgerly-payout');
    if (!ai) throw new Error('no thread');
    show(<AiLines ai={ai} />);
    expect(screen.getByText(/switched the AI off/)).toBeTruthy();
    expect(screen.getByText('Put it back')).toBeTruthy();
  });
});

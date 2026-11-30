import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { actsOf, daysOf } from '../../../../prototype/ai-record-props.ts';
import {
  atRisk,
  briefOf,
  myMove,
  RISK_AFTER,
  sinceYesterday,
} from '../../../../prototype/brief-model.ts';
import { briefPropsOf, homeBrief } from '../../../../prototype/brief-props.ts';
import { homeDayOf, homePart } from '../../../../prototype/home-day.ts';
import { lastMessage, listOf, meOf } from '../../../../prototype/inbox-model.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { briefStates, MARCUS } from '../../../../prototype/seeds-brief.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { dayPartAt, dayPartOf } from './day-part.ts';
import { BriefAi, BriefMain, type HomeBriefProps, NEED_SHOWN } from './HomeBrief.tsx';
import { HomeView, type HomeViewProps } from './HomeView.tsx';
import { type Size, SizeProvider } from './size.tsx';

function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const c = commonFor();
const noop = () => {};
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const TOMAS = 'conversation-tomas-seats';

const home: HomeViewProps = {
  name: 'Maya',
  today: 'Friday, November 20',
  balance: '$1.90',
  siteRead: true,
  emailSent: true,
  peopleCount: 300,
  domain: 'ready',
  next: 'update',
  onBalance: noop,
  onNext: noop,
  onPeople: noop,
};

const propsOf = (page: Page, dispatch: (a: Action) => void = noop): HomeBriefProps =>
  briefPropsOf(page, c, dispatch);

/**
 * The brief agrees with the inbox and the record: every row is one of the inbox's, each list holds
 * what its rule says and nothing else, and what the AI did is the record's own rows since yesterday.
 */
function agrees(page: Page, where: string) {
  const b = page.inbox;
  const brief = briefOf(b, page.ai);
  const me = meOf(b.as);
  // At risk: open, they wrote last, over a day ago, and the team said nothing since.
  for (const x of brief.risk) {
    const last = lastMessage(x);
    expect(x.state, `${where} ${x.id}`).toBe('open');
    expect(last?.from, `${where} ${x.id}`).toBe('them');
    expect(Date.parse(b.now) - Date.parse(last?.at ?? ''), `${where} ${x.id}`).toBeGreaterThan(
      RISK_AFTER,
    );
  }
  // Need you is in For me, in its order, and never repeats what is at risk.
  const forMe = me ? listOf(b.convs, 'for-me', me).map((x) => x.id) : [];
  const need = brief.need.map((x) => x.id);
  expect(need, where).toEqual(forMe.filter((id) => need.includes(id)));
  expect(
    need.filter((id) => brief.risk.some((x) => x.id === id)),
    where,
  ).toEqual([]);
  // Nothing that is her move is left out of the brief.
  if (me) {
    for (const x of listOf(b.convs, 'for-me', me).filter((y) => myMove(y, b, me))) {
      expect([...need, ...brief.risk.map((y) => y.id)], `${where} ${x.id}`).toContain(x.id);
    }
  }
  // What the AI did is the record's Today and Yesterday, counted the record's way.
  const acts = actsOf(b, page.ai);
  const days = daysOf(b, acts, me ?? 'maya', c).filter(
    (d) => d.label === 'Today' || d.label === 'Yesterday',
  );
  const rows = days.flatMap((d) => d.rows);
  const recent = acts.filter((a) => sinceYesterday(a.at, b.now));
  expect(rows.length, where).toBe(recent.length);
  expect(brief.ai.sorted, where).toBe(recent.filter((a) => a.purpose === 'decide').length);
  expect(brief.ai.sent, where).toBe(rows.filter((r) => r.result === 'sent').length);
  expect(brief.ai.drafts + brief.ai.sorted, where).toBe(
    rows.filter((r) => r.result !== 'failed').length,
  );
  // The three numbers are the lists' own lengths, through `Intl`: Need you's card lists what is
  // at risk first, then the rest, so its number counts both.
  const p = propsOf(page);
  expect(p.counts, where).toEqual({
    need: String(brief.need.length + brief.risk.length),
    handled: String(brief.handled),
    risk: String(brief.risk.length),
  });
  // What it drew is the record's whole cents; with nothing done there is no money line (LIVE-04).
  expect(p.ai.cost?.replace(/\s+/g, ' '), where).toBe(
    brief.ai.sorted + brief.ai.drafts + brief.ai.sent > 0
      ? `${c.money(brief.ai.drawn)} from your balance since yesterday · our cost plus 20%`
      : undefined,
  );
}

describe('the brief agrees with the inbox and the record (C-031)', () => {
  it('in every state of the brief', () => {
    for (const s of briefStates) agrees(seed(s.key), s.key);
  });

  it('at every step of working through it', () => {
    const j = journeys.find((x) => x.key === 'j-brief');
    expect(j).toBeDefined();
    let page = seed('brief');
    const risks: number[] = [];
    for (const [i, step] of (j?.steps ?? []).entries()) {
      page = step.actions.reduce(reduce, page);
      expect(page.screen, `step ${i + 1}`).toBe(step.screen);
      agrees(page, `step ${i + 1}`);
      if (step.screen === 'home') risks.push(briefOf(page.inbox, page.ai).risk.length);
    }
    // Two at risk, then Tomas answered, then Marcus.
    expect(risks).toEqual([2, 1, 0]);
  });

  it('a busy morning: five are hers, two have waited for days, thirteen the AI handled', () => {
    const brief = briefOf(seed('brief').inbox, seed('brief').ai);
    expect(brief.need.map((x) => x.with)).toEqual([
      'Priya Nair',
      'Ines Duarte',
      'Omar Haddad',
      'Wen Zhao',
      'Lena Haugen',
    ]);
    expect(brief.risk.map((x) => x.with)).toEqual(['Marcus Bell', 'Tomas Rivera']);
    expect(brief.handled).toBe(13);
    expect(brief.ai).toEqual({ sorted: 13, drafts: 9, sent: 3, cents: 3.86, drawn: 4 });
    // Sam is writing back to someone now: he is here (HOME-18).
    expect(brief.mate).toEqual({ id: 'sam', answered: 2, holds: 4, online: true });
  });

  it('Sam sees his own mail, and the same at risk', () => {
    const page = seed('brief-teammate');
    const brief = briefOf(page.inbox, page.ai);
    expect(brief.me).toBe('sam');
    expect(brief.need.map((x) => x.with)).toContain('Kofi Asante');
    expect(brief.risk.map((x) => x.id)).toEqual([MARCUS, TOMAS]);
    expect(brief.mate?.id).toBe('maya');
    expect(propsOf(page).owner).toBe(false);
  });

  it('a watcher has no move of their own and no teammate line', () => {
    const page = play(seed('brief'), { type: 'inbox-as', as: 'watcher' });
    const brief = briefOf(page.inbox, page.ai);
    expect(brief.need).toEqual([]);
    expect(brief.mate).toBeNull();
    expect(propsOf(page).mate).toBeUndefined();
  });

  it('a machine’s mail and snoozed mail are never at risk', () => {
    const page = seed('brief');
    const b = { ...page.inbox, now: '2026-11-30T13:20:00Z' };
    const letter = b.convs.find((x) => x.id === 'conversation-letter-48');
    const payout = b.convs.find((x) => x.id === 'conversation-ledgerly-payout');
    expect(letter && atRisk(letter, b)).toBe(false);
    expect(payout && atRisk({ ...payout, state: 'open' }, b)).toBe(false);
    const theo = b.convs.find((x) => x.id === 'conversation-theo-folders');
    expect(theo && atRisk(theo, b)).toBe(false);
  });

  it('Home shows the brief once mail has come in or she is set up, not before', () => {
    expect(homeBrief(seed('empty'), c, noop).brief).toBeUndefined();
    expect(homeBrief(seed('brief-first'), c, noop).brief?.first).toBe(true);
    expect(homeBrief(seed('brief'), c, noop).brief?.first).toBe(false);
  });

  it('its taps open a thread, For me, the record and the switch', () => {
    const dispatch = vi.fn();
    const go = vi.fn((screen: string) => () => dispatch({ type: 'go', screen }));
    const p = briefPropsOf(seed('brief'), { ...c, go } as typeof c, dispatch);
    p.onOpen(TOMAS);
    p.onNeedAll();
    p.onAi();
    p.onSwitch();
    expect(dispatch.mock.calls.map(([a]) => a)).toEqual([
      { type: 'inbox-open', id: TOMAS },
      { type: 'inbox-view', view: 'for-me' },
      { type: 'go', screen: 'ai-record' },
      // The owner turns the AI back on there and then (HOME-11).
      { type: 'ai-back-on' },
    ]);
    const opened = play(seed('brief'), { type: 'inbox-open', id: TOMAS });
    expect(opened.screen).toBe('inbox-thread');
  });
});

describe('the brief on Home (C-031)', () => {
  it('says the three numbers, then one Need you card: what waits too long first, then hers', () => {
    const onOpen = vi.fn();
    const onNeedAll = vi.fn();
    show(<HomeView {...home} brief={{ ...propsOf(seed('brief')), onOpen, onNeedAll }} />);
    expect(screen.getByText('Handled by AI')).toBeTruthy();
    expect(screen.getByText('13')).toBeTruthy();
    // At risk is a number, not a card of its own; its rows lead Need you (HOME-07).
    expect(screen.getAllByText('At risk')).toHaveLength(1);
    expect(screen.getAllByText('Need you')).toHaveLength(2);
    expect(screen.queryByText('No answer for over a day')).toBeNull();
    const names = screen
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? '')
      .filter((l) => /Marcus|Tomas|Priya|Ines|Omar|Wen|Lena/.test(l))
      .map((l) => l.split('.')[0]);
    expect(names).toEqual([
      'Marcus Bell',
      'Tomas Rivera',
      'Priya Nair',
      'Ines Duarte',
      'Omar Haddad',
      'Wen Zhao',
      'Lena Haugen',
    ]);
    expect(screen.getByText('No answer since Sunday.')).toBeTruthy();
    expect(screen.getByText('No answer since Monday.')).toBeTruthy();
    expect(screen.getByText('Sam mentioned you:')).toBeTruthy();
    expect(screen.getByText('Sam answered 2 and holds 4.')).toBeTruthy();
    fireEvent.click(screen.getByText('Tomas Rivera'));
    expect(onOpen).toHaveBeenCalledWith(TOMAS);
    fireEvent.click(screen.getAllByText('See all')[0] as HTMLElement);
    expect(onNeedAll).toHaveBeenCalledOnce();
  });

  it('leaves her own face off her own rows, and keeps a teammate’s (HOME-17)', () => {
    const p = propsOf(seed('brief'));
    show(<BriefMain p={p} />);
    // Four of hers are held by Maya, Omar by Sam: only Sam's face is drawn at a row's end.
    expect(p.need.filter((r) => r.holder?.name === 'Maya Torres')).toHaveLength(4);
    expect(screen.queryAllByRole('img', { name: 'Maya Torres' })).toHaveLength(0);
    expect(screen.getAllByRole('img', { name: 'Sam Okafor' }).length).toBeGreaterThan(1);
  });

  it('keeps who holds one at risk, even when it is her (HOME-17)', () => {
    const p = propsOf(seed('brief'));
    const held = p.risk.map((r) => ({ ...r, holder: { name: 'Maya Torres', team: true } }));
    show(<BriefMain p={{ ...p, risk: held, need: [] }} />);
    expect(screen.getAllByRole('img', { name: 'Maya Torres' })).toHaveLength(2);
  });

  it('opens what each number counts: For me, the record, and the oldest at risk (HOME-06)', () => {
    const onNeedAll = vi.fn();
    const onAi = vi.fn();
    const onOpen = vi.fn();
    const p = { ...propsOf(seed('brief')), onNeedAll, onAi, onOpen };
    const first = show(<BriefMain p={p} />);
    fireEvent.click(screen.getByRole('link', { name: '7 Need you' }));
    fireEvent.click(screen.getByRole('link', { name: '13 Handled by AI' }));
    fireEvent.click(screen.getByRole('link', { name: '2 At risk' }));
    expect(onNeedAll).toHaveBeenCalledOnce();
    expect(onAi).toHaveBeenCalledOnce();
    expect(onOpen).toHaveBeenCalledWith(MARCUS);
    first.unmount();
    // Nothing at risk: its number opens nothing.
    show(<BriefMain p={{ ...p, risk: [], counts: { ...p.counts, risk: '0' } }} />);
    fireEvent.click(screen.getByRole('link', { name: '0 At risk' }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('leads what the AI did with the Handled number, and its cost in one line of whole cents', () => {
    const onAi = vi.fn();
    show(<HomeView {...home} brief={{ ...propsOf(seed('brief')), onAi }} />);
    expect(screen.getByText('What the AI did')).toBeTruthy();
    expect(
      screen.getByText('13 handled since yesterday: 13 sorted · 9 drafts · 3 sent by your team'),
    ).toBeTruthy();
    // The fractions and the rule about cents stay on the record (HOME-19).
    expect(
      screen.getByText('$0.04 from your balance since yesterday · our cost plus 20%'),
    ).toBeTruthy();
    expect(screen.queryByText(/\$0\.0386|running total/)).toBeNull();
    fireEvent.click(screen.getAllByText('See all')[1] as HTMLElement);
    expect(onAi).toHaveBeenCalledOnce();
  });

  it('says nothing for the AI in one line, with no money, when it did nothing (LIVE-04)', () => {
    const page = seed('brief');
    const later = { ...page, inbox: { ...page.inbox, now: '2026-11-30T13:20:00Z' } };
    const p = propsOf(later);
    expect(p.ai).toEqual({ line: 'Nothing for the AI yet today.', off: undefined });
    show(<BriefAi p={p} />);
    expect(screen.getByText('Nothing for the AI yet today.')).toBeTruthy();
    expect(screen.queryByText(/from your balance/)).toBeNull();
    expect(screen.queryByText(/sent by your team/)).toBeNull();
  });

  it('lists at most five of hers, under all that waits; See all has the rest', () => {
    const p = propsOf(seed('brief'));
    const many = [...p.need, ...p.need.map((r) => ({ ...r, id: `${r.id}-2` }))];
    show(<BriefMain p={{ ...p, need: many }} />);
    expect(screen.getAllByText('Priya Nair')).toHaveLength(1);
    expect(screen.getAllByText('Marcus Bell')).toHaveLength(1);
    expect(many.length).toBeGreaterThan(NEED_SHOWN);
  });

  it('a quiet morning: nothing needs her and nothing waits', () => {
    show(<HomeView {...home} brief={propsOf(seed('brief-quiet'))} />);
    expect(screen.getByText('Nothing needs you right now.')).toBeTruthy();
    expect(screen.queryByText(/No answer since/)).toBeNull();
    expect(
      screen.getByText('14 handled since yesterday: 13 sorted · 9 drafts · 5 sent by your team'),
    ).toBeTruthy();
  });

  it('switched off: who and when, and its switch for the owner only', () => {
    const onSwitch = vi.fn();
    const off = propsOf(seed('brief-off'));
    const first = show(<BriefAi p={{ ...off, onSwitch }} />);
    expect(
      screen.getByText(
        'Maya switched the AI off at 8:20 AM. Nothing new is sorted or drafted; what it did stays.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('Turn the AI back on'));
    expect(onSwitch).toHaveBeenCalledOnce();
    first.unmount();
    show(<BriefAi p={{ ...off, owner: false }} />);
    expect(screen.queryByText('Turn the AI back on')).toBeNull();
  });

  it('nothing yet: one calm card, and no numbers', () => {
    show(<HomeView {...home} brief={propsOf(seed('brief-first'))} />);
    expect(screen.getByText('Nothing has come in yet')).toBeTruthy();
    expect(screen.queryByText('Handled by AI')).toBeNull();
    expect(screen.queryByText('What the AI did')).toBeNull();
  });

  it('loading, didn’t load with Try again, and offline as of its last moment', () => {
    const p = propsOf(seed('brief'));
    const onRetry = vi.fn();
    const a = show(<BriefMain p={{ ...p, load: 'loading' }} />);
    expect(screen.getByText('Your brief is on its way.')).toBeTruthy();
    a.unmount();
    const b = show(<BriefMain p={{ ...p, load: 'error', onRetry }} />);
    expect(screen.getByText('Your brief didn’t load')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(onRetry).toHaveBeenCalledOnce();
    b.unmount();
    const offline = seed('brief-offline');
    show(<BriefMain p={briefPropsOf(offline, commonFor('offline'), noop)} />);
    expect(screen.getByText('As of 8:20 AM')).toBeTruthy();
  });

  it('on a computer the lists lead and the AI and the next step sit beside them', () => {
    show(<HomeView {...home} brief={propsOf(seed('brief'))} />, 'desktop');
    expect(screen.getByText('What the AI did')).toBeTruthy();
    expect(screen.getByText('Next: tell your beta users something')).toBeTruthy();
    // The button names the step (HOME-03).
    expect(screen.getByText('Write the update')).toBeTruthy();
    expect(screen.getByText('Tomas Rivera')).toBeTruthy();
  });

  it('with no teammate line when they did and hold nothing', () => {
    show(<BriefMain p={{ ...propsOf(seed('brief')), mate: undefined }} />);
    expect(screen.queryByText(/and holds/)).toBeNull();
  });

  it('as Sam sees it: his own, the same at risk, and Maya’s line', () => {
    const p = propsOf(seed('brief-teammate'));
    expect(p.me).toBe('Sam Okafor');
    expect(p.mate).toMatchObject({ line: 'Maya answered 1 and holds 4.', online: false });
    show(<BriefMain p={p} />);
    expect(screen.getByText('Kofi Asante')).toBeTruthy();
    expect(screen.queryAllByRole('img', { name: 'Sam Okafor' })).toHaveLength(0);
  });

  it('says it in Spanish', () => {
    show(
      <HomeView
        {...home}
        part="morning"
        brief={briefPropsOf(seed('brief'), commonFor(undefined, 'es'), noop)}
      />,
      'phone',
      'es',
    );
    expect(screen.getByText('Buenos días, Maya')).toBeTruthy();
    expect(screen.getAllByText('Te necesitan')).toHaveLength(2);
    expect(screen.getByText('Atendidos por la IA')).toBeTruthy();
    expect(screen.getByText('Sin respuesta desde el domingo.')).toBeTruthy();
    expect(
      screen.getByText(
        '13 atendidos desde ayer: 13 clasificados · 9 borradores · 3 enviados por tu equipo',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Sam respondió 2 y tiene 4.')).toBeTruthy();
  });
});

describe('Home greets by the part of her day (HOME-05)', () => {
  it('morning from 5 to 11, afternoon from 12 to 17, evening otherwise', () => {
    expect([4, 5, 11, 12, 17, 18, 23, 0].map(dayPartOf)).toEqual([
      'evening',
      'morning',
      'morning',
      'afternoon',
      'afternoon',
      'evening',
      'evening',
      'evening',
    ]);
  });

  it('reads the hour in her time zone', () => {
    expect(dayPartAt(new Date('2026-11-20T13:20:00Z'), 'America/New_York')).toBe('morning');
    expect(dayPartAt(new Date('2026-11-20T13:20:00Z'), 'Asia/Tokyo')).toBe('evening');
    expect(homePart('2026-11-20T19:00:00Z')).toBe('afternoon');
    expect(homeDayOf('2026-11-20T13:20:00Z', 'en')).toEqual({
      today: 'Friday, November 20',
      part: 'morning',
    });
  });

  it('says good morning, afternoon or evening, and hello with no part', () => {
    const a = show(<HomeView {...home} part="morning" />);
    expect(screen.getByText('Good morning, Maya')).toBeTruthy();
    a.unmount();
    const b = show(<HomeView {...home} part="afternoon" />);
    expect(screen.getByText('Good afternoon, Maya')).toBeTruthy();
    b.unmount();
    const e = show(<HomeView {...home} part="evening" />, 'phone', 'es');
    expect(screen.getByText('Buenas noches, Maya')).toBeTruthy();
    e.unmount();
    show(<HomeView {...home} />);
    expect(screen.getByText('Hello, Maya')).toBeTruthy();
  });
});

describe('Home’s next step names its action (HOME-03, START-19)', () => {
  it('each step’s button says what it does', () => {
    const steps = [
      ['first-email', 'Send yourself an email'],
      ['people', 'Bring in your people'],
      ['domain', 'Connect your address'],
      ['update', 'Write the update'],
    ] as const;
    for (const [next, action] of steps) {
      const r = show(<HomeView {...home} next={next} />);
      expect(screen.getByText(action), next).toBeTruthy();
      expect(screen.queryByText('Start')).toBeNull();
      r.unmount();
    }
  });

  it('with her own address skipped, connecting it stays next and opens it', () => {
    const page = seed('brief');
    const skipped: Page = {
      ...page,
      screen: 'home',
      domain: { ...page.domain, status: 'skipped' },
    };
    expect(play(skipped, { type: 'next' }).screen).toBe('domain');
  });
});

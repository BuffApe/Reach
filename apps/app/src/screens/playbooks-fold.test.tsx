import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentType, type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { betaJoins, betaOf, betaWhenOf } from '../../../../prototype/beta-joins.ts';
import { onceById } from '../../../../prototype/data/onetime.ts';
import { playbookById } from '../../../../prototype/data/playbooks-own.ts';
import { DEFAULT_LIMIT } from '../../../../prototype/data/topics.ts';
import { WELCOME_WEEK, welcome } from '../../../../prototype/data/welcome.ts';
import { nudgeOf } from '../../../../prototype/nudges-props.ts';
import { onceNow, onceProps } from '../../../../prototype/once-props.ts';
import { OnceScreen } from '../../../../prototype/once-screen.tsx';
import { homePlaybook, numbersOf } from '../../../../prototype/playbook-home.ts';
import { listOf, PlaybookScreen } from '../../../../prototype/playbooks-screens.tsx';
import { flowIdOf } from '../../../../prototype/playbooks-store.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import type { Dispatch } from '../../../../prototype/screen-common.ts';
import { seed, states } from '../../../../prototype/seeds.ts';
import type { FounderState } from '../../../../prototype/seeds-founders.ts';
import { firstWeekEmails, overlapOf, signUpPlaybooks } from '../../../../prototype/sign-up-week.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import type { PlaybookViewProps } from './PlaybookView.tsx';
import { SizeProvider } from './size.tsx';

/** PLAY-06, the review's "fold to 7": one ready-made playbook a job, and one welcome a sign-up. */

afterEach(cleanup);

const c = commonFor();
const noop = () => {};
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const screenOf = (page: Page, dispatch: Dispatch = noop) =>
  (PlaybookScreen({ page, dispatch, c }) as { props: PlaybookViewProps }).props;

type ScreenProps = { page: Page; dispatch: Dispatch; c: typeof c };

/** A screen over the store: each tap is reduced, and the screen draws the page after it. */
function Live({ from, Screen }: { from: Page; Screen: ComponentType<ScreenProps> }) {
  const [page, setPage] = useState(from);
  const dispatch = (a: Action) => setPage((p) => reduce(p, a));
  return <Screen page={page} dispatch={dispatch as Dispatch} c={c} />;
}

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const live = (state: FounderState, Screen: ComponentType<ScreenProps>) =>
  show(<Live from={seed(state)} Screen={Screen} />);

describe('the list folds to seven ready to turn on (PLAY-06)', () => {
  it('one row a job: no check-in, no second beta ask, no second trial email', () => {
    const list = listOf(seed('playbooks-list'), noop, c);
    expect(list.ready.map((r) => r.id)).toEqual([
      'welcome',
      'waitlist',
      'launch',
      'investor',
      'beta-feedback',
      'trial-ending',
      'onboarding',
    ]);
    const names = list.ready.map((r) => r.name);
    for (const gone of ['First-week check-in', 'Ask beta users one question']) {
      expect(names).not.toContain(gone);
    }
    expect(names).not.toContain('Trial ending: a month off');
  });

  it('the check-in is the welcome series’ third email, and she is told who replies', () => {
    const ids = welcome.steps.map((s) => s.id);
    expect(ids.slice(-2)).toEqual(['mail-3', 'tell']);
    expect(welcome.steps.find((s) => s.id === 'mail-3')?.title).toBe(
      'Send “Your first week with Lumen Notes”',
    );
    expect(welcome.flow?.steps.at(-1)).toMatchObject({ id: 'tell', act: 'tell' });
  });
});

describe('a new sign-up’s first week stays within the weekly limit (PLAY-06)', () => {
  it('the welcome series, the onboarding nudges and the beta ask: at most five emails', () => {
    expect(signUpPlaybooks.map((p) => p.id)).toEqual(['welcome', 'beta-feedback', 'onboarding']);
    // Day 0, 2 and 7, then day 1 and 4; the beta question goes on day 14.
    expect(firstWeekEmails()).toBe(5);
  });

  it('within the limit she starts with; in every named state, the line says where it stands', () => {
    expect(firstWeekEmails()).toBeLessThanOrEqual(DEFAULT_LIMIT);
    for (const st of states) {
      const page = seed(st.key);
      const within = firstWeekEmails() <= page.topics.limit;
      const line = overlapOf(page, welcome, c) ?? '';
      expect(line.includes('within your weekly limit'), st.key).toBe(within);
      expect(line.includes(`limit of ${page.topics.limit}`), st.key).toBe(true);
    }
  });

  it('each sign-up playbook names the others in its takeover line, with the numbers', () => {
    const w = screenOf(seed('welcome-ready'));
    expect(w.series?.takeover).toContain('“Welcome new people”');
    expect(w.series?.takeover).toContain(
      '“Beta feedback” and “Onboarding nudges” write to new sign-ups too',
    );
    expect(w.series?.takeover).toContain('at most 5 emails, within your weekly limit of 5.');
    expect(w.series?.counted).toBeUndefined();
    const onboarding = playbookById('onboarding');
    if (!onboarding) throw new Error('no onboarding');
    const o = nudgeOf(seed('nudge-onboarding-ready'), onboarding, c, noop);
    expect(o.series?.takeover).toMatch(/^“Welcome series” and “Beta feedback” write/);
    // Once on, it says nothing more about it.
    expect(nudgeOf(seed('nudge-onboarding-week'), onboarding, c, noop).series?.takeover).toBe(
      undefined,
    );
    const beta = screenOf(seed('once-beta-joins'));
    expect(beta.series?.takeover).toMatch(/^“Welcome series” and “Onboarding nudges” write/);
  });

  it('with a stricter limit, it says the checks skip what goes over; a trial isn’t a sign-up', () => {
    const strict = play(seed('welcome-ready'), { type: 'topics-limit', limit: 3 });
    expect(overlapOf(strict, welcome, c)).toContain('past your weekly limit of 3');
    const trial = playbookById('trial-ending');
    if (!trial) throw new Error('no trial-ending');
    expect(overlapOf(strict, trial, c)).toBeUndefined();
    expect(overlapOf(seed('welcome-ready'), welcome, commonFor(undefined, 'es'))).toContain(
      'dentro de tu límite semanal de 5',
    );
  });
});

describe('Trial ended’s month off needs a yes to offers (PLAY-06)', () => {
  it('picked, it can’t turn on and says where to ask; without it, it turns on', () => {
    const page = seed('nudge-trial-month');
    const props = screenOf(page);
    expect(props.status).toBe('cannot');
    expect(props.need?.title).toBe('Nobody has said yes to offers');
    expect(props.need?.action).toBe('Ask about offers');
    expect(props.who).toMatch(/only to those who agreed to offers too/);
    expect(play(page, { type: 'nudge-on' })).toEqual(page);
    const row = listOf(page, noop, c).ready.find((r) => r.id === 'trial-ending');
    expect(row?.need).toBe('Needs a yes');
    // C-033's "can't turn on yet" is this pick now.
    expect(seed('playbook-cannot').reaches.playbooks.steps['trial-ending']).toEqual(
      page.reaches.playbooks.steps['trial-ending'],
    );
    const none = play(page, { type: 'playbook-choose', step: 'offer', option: 'none' });
    expect([screenOf(none).status, screenOf(none).need]).toEqual(['ready', undefined]);
    const on = play(none, { type: 'nudge-on' });
    expect(on.reaches.playbooks.on['trial-ending']).toBe('on');
  });
});

describe('Beta feedback asks everyone now, or each one who joins (PLAY-06)', () => {
  it('now, it is the update as it would go, with the choice above it', () => {
    const now = seed('once-beta');
    expect([onceNow(now), betaJoins(now)]).toEqual([true, false]);
    const props = onceProps(now, noop, c);
    expect(props?.when?.selected).toBe('now');
    expect(props?.when?.options.map((o) => o.label)).toEqual([
      'Everyone now',
      'When someone joins',
    ]);
    expect(props?.who).toBe(onceById('beta-feedback')?.who);
    expect(onceProps(seed('once-launch'), noop, c)?.when).toBeUndefined();
    expect(betaWhenOf(seed('once-launch'), c, noop)).toBeUndefined();
  });

  it('when someone joins, it is a playbook she turns on, one row in the list', () => {
    const joins = seed('once-beta-joins');
    expect([onceNow(joins), betaJoins(joins)]).toEqual([false, true]);
    const props = screenOf(joins);
    expect(props.when?.selected).toBe('joins');
    expect(props.status).toBe('ready');
    expect(props.summary).toMatch(/^Beta users who join from now on · /);
    expect(props.turnOnHint).toBe('Starts with the next beta user who joins · nothing goes now');
    const on = play(joins, { type: 'playbook-on' });
    const f = on.reaches.flows.list.find((x) => x.id === flowIdOf('beta-feedback'));
    expect([f?.status, f?.source.kind, f?.sent, f?.topic]).toEqual([
      'running',
      'list',
      0,
      'updates',
    ]);
    const list = listOf(on, noop, c);
    expect(list.running.map((r) => r.id)).toContain('beta-feedback');
    expect(list.ready.map((r) => r.id)).not.toContain('beta-feedback');
    expect(screenOf(on).series).toBeUndefined();
    expect(betaOf(joins, welcome, c, noop)).toEqual({});
  });

  it('the choice is hers offline too, and says which way', () => {
    const now = seed('once-beta');
    const offline: Page = { ...now, net: 'offline' };
    expect(play(offline, { type: 'once-when', when: 'joins' }).reaches.once.beta).toBe('joins');
    const sent: Action[] = [];
    const when = betaWhenOf(now, c, (a) => sent.push(a));
    when?.onSelect('joins');
    when?.onSelect('now');
    expect(sent).toEqual([
      { type: 'once-when', when: 'joins' },
      { type: 'once-when', when: 'now' },
    ]);
  });

  it('on the page, the chips switch it, and "Turn on" starts it', () => {
    live('once-beta', OnceScreen);
    expect(screen.getByText('One update to everyone in your beta, checked before it goes.'));
    fireEvent.click(screen.getByText('When someone joins'));
    expect(screen.getByText(/two weeks after they join: a playbook you turn on/)).toBeTruthy();
    cleanup();
    live('once-beta-joins', PlaybookScreen);
    fireEvent.click(screen.getByText('Turn on'));
    expect(screen.queryByText('Turn on')).toBeNull();
  });
});

describe('Home’s card says what the series’ own page says (C-033, PLAY-06)', () => {
  it('a week on: the same numbers, and who replied to the check-in email', () => {
    const page = seed('playbook-home');
    const home = homePlaybook(page, c, noop);
    expect(home.playbook?.numbers).toBe(screenOf(page).numbers?.line);
    expect(home.playbook?.numbers).toBe('15 sent · 1 replied · 2 skipped · 2 stopped');
    expect(home.playbook?.replied).toBe(WELCOME_WEEK.replier);
    const sent: Action[] = [];
    homePlaybook(page, c, (a) => sent.push(a)).onPlaybook?.();
    expect(sent).toEqual([{ type: 'playbook-open', id: 'welcome' }]);
  });

  it('just on, nothing has gone and nobody has replied; nothing on, no card', () => {
    const on = homePlaybook(seed('playbook-on'), c, noop);
    expect(on.playbook?.numbers).toBe('Nothing sent yet');
    expect(on.playbook?.note).toBe('Turned on today.');
    expect(on.playbook?.replied).toBeUndefined();
    expect(homePlaybook(seed('playbooks-list'), c, noop)).toEqual({});
    // The waitlist has a card of its own (C-035), and no flow to count.
    expect(homePlaybook(seed('waitlist-week'), c, noop)).toEqual({});
    expect(numbersOf(seed('playbooks-list'), 'welcome', c)).toBeUndefined();
  });
});

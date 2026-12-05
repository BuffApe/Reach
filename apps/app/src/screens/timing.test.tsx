import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentType, type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ONBOARDING } from '../../../../prototype/data/timing.ts';
import { openFlowNow } from '../../../../prototype/flow-now.ts';
import { FlowPeopleScreen } from '../../../../prototype/flow-people-screen.tsx';
import { tallyOf } from '../../../../prototype/flow-tally.ts';
import { FlowScreen } from '../../../../prototype/flows-screens.tsx';
import { readWaits } from '../../../../prototype/flows-timing-steps.ts';
import { PlaybookScreen } from '../../../../prototype/playbooks-screens.tsx';
import { stepsOf } from '../../../../prototype/playbooks-store.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import type { Dispatch } from '../../../../prototype/screen-common.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { FlowWait } from './FlowWait.tsx';
import {
  clockWords,
  mostOf,
  timingWords,
  tooLong,
  type WaitTiming,
  waitProblem,
} from './flow-timing.ts';
import { SizeProvider } from './size.tsx';

// Timing you can set (C-138): the wait's sheet, the recipe reading it back, Decide's check, Stop
// when… and why a run stopped, driven through the prototype's store.

afterEach(cleanup);

type ScreenProps = { page: Page; dispatch: Dispatch; c: ReturnType<typeof commonFor> };

function Live({ from, Screen }: { from: Page; Screen: ComponentType<ScreenProps> }) {
  const [page, setPage] = useState(from);
  const dispatch = (a: Action) => setPage((p) => reduce(p, a));
  return <Screen page={page} dispatch={dispatch as Dispatch} c={commonFor()} />;
}

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

/** Her onboarding flow, open; off when she is changing it. */
const onboarding = (...more: Action[]) =>
  [{ type: 'flows-timing-sample' } as Action, ...more].reduce(reduce, seed('section-reaches'));
const live = (from: Page, Screen: ComponentType<ScreenProps> = FlowScreen) =>
  show(<Live from={from} Screen={Screen} />);
const tap = (words: string) => fireEvent.click(screen.getByText(words));
/** A button that can't be pressed, however the platform says so. */
const isOff = (el: HTMLElement) =>
  el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled');
/** One step of her onboarding flow as the store keeps it. */
const stepOf = (page: Page, id: string) =>
  page.reaches.flows.list.find((f) => f.id === ONBOARDING)?.steps.find((s) => s.id === id);
const t = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');
const base: WaitTiming = {
  kind: 'while',
  amount: 3,
  unit: 'hours',
  at: '09:00',
  weekdays: false,
  event: '',
};

describe('the timing, in words (C-138)', () => {
  it('reads each kind back, its time through Intl, and knows a year', () => {
    expect(timingWords(t, 'en', base)).toBe('Then, 3 hours later');
    expect(timingWords(t, 'en', { ...base, kind: 'time', weekdays: true })).toBe(
      'Then, at 9:00 AM their time on a weekday',
    );
    expect(
      timingWords(t, 'en', { ...base, kind: 'event', amount: 5, unit: 'days', event: 'x' }),
    ).toBe('Then, wait up to 5 days for x');
    expect(clockWords('en', '09:30')).toBe('9:30 AM');
    expect(clockWords('es', '09:00')).toBe('9:00');
    expect(mostOf('weeks')).toBe(52);
    expect(tooLong(365, 'days')).toBe(false);
    expect(tooLong(400, 'days')).toBe(true);
    // A wait is kept only when it fits: never empty, never past a year; a time has no length.
    expect(waitProblem({ ...base, amount: 0 })).toBe('empty');
    expect(waitProblem({ ...base, amount: 400, unit: 'days' })).toBe('tooLong');
    expect(waitProblem({ ...base, kind: 'time', amount: 0 })).toBeUndefined();
  });
});

describe('her onboarding flow (C-138)', () => {
  it('reads its timing back, decides on what they did, and says when it stops', () => {
    live(onboarding());
    expect(screen.getByText('Then, wait up to 5 days for setup_done')).toBeTruthy();
    expect(screen.getByText('If they did setup_done while waiting')).toBeTruthy();
    expect(screen.getByText('Then, at 9:00 AM their time on a weekday')).toBeTruthy();
    // Under the start, one line sums the stop rules up and leads to Stop when… under the steps.
    expect(screen.getByRole('button', { name: /^Stops when they reply or pay/ })).toBeTruthy();
    expect(screen.getByText('Stop when…')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'They reply' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByText('order_paid')).toBeTruthy();
    expect(screen.getByText('Always')).toBeTruthy();
    // Stop when… says when they leave, so the fold doesn't say it again.
    tap('Who, where from, and cost');
    expect(screen.queryByText('When they leave')).toBeNull();
  });

  it('sets a while, keeps no wait past a year, and reads it back', () => {
    live(onboarding({ type: 'flows-off' }, { type: 'flows-step', step: 'morning' }));
    const done = () => screen.getByRole('button', { name: 'Done' });
    tap('A while');
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '400' } });
    tap('Days');
    expect(screen.getByText('That’s more than a year. Make it 365 days or less.')).toBeTruthy();
    // Done waits. The sheet's heading reads her draft back, never the wait the recipe keeps; the
    // recipe keeps the last wait that fit, never 400 days (C-144).
    expect(isOff(done())).toBe(true);
    expect(screen.getAllByText('Then, 400 days later')).toHaveLength(1);
    expect(screen.getAllByText('Then, 1 day later')).toHaveLength(1);
    // With no length at all, the heading says it can't be kept yet.
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '' } });
    expect(screen.getByText('This wait can’t be kept yet')).toBeTruthy();
    expect(isOff(done())).toBe(true);
    fireEvent.change(screen.getByLabelText('How long'), { target: { value: '3' } });
    tap('Hours');
    expect(screen.queryByText(/more than a year/)).toBeNull();
    expect(screen.getAllByText('Then, 3 hours later').length).toBeGreaterThan(0);
    expect(isOff(done())).toBe(false);
  });

  it('adds a wait or a decide from Add a step, each opened to be set (C-144)', () => {
    live(onboarding({ type: 'flows-off' }));
    tap('Add a step');
    expect(screen.getByRole('button', { name: /^Wait, A while/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Decide, End it here/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Tell me, A push/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Wait, A while/ }));
    // A wait of a day, at the end, its own sheet open: the three kinds, and Done.
    expect(screen.getAllByText('Then, 1 day later').length).toBeGreaterThan(0);
    expect(screen.getByText('Until they do something')).toBeTruthy();
    expect(isOff(screen.getByRole('button', { name: 'Done' }))).toBe(false);
  });

  it('adds a decide that checks only what a wait before it waited for', () => {
    const open = onboarding({ type: 'flows-off' }, { type: 'flows-adding', on: true });
    expect(open.reaches.flows.adding).toBe(true);
    const added = reduce(open, { type: 'flows-add', act: 'decide' });
    const steps = added.reaches.flows.list.find((f) => f.id === ONBOARDING)?.steps ?? [];
    const last = steps.at(-1);
    expect(added.reaches.flows.adding).toBe(false);
    expect(added.reaches.flows.stepOpen).toBe(last?.id);
    // The last wait before it waits for a time, not for something, so it checks the last email.
    expect(last).toMatchObject({ kind: 'decide', check: 'unopened', chosen: 'end' });
    // Closed with nothing picked, nothing is added.
    const closed = reduce(open, { type: 'flows-adding', on: false });
    expect(closed.reaches.flows.list).toEqual(open.reaches.flows.list);
    expect(closed.reaches.flows.adding).toBe(false);
  });

  it('drops a wait it couldn’t keep when its sheet closes', () => {
    const page = onboarding(
      { type: 'flows-off' },
      { type: 'flows-step', step: 'morning' },
      { type: 'flows-wait', step: 'morning', patch: { kind: 'while', amount: 0 } },
    );
    expect(page.reaches.flows.waitDraft?.timing.amount).toBe(0);
    const closed = reduce(page, { type: 'flows-step-close' });
    expect(closed.reaches.flows.waitDraft).toBeUndefined();
    expect(stepOf(closed, 'morning')?.timing?.kind).toBe('time');
  });

  it('waits for an event or a time, their time, weekdays only', () => {
    live(onboarding({ type: 'flows-off' }, { type: 'flows-step', step: 'wait' }));
    expect(screen.getByLabelText('Give up after')).toBeTruthy();
    tap('note_created');
    expect(screen.getAllByText('Then, wait up to 5 days for note_created').length).toBe(2);
    tap('Until a time, their time');
    tap('10:00 AM');
    fireEvent.click(screen.getByRole('switch', { name: 'Weekdays only' }));
    expect(
      screen.getByText('Their own time zone, else their phone’s, else yours (Eastern Time).'),
    ).toBeTruthy();
    expect(screen.getAllByText('Then, at 10:00 AM their time on a weekday').length).toBeGreaterThan(
      0,
    );
  });

  it('offers “they did it while waiting” only after a wait for something, never blank', () => {
    live(onboarding({ type: 'flows-off' }, { type: 'flows-step', step: 'did' }));
    expect(screen.getByRole('radio', { name: 'They did setup_done while waiting' })).toBeTruthy();
    cleanup();
    // The wait before it becomes a while: Decide checks the last email instead.
    const page = onboarding(
      { type: 'flows-off' },
      { type: 'flows-wait', step: 'wait', patch: { kind: 'while' } },
      { type: 'flows-step', step: 'did' },
    );
    expect(stepOf(page, 'did')?.check).toBe('unopened');
    live(page);
    expect(screen.queryByText(/while waiting/)).toBeNull();
    expect(screen.getAllByText('If they didn’t open the last email').length).toBeGreaterThan(0);
    cleanup();
    // Moved above its wait, it has nothing to have waited for either.
    const moved = onboarding({ type: 'flows-off' }, { type: 'flows-move', step: 'did', delta: -1 });
    expect(stepOf(moved, 'did')?.check).toBe('unopened');
    // A wait for something always names it.
    const named = onboarding(
      { type: 'flows-off' },
      { type: 'flows-wait', step: 'morning', patch: { kind: 'event', event: '' } },
    );
    expect(stepOf(named, 'morning')?.timing?.event).toBe('setup_done');
  });

  it('ends at Decide for anyone who did it, or lets everyone go on', () => {
    live(onboarding({ type: 'flows-off' }));
    expect(screen.getByText('Only people who didn’t do it go on to the next step')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Go on' }));
    expect(screen.getByText('Everyone goes on, whether they did or not')).toBeTruthy();
  });

  it('says what a Decide does in the words of its check, and that nothing follows one added last (C-144)', () => {
    // On the last email, who goes on are the people who opened it.
    live(
      onboarding(
        { type: 'flows-off' },
        { type: 'flows-wait', step: 'wait', patch: { kind: 'while' } },
      ),
    );
    expect(screen.getByText('Only people who opened it go on to the next step')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('radio', { name: 'Go on' })[0] as HTMLElement);
    expect(screen.getByText('Everyone goes on, whether they opened it or not')).toBeTruthy();
    cleanup();
    // Added at the end, nothing comes after it yet, and it says so.
    live(onboarding({ type: 'flows-off' }, { type: 'flows-add', act: 'decide' }));
    expect(
      screen.getAllByText('Nothing comes after it yet. Add the next step under it.').length,
    ).toBeGreaterThan(0);
  });

  it('adds and removes an event it stops for, and turns the reply rule off', () => {
    live(onboarding());
    tap('Add an event');
    tap('note_created');
    expect(screen.getByRole('button', { name: 'Remove note_created' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove order_paid' }));
    expect(screen.queryByRole('button', { name: 'Remove order_paid' })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'They reply' }));
    expect(screen.getByRole('switch', { name: 'They reply' }).getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('says why it stopped for each one in a word, the day at the row’s end', () => {
    live(onboarding({ type: 'go', screen: 'flow-people' }), FlowPeopleScreen);
    expect(screen.getByText('In it now 1 · Finished 6 · Replied 1 · Stopped 2')).toBeTruthy();
    // Each card has its title, the people in it now too (C-144).
    expect(screen.getByText('In it now')).toBeTruthy();
    expect(screen.getByText('Stopped early')).toBeTruthy();
    expect(screen.getByText('Paid')).toBeTruthy();
    expect(screen.getByText('Finished setup')).toBeTruthy();
    expect(screen.getByText('Nov 24')).toBeTruthy();
    expect(screen.getByText('Nov 22')).toBeTruthy();
    // Dana replied: the Replied count names her, with the day it stopped.
    expect(screen.getByText('Dana Kim')).toBeTruthy();
    expect(screen.getByText('Nov 25')).toBeTruthy();
    // Leo waits for Monday morning, his time, written as every time is.
    expect(screen.getByText('Next email, their time')).toBeTruthy();
    expect(screen.getByText('Monday, 9:00 AM')).toBeTruthy();
  });

  it('names everyone behind each count, each person in one place', () => {
    const f = openFlowNow(onboarding());
    if (!f) throw new Error('no flow');
    const n = tallyOf(f);
    const people = n.now + n.finished.length + n.replied.length + n.repliedRest.length;
    expect(people + n.stopped.length).toBe(1 + 6 + 1 + 2);
    expect(n.replied.map((x) => x.name)).toEqual(['Dana Kim']);
    expect(n.stopped.map((x) => x.name).sort()).toEqual(['Priya Nair', 'Theo Park']);
    const named = [...n.finished, ...n.replied.map((x) => x.name), ...n.stopped.map((x) => x.name)];
    expect(new Set(named).size).toBe(named.length);
  });

  it('keeps a new flow’s stop rules once it is made', () => {
    const actions: Action[] = [
      { type: 'flows-new' },
      { type: 'flows-pick', id: 'welcome' },
      { type: 'flows-stop-add', flow: 'new', event: 'upgraded' },
      { type: 'flows-confirm' },
    ];
    const page = actions.reduce(reduce, seed('section-reaches'));
    const s = page.reaches.flows;
    expect(s.stops.rules[s.open]?.events).toEqual(['upgraded']);
    expect(s.stops.rules.new).toBeUndefined();
    expect(s.list.some((f) => f.id === ONBOARDING)).toBe(false);
  });
});

describe('the wait’s sheet in Spanish, and a playbook’s rules (C-138)', () => {
  it('says its kinds in Spanish', () => {
    show(
      <FlowWait w={{ timing: base, events: [], zone: 'hora del Este', onChange: () => {} }} />,
      'es',
    );
    expect(screen.getByText('Hasta una hora, la suya')).toBeTruthy();
    expect(screen.getByLabelText('Cuánto')).toBeTruthy();
  });

  it('shows the welcome series stopping on a reply, and the trial nudge’s rules', () => {
    live(seed('welcome-week'), PlaybookScreen);
    expect(screen.getByText('Stop when…')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'They reply' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    // Running: a change reaches the people in it from their next step; its waits read back.
    expect(
      screen.getByText('A change reaches the people in it from their next step.'),
    ).toBeTruthy();
    expect(screen.getByText('Then, 5 days later')).toBeTruthy();
    expect(screen.queryByText('Wait five days')).toBeNull();
    cleanup();
    live(seed('nudge-trial-week'), PlaybookScreen);
    expect(screen.getByText('order_paid')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Stops when they reply or pay/ })).toBeTruthy();
    // Its rules stop who paid or replied: no step repeats them.
    expect(screen.queryByText(/They stop here/)).toBeNull();
    expect(screen.getByText('Then, 2 days later')).toBeTruthy();
  });

  it('says a reply both stops the run and tells her, until she turns the reply rule off (C-144)', () => {
    live(seed('welcome-week'), PlaybookScreen);
    expect(screen.getByText('A reply stops it for them, and puts a note on Home')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'They reply' }));
    expect(screen.getByText('A note on Home')).toBeTruthy();
    cleanup();
    live(reduce(seed('section-reaches'), { type: 'flows-open', id: 'welcome' }));
    expect(
      screen.getByText('A reply stops it for them, and tells you with a push on your phone'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'They reply' }));
    expect(screen.getByText('Tells you with a push on your phone')).toBeTruthy();
    // A step that tells her of something else says only how.
    const nudge = reduce(seed('section-reaches'), { type: 'playbook-open', id: 'trial-ending' });
    const steps = readWaits('trial-ending', stepsOf(nudge.reaches.playbooks), commonFor());
    expect(steps.find((s) => s.id === 'tell')?.detail).toBe('A note on Home');
  });

  it('reads every playbook’s waits back', () => {
    for (const id of ['onboarding', 'beta-feedback', 'review', 'shared', 'sentence']) {
      const page = reduce(seed('section-reaches'), { type: 'playbook-open', id });
      const steps = readWaits(id, stepsOf(page.reaches.playbooks), commonFor());
      const waits = steps.filter((s) => s.id.startsWith('wait')).map((s) => s.title);
      expect(waits.length).toBeGreaterThan(0);
      for (const w of waits) expect(w).toMatch(/^Then, \d+ (day|days|week|weeks) later$/);
    }
  });
});

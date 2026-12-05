/**
 * Timing you can set (C-138) on a flow's rows, from the steps the server keeps: a wait reads its timing
 * back ("Then, 3 hours later") and opens its own sheet; a Decide that checks "they did it while
 * waiting" names what the wait before it waited for, with End here or Go on, and offers that check only
 * after a wait for something. The same rules the approved prototype plays.
 */
import type { T } from '@buffcore/i18n';
import type { Step } from 'flows-extension/recipe-page';
import type { FlowStepRow, FlowWaitSetting } from './FlowView.tsx';
import {
  minutesOf,
  timingDetail,
  timingWords,
  type WaitTiming,
  type WaitUnit,
  waitProblem,
} from './flow-timing.ts';

const SIZES: readonly [WaitUnit, number][] = [
  ['weeks', 10_080],
  ['days', 1_440],
  ['hours', 60],
];

/** A length in the biggest whole unit it fills: 4,320 minutes is 3 days. */
export function lengthOf(minutes: number): { amount: number; unit: WaitUnit } {
  for (const [unit, size] of SIZES) {
    if (minutes % size === 0) return { amount: minutes / size, unit };
  }
  return { amount: minutes, unit: 'minutes' };
}

const BLANK: WaitTiming = {
  kind: 'while',
  amount: 1,
  unit: 'days',
  at: '09:00',
  weekdays: false,
  event: '',
};

/** A wait step's timing as its sheet says it; none for a wait until a date, which the sheet doesn't set. */
export function timingOfStep(step: Step): WaitTiming | undefined {
  if (step.kind !== 'wait') return undefined;
  const s = step.settings;
  if ('minutes' in s) return { ...BLANK, ...lengthOf(s.minutes) };
  if ('at' in s) return { ...BLANK, kind: 'time', at: s.at, weekdays: s.weekdays };
  if ('event' in s) {
    const within = s.withinMinutes
      ? lengthOf(s.withinMinutes)
      : { amount: 0, unit: 'days' as const };
    return { ...BLANK, kind: 'event', event: s.event, ...within };
  }
  return undefined;
}

/** The step a timing that fits is kept as. */
export function stepOfTiming(w: WaitTiming): Step {
  if (w.kind === 'time') return { kind: 'wait', settings: { at: w.at, weekdays: w.weekdays } };
  const minutes = minutesOf(w.amount, w.unit);
  if (w.kind === 'event') {
    return { kind: 'wait', settings: { event: w.event, withinMinutes: minutes } };
  }
  return { kind: 'wait', settings: { minutes } };
}

/** What the nearest wait before step `at` waits for: her product's event, or '' when it waits for none. */
export function waitedFor(steps: readonly Step[], at: number): string {
  const wait = steps.slice(0, Math.max(0, at)).findLast((s) => s.kind === 'wait');
  return wait?.kind === 'wait' && 'event' in wait.settings ? wait.settings.event : '';
}

/** A Decide on "they did it while waiting" with no wait for something before it checks the last email. */
export function guardDecides(steps: readonly Step[]): Step[] {
  return steps.map((s, i): Step => {
    if (s.kind !== 'decide' || !('waited' in s.settings.when) || waitedFor(steps, i)) return s;
    return { ...s, settings: { ...s.settings, when: { unopened: true } } };
  });
}

/**
 * A wait she is setting that can't be kept (C-144): too long, her draft read back ("Then, 400 days
 * later"); with no length yet, that this wait can't be kept yet.
 */
export const heldWords = (t: T, locale: string, w: WaitTiming): string =>
  waitProblem(w) === 'tooLong' ? timingWords(t, locale, w) : t('app.flows.wait.held');

/**
 * A wait's row and sheet: the row reads the wait it keeps; the sheet shows `draft` while it can't be
 * kept, and heads with her draft, never the wait the row keeps (C-144).
 */
export function waitRow(
  t: T,
  locale: string,
  step: Step,
  sheet: Omit<FlowWaitSetting, 'timing'>,
  draft?: WaitTiming,
): Partial<FlowStepRow> | undefined {
  const kept = timingOfStep(step);
  if (!kept) return undefined;
  // A wait for something with no time it gives up at says only what it waits for, as before.
  const words =
    kept.kind === 'event' && kept.amount === 0
      ? { title: t('app.flows.row.waitEvent', { event: kept.event }) }
      : { title: timingWords(t, locale, kept), detail: timingDetail(t, kept) };
  return {
    ...words,
    ...(draft ? { sheetTitle: heldWords(t, locale, draft) } : {}),
    settings: [],
    wait: { ...sheet, timing: draft ?? kept },
  };
}

/**
 * What a Decide does, in the words of what it checks (C-144): who goes on after the last email or
 * after what they did, or, last in the flow, that nothing comes after it yet.
 */
export function decideDetail(t: T, chosen: string, waited: boolean, last: boolean): string {
  if (last) return t('app.flows.decide.last');
  const key = chosen === 'end' ? 'app.flows.decide.endDetail' : 'app.flows.decide.goDetail';
  return waited ? t(key) : t(`${key}.unopened`);
}

/**
 * A Decide's words, pick and sheet when it checks what they did while waiting or the last email: what
 * it checks, then End here or Go on. Any other rule keeps its plain row.
 */
export function decideRow(
  t: T,
  steps: readonly Step[],
  at: number,
  onCheck: (check: string) => void,
): Partial<FlowStepRow> | undefined {
  const step = steps[at];
  if (step?.kind !== 'decide') return undefined;
  const { when, ifMatch } = step.settings;
  if (!('waited' in when) && !('unopened' in when)) return undefined;
  const event = waitedFor(steps, at);
  const check = 'waited' in when && event ? 'waited' : 'unopened';
  return {
    title:
      check === 'waited' ? t('app.flows.decide.waited', { event }) : t('app.flows.decide.unopened'),
    options: ['end', 'go'].map((id) => ({ id, label: t(`app.flows.decide.${id}`) })),
    chosen: ifMatch,
    detail: decideDetail(t, ifMatch, check === 'waited', at === steps.length - 1),
    settings: [
      {
        id: 'check',
        label: t('app.flows.decide.check'),
        rows: true,
        options: (event ? ['waited', 'unopened'] : ['unopened']).map((id) => ({
          id,
          label: t(`app.flows.decide.check.${id}`, { event }),
        })),
        selected: check,
        onSelect: onCheck,
      },
    ],
  };
}

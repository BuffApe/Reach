import type { T } from '@buffcore/i18n';

/**
 * A wait step's timing (C-138), as the recipe and its sheet say it: a while (a number and a unit, up
 * to a year, as the engine keeps it), until a time on the person's own clock (weekdays only when
 * she says so), or until her product says they did something, giving up after a while.
 */
export const WAIT_KINDS = ['while', 'time', 'event'] as const;
export type WaitKind = (typeof WAIT_KINDS)[number];
export const WAIT_UNITS = ['minutes', 'hours', 'days', 'weeks'] as const;
export type WaitUnit = (typeof WAIT_UNITS)[number];

export interface WaitTiming {
  kind: WaitKind;
  /** A while, or how long it waits for the event before it gives up: how many, of what. */
  amount: number;
  unit: WaitUnit;
  /** Until a time: HH:MM on their own clock, and whether only on a weekday. */
  at: string;
  weekdays: boolean;
  /** Until they do something: her product's own name for it (`setup_done`). */
  event: string;
}

/** The longest wait the engine keeps: a year, in minutes (`flow-contract.ts`). */
export const MOST_MINUTES = 525_600;
const MINUTES: Record<WaitUnit, number> = { minutes: 1, hours: 60, days: 1_440, weeks: 10_080 };

export const minutesOf = (amount: number, unit: WaitUnit) => amount * MINUTES[unit];
/** The most of a unit a year holds: 525,600 minutes, 8,760 hours, 365 days or 52 weeks. */
export const mostOf = (unit: WaitUnit) => Math.floor(MOST_MINUTES / MINUTES[unit]);
export const tooLong = (amount: number, unit: WaitUnit) => minutesOf(amount, unit) > MOST_MINUTES;

/**
 * Why a wait can't be kept yet: no length, or longer than a year. A wait until a time has no length.
 * While it has one, the sheet's Done waits and the recipe keeps the last wait that fit.
 */
export function waitProblem(w: WaitTiming): 'empty' | 'tooLong' | undefined {
  if (w.kind === 'time') return undefined;
  if (w.amount < 1) return 'empty';
  return tooLong(w.amount, w.unit) ? 'tooLong' : undefined;
}

/**
 * The times a wait until a time offers: each hour from 8 AM to 7 PM, inside the hours we send in
 * (quiet hours are 9 PM to 8 AM in their zone), as HH:MM.
 */
export const WAIT_HOURS: readonly string[] = Array.from(
  { length: 12 },
  (_, i) => `${String(8 + i).padStart(2, '0')}:00`,
);

/**
 * A time of day, written one way everywhere, as a moment ahead is (`backAt`, INBOX-08): "9:00 AM"
 * where the day has two halves, "9:00" where it has one. The recipe and the people page both use it.
 */
export const TIME_OF_DAY: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

/** A clock time (HH:MM) in her language, through `Intl`: "9:00 AM". */
export function clockWords(locale: string, at: string): string {
  const [h = 0, m = 0] = at.split(':').map(Number);
  const f = new Intl.DateTimeFormat(locale, { ...TIME_OF_DAY, timeZone: 'UTC' });
  return f.format(Date.UTC(2026, 0, 5, h, m));
}

/** A time zone by its name in her language, through `Intl` ("Eastern Time"). */
export function zoneWords(locale: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'longGeneric' });
  return parts.formatToParts(0).find((x) => x.type === 'timeZoneName')?.value ?? timeZone;
}

/** "3 hours", "5 days": a length in her language, its number through `Intl`. */
export const lengthWords = (t: T, amount: number, unit: WaitUnit) =>
  t(`app.flows.timing.${unit}`, { n: amount });

/**
 * The recipe reads the timing back (C-138): "Then, 3 hours later", "Then, at 9:00 AM their time on
 * a weekday", "Then, wait up to 5 days for setup_done".
 */
export function timingWords(t: T, locale: string, w: WaitTiming): string {
  if (w.kind === 'time') {
    const time = clockWords(locale, w.at);
    return t(w.weekdays ? 'app.flows.timing.atWeekday' : 'app.flows.timing.at', { time });
  }
  const length = lengthWords(t, w.amount, w.unit);
  if (w.kind === 'event') return t('app.flows.timing.upTo', { length, event: w.event });
  return t('app.flows.timing.later', { length });
}

/** The one quiet line under a wait in the recipe, when it has something to add. */
export function timingDetail(t: T, w: WaitTiming): string | undefined {
  if (w.kind !== 'event') return undefined;
  return t('app.flows.timing.upTo.detail', { length: lengthWords(t, w.amount, w.unit) });
}

import { WEEKDAYS } from './flow-vocabulary.ts';
import { clockIn, instantOf } from './quiet.ts';
import type { TimeSettings } from './trigger-settings.ts';

/** The next time a flow that starts at a time comes for a person: the moment, and the day it is on for them. */
export interface Occurrence {
  at: Date;
  /** The day on their calendar, `2026-12-01`: what makes the same day for the same person one run. */
  day: string;
}

/**
 * Why there is no next time: the date a flow counts from was not given (or not a date), or the time has
 * passed and never comes again.
 */
export interface NoTime {
  none: 'noDate' | 'passed';
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const parts = (day: string) => day.split('-').map(Number) as [number, number, number];

/** A calendar day, moved by whole days (a calendar has no zone or clock to get wrong). */
export function addDays(day: string, days: number): string {
  const [year, month, date] = parts(day);
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

/** The day of the week of a calendar day, as the settings name it. */
function weekdayOf(day: string): string {
  const [year, month, date] = parts(day);
  const sunday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return WEEKDAYS[(sunday + 6) % 7] as string;
}

/** The moment a person's own clock reads `at` on a calendar day. */
function momentOf(zone: string, day: string, at: string): Date {
  const [year, month, date] = parts(day);
  const [hour, minute] = at.split(':').map(Number) as [number, number];
  return instantOf(zone, { year, month, day: date, hour }, minute);
}

/** The next day of the week this is on, from a day of the person's calendar, at the time of day, after a moment. */
function nextWeekly(day: string, weekday: string, at: string, zone: string, after: Date) {
  for (let step = 0; ; step += 1) {
    const candidate = addDays(day, step);
    if (weekdayOf(candidate) !== weekday) continue;
    const moment = momentOf(zone, candidate, at);
    // Today's time may have passed: the same day next week is eight days on at most.
    if (moment > after) return { at: moment, day: candidate };
  }
}

/**
 * A wait until a time, their time (C-138): the first moment after `after` that the clock of `zone`
 * reads `at`, on a weekday when `weekdays` (a Saturday or a Sunday waits for Monday). Daylight saving
 * is the zone's own, as a flow's time is.
 */
export function nextClock(zone: string, at: string, weekdays: boolean, after: Date): Date {
  const today = clockIn(zone, after);
  const first = addDays(`${today.year}-${today.month}-${today.day}`, 0);
  for (let step = 0; ; step += 1) {
    const day = addDays(first, step);
    if (weekdays && ['sat', 'sun'].includes(weekdayOf(day))) continue;
    const moment = momentOf(zone, day, at);
    // Today's time may have passed: tomorrow's comes, or Monday's, within four days.
    if (moment > after) return moment;
  }
}

/**
 * The first time after `after` that a flow's time comes on the wall clock of `zone`: once on a day, on a
 * day of the week, or some days from a date (the business's, or the one the caller gave in `data`). It says
 * why when there is none: the date was not given, or the day has passed. Daylight saving is the zone's own:
 * 9 am is 9 am on both sides of a change.
 */
export function nextTime(
  settings: TimeSettings,
  zone: string,
  after: Date,
  data: Record<string, string>,
): Occurrence | NoTime {
  const { when, at } = settings;
  if (when.kind === 'weekly') {
    const today = clockIn(zone, after);
    const first = addDays(`${today.year}-${today.month}-${today.day}`, 0);
    return nextWeekly(first, when.day, at, zone, after);
  }
  let day = '';
  if (when.kind === 'once') {
    day = when.on;
  } else {
    const from = typeof when.from === 'string' ? when.from : data[when.from.data];
    if (!from || !DAY.test(from) || Number.isNaN(Date.parse(from))) return { none: 'noDate' };
    day = addDays(from, when.days);
  }
  const moment = momentOf(zone, day, at);
  return moment > after ? { at: moment, day } : { none: 'passed' };
}

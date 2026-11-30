/**
 * "Remind me if no reply" (C-116): when a reminder can fall, and how it is said, through `Intl` in
 * the device's own zone. A reminder falls at 8 AM; "On a date" offers the days after the three quick
 * choices rather than a calendar. Pure: the hooks keep what she picked.
 */
import type { T } from '@buffcore/i18n';
import { backAt } from './inbox-words.ts';
import type { WriteChoice } from './write-types.ts';

const DAY = 86_400_000;

/** 8 AM, `days` after `now`'s day: by the calendar, so a day with a clock change is still that day. */
function at8(now: number, days: number): string {
  const day = new Date(now);
  day.setDate(day.getDate() + days);
  day.setHours(8, 0, 0, 0);
  return day.toISOString();
}

const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);

/** Whole calendar days from `from` to `to`; rounded, so a clock change cannot add an hour's worth. */
const daysBetween = (from: number, to: number) =>
  Math.round((startOfDay(to) - startOfDay(from)) / DAY);

/** In 1 day, 3 days or a week, each at 8 AM. */
export const REMIND_IN = [
  { id: '1d', days: 1 },
  { id: '3d', days: 3 },
  { id: 'week', days: 7 },
] as const;

/** "On a date": these days after today, each at 8 AM. */
export const REMIND_DATES = [4, 5, 6, 10, 11, 14] as const;

/** The quick choices: each with when it would fall. */
export const remindChoices = (t: T, locale: string, now: number): WriteChoice[] =>
  REMIND_IN.map(({ id, days }) => {
    const at = at8(now, days);
    return { id: at, label: t(`app.remind.${id}`), sub: backAt(t, locale, at, now) };
  });

/** "Tue, Nov 24": short, so each date fits on one line. */
export const remindDates = (locale: string, now: number): WriteChoice[] =>
  REMIND_DATES.map((days) => {
    const at = at8(now, days);
    const label = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(Date.parse(at));
    return { id: at, label };
  });

/** The day her email went, for "No reply since Tuesday": the weekday this week, else the date. */
export function sinceDay(locale: string, at: string, now: number): string {
  const ms = Date.parse(at);
  return daysBetween(ms, now) < 7
    ? new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(ms)
    : new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(ms);
}

/** A reminder she set that has not come back yet, or none: what she picked is still in the future. */
export const stillAhead = (at: string | null, now: number): string | null =>
  at && Date.parse(at) > now ? at : null;

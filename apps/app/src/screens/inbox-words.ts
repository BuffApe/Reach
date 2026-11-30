/**
 * What the inbox says about time and words (C-020), through `Intl` in the device's own zone: a
 * row's time, an entry's time, a day, and the first line of an email for a row.
 */
import type { T } from '@buffcore/i18n';
import { dayTime, sameYear } from './formats.ts';

const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);

/** A row's time: today's is the hour, this year's the day, an older one with its year. */
export function rowTime(locale: string, at: string, now: number): string {
  const ms = Date.parse(at);
  if (startOfDay(ms) === startOfDay(now)) {
    return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(ms);
  }
  return dayTime(locale, ms, now);
}

/** The clock time alone ("8:10 AM"), for a note under an email of the same day. */
export const clockOf = (locale: string, at: string): string =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(Date.parse(at));

/** An entry's time in a thread: today's is the hour, another day's the day and the hour. */
export function entryTime(locale: string, at: string, now: number): string {
  const ms = Date.parse(at);
  const hour = clockOf(locale, at);
  if (startOfDay(ms) === startOfDay(now)) return hour;
  return `${new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(ms)}, ${hour}`;
}

/**
 * A moment said short, on the inbox's rule (START-23): today's is the hour ("9:02 AM"), this year's
 * the day and the hour ("Nov 15, 10:40 AM"), an older one its day ("Nov 15, 2025"). Never the year
 * and the full time for today, which wrapped "AM" alone on a phone.
 */
export function whenShort(locale: string, at: string, now: number, timeZone?: string): string {
  const ms = Date.parse(at);
  // The day, compared in the zone the moment is said in.
  const day = (x: number) =>
    new Intl.DateTimeFormat('en-US', { dateStyle: 'short', timeZone }).format(x);
  if (day(ms) === day(now)) {
    return new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone }).format(ms);
  }
  // Another day is the one day format (PEOPLE-23): this year's with its hour, an older one alone.
  return dayTime(locale, ms, now, { time: sameYear(ms, now, timeZone), timeZone });
}

/** A day on its own ("Nov 20, 2026"), for a bubble group and for "talking since". */
export const dayOf = (locale: string, at: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(Date.parse(at));

/** A moment's calendar day in the zone it is said in, as a whole number of days. */
function dayNumber(ms: number, timeZone?: string): number {
  const [m, d, y] = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    timeZone,
  })
    .format(ms)
    .split('/')
    .map(Number);
  return Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) / 86_400_000;
}

/**
 * A moment ahead, said one way everywhere (INBOX-08): the day and the hour with a comma. "Today,
 * 5:00 PM", "Tomorrow, 8:00 AM", "Monday, 8:00 AM", and a week or more away "Friday, Nov 27, 8:00
 * AM". For a snooze, a send later and a reminder alike.
 */
export function backAt(t: T, locale: string, at: string, now: number, timeZone?: string): string {
  const ms = Date.parse(at);
  const say = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(ms);
  const time = say({ hour: 'numeric', minute: '2-digit' });
  const days = dayNumber(ms, timeZone) - dayNumber(now, timeZone);
  if (days <= 0) return t('app.inbox.todayAt', { time });
  if (days === 1) return t('app.inbox.tomorrowAt', { time });
  const day = say({ weekday: 'long', ...(days >= 7 ? { month: 'short', day: 'numeric' } : {}) });
  return t('app.inbox.dayAt', { day, time });
}

/** How long since a moment, in whole minutes and at least one ("1 minute ago"). */
export function agoOf(locale: string, at: string, now: number): string {
  const minutes = Math.max(1, Math.round((now - Date.parse(at)) / 60_000));
  return new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(-minutes, 'minute');
}

/** One line of an email, for a row: its first words, the sign-off left out. */
export const firstLine = (body: string): string =>
  body.split(/\n\s*\n/)[0]?.replace(/\s+/g, ' ') ?? '';

/** A number as a count, through `Intl`; "100+" when more are waiting than were read. */
export const countOf = (locale: string, n: number, more = false): string | undefined =>
  n > 0 ? `${new Intl.NumberFormat(locale).format(n)}${more ? '+' : ''}` : undefined;

/**
 * The times "Snooze" offers, as ISO moments after `now`: this afternoon, tomorrow, Monday. Each time
 * once: on a Sunday, tomorrow is Monday, so Monday is not offered twice.
 */
export function snoozeTimes(now: number): string[] {
  const at = (days: number, hour: number) => {
    // By the calendar, so a day with a clock change is still the next day.
    const day = new Date(now);
    day.setDate(day.getDate() + days);
    day.setHours(hour, 0, 0, 0);
    return day.getTime();
  };
  const daysToMonday = (8 - new Date(now).getDay()) % 7 || 7;
  const times = [now + 3 * 60 * 60 * 1000, at(1, 8), at(daysToMonday, 8)];
  return [...new Set(times)].map((ms) => new Date(ms).toISOString());
}

import { formatRelativeTime } from '@buffcore/i18n';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The calendar day a time falls on in a zone, as a day number, so two times can be counted apart. */
function dayNumber(at: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(new Date(at));
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day')) / DAY;
}

/**
 * How long before `now` a time was, through `Intl`: "5 minutes ago", "3 hours ago", "2 days ago".
 * Both are ISO times; a time after `now` reads as now. Days are the calendar's, in the reader's
 * zone (or `timeZone`), not blocks of 24 hours: a sign-up on Monday morning is "2 days ago" on
 * Wednesday at dawn, as the dates beside it say. Under a minute, a cell of its own says the
 * catalog's `justNow` ("Just now", CONSOLE-18); inside a sentence, Intl's "this minute" stays.
 */
export function ago(
  locale: string,
  at: string,
  now: string,
  timeZone?: string,
  justNow?: string,
): string {
  const ms = Math.max(0, Date.parse(now) - Date.parse(at));
  if (ms < MINUTE && justNow) return justNow;
  if (ms < HOUR) return formatRelativeTime(locale, -Math.floor(ms / MINUTE), 'minute');
  if (ms < DAY) return formatRelativeTime(locale, -Math.floor(ms / HOUR), 'hour');
  // At least a day has passed, so at least one calendar day has too (a 25-hour day aside).
  const days = Math.max(
    1,
    dayNumber(Date.parse(now), timeZone) - dayNumber(Date.parse(at), timeZone),
  );
  return formatRelativeTime(locale, -days, 'day');
}

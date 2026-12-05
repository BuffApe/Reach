/**
 * The inbox's times in her words and her time zone, through `Intl` (C-020, C-021, C-116): a row's
 * time ("8:02 AM", "Yesterday", "Mon"), a message's ("Today, 8:02 AM"), a day ("Monday"), a snooze's
 * choices, and how long ago a teammate replied. Dated from the inbox's own now, never the clock.
 */
import { backAt } from '../apps/app/src/screens/inbox-words.ts';
import { workspace } from './data/maya.ts';
import type { Common } from './screen-common.ts';

const zone = workspace.timeZone;
const DAY = 86_400_000;

/** Her calendar day for a moment, as a number of days, so two moments can be days apart. */
function dayOf(iso: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso));
  const n = (type: string) => Number(parts.find((x) => x.type === type)?.value ?? 0);
  return Date.UTC(n('year'), n('month') - 1, n('day')) / DAY;
}

const daysAgo = (iso: string, now: string) => dayOf(now) - dayOf(iso);

/** Her language and her words: all a time needs, so pages that aren't the inbox's say it the same. */
type Said = Pick<Common, 't' | 'locale'>;

const fmt = (c: Pick<Common, 'locale'>, iso: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(c.locale, { timeZone: zone, ...o }).format(new Date(iso));

const time = (c: Pick<Common, 'locale'>, iso: string) =>
  fmt(c, iso, { hour: 'numeric', minute: '2-digit' });

/** The clock time alone ("8:10 AM"), for a note under an email of the same day. */
export const clockOf = time;

/**
 * A row's time: the time today, "Yesterday", the weekday this week, else the date. A person's
 * Recent says an email her product sent this way, from the inbox's now, as Sent does (C-144).
 */
export function rowTime(c: Said, iso: string, now: string): string {
  const d = daysAgo(iso, now);
  if (d <= 0) return time(c, iso);
  if (d === 1) return c.t('app.inbox.yesterday');
  if (d < 7) return fmt(c, iso, { weekday: 'short' });
  return fmt(c, iso, { month: 'short', day: 'numeric' });
}

/** A message's time: "Today, 8:02 AM", "Yesterday, 5:15 PM", else its date and time. */
export function entryTime(c: Common, iso: string, now: string): string {
  const d = daysAgo(iso, now);
  if (d <= 0) return c.t('app.inbox.todayAt', { time: time(c, iso) });
  if (d === 1) return c.t('app.inbox.yesterdayAt', { time: time(c, iso) });
  return fmt(c, iso, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** A day in words: "Monday" this week, else "Nov 3". */
export function dayName(c: Common, iso: string, now: string): string {
  return daysAgo(iso, now) < 7
    ? fmt(c, iso, { weekday: 'long' })
    : fmt(c, iso, { month: 'short', day: 'numeric' });
}

/** A date with no time: "Nov 14". */
export const dateOf = (c: Common, iso: string) => fmt(c, iso, { month: 'short', day: 'numeric' });

/**
 * A time ahead (a snooze, a send later, a reminder), in the app's one pattern (INBOX-08): "Today,
 * 5:00 PM", "Tomorrow, 8:00 AM", "Monday, 8:00 AM", in her workspace's time zone.
 */
export const whenLabel = (c: Common, iso: string, now: string): string =>
  backAt(c.t, c.locale, iso, Date.parse(now), zone);

/** "1 minute ago", in her language. */
export const agoLabel = (c: Common, ms: number) =>
  new Intl.RelativeTimeFormat(c.locale, { numeric: 'always' }).format(
    -Math.max(1, Math.round(ms / 60_000)),
    'minute',
  );

/** The moment it is `hour` o'clock in her time zone, `days` after `now`'s day. */
export function atHour(now: string, days: number, hour: number): string {
  const day = dayOf(now) + days;
  const guess = day * DAY + hour * 3_600_000;
  // Her zone's offset at that moment: the wall clock there, less the moment itself.
  const wall = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(guess));
  const n = (type: string) => Number(wall.find((x) => x.type === type)?.value ?? 0);
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'));
  return new Date(guess - (asUtc - guess)).toISOString();
}

/** Snooze choices from now: later today, tomorrow morning, Monday and Thursday mornings. */
export function snoozeTimes(now: string): string[] {
  const weekday = new Date(atHour(now, 0, 12)).getUTCDay();
  const until = (target: number) => (target - weekday + 7) % 7 || 7;
  const times = [
    atHour(now, 0, 17),
    atHour(now, 1, 8),
    atHour(now, until(1), 8),
    atHour(now, until(4), 8),
  ];
  return [...new Set(times)].filter((x) => x > now).sort();
}

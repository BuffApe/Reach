import { clockIn } from './quiet.ts';
import { addDays, nextTime, type Occurrence } from './trigger-time.ts';
import { SEND_AT } from './update-vocabulary.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Tomorrow, as a calendar day (`2026-11-19`), counted on the clock of a zone from a moment. Until the
 * business's own zone is on its profile, the caller counts it in UTC.
 */
export function tomorrowOf(now: Date, zone = 'UTC'): string {
  const today = clockIn(zone, now);
  const next = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/**
 * The moment 10 am comes on a person's clock for the day (the update's tomorrow). Where that has already gone by
 * for them (they are far enough ahead that their tomorrow began before now), it is their next 10 am, never a time
 * in the past and never an hour other than ten.
 */
export function sendTimeOf(zone: string, day: string, now: Date): Date {
  const settings = (on: string) => ({ at: SEND_AT, when: { kind: 'once', on } }) as const;
  const found = nextTime(settings(day), zone, now, {});
  if ('at' in found) return found.at;
  // The next day's ten is always ahead of a day that has just gone by.
  return (nextTime(settings(addDays(day, 1)), zone, now, {}) as Occurrence).at;
}

/**
 * When tomorrow at ten starts and ends across the zones the people are in: the first moment ten o'clock
 * arrives anywhere, and the last. It is the span Undo can still stop, and where the card says "5:00 AM to
 * 1:00 PM" in her own time. None when nobody is in any zone, or the day has already gone by.
 */
export function spanOf(
  zones: readonly string[],
  day: string,
  now: Date,
): { first: Date; last: Date } | null {
  const moments = zones.flatMap((zone) => {
    const found = nextTime({ at: SEND_AT, when: { kind: 'once', on: day } }, zone, now, {});
    return 'at' in found ? [found.at] : [];
  });
  if (moments.length === 0) return null;
  const times = moments.map((one) => one.getTime());
  return { first: new Date(Math.min(...times)), last: new Date(Math.max(...times)) };
}

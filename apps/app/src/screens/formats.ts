/**
 * One way to say a day and one way to say a list, used everywhere (PEOPLE-23, SYS-19), through
 * `Intl`. Plain functions with no React Native, so the prototype's scenes load them in Node too.
 */

/** The year a moment falls in, in the zone it is said in. */
const yearOf = (ms: number, timeZone?: string) =>
  new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone }).format(ms);

/** The moment and now fall in the same year, in the zone it is said in. */
export const sameYear = (at: string | number, now: number, timeZone?: string): boolean =>
  yearOf(typeof at === 'number' ? at : Date.parse(at), timeZone) === yearOf(now, timeZone);

/**
 * A day, and with `time` its hour: "Nov 15" and "Nov 17, 11:20 AM" this year, "Nov 15, 2025" and
 * "Nov 17, 2025, 11:20 AM" in another, so this year's meta lines stay short. Without `now` the
 * year is always said.
 */
export function dayTime(
  locale: string,
  at: string | number,
  now: number | undefined,
  options: { time?: boolean; timeZone?: string } = {},
): string {
  const ms = typeof at === 'number' ? at : Date.parse(at);
  const { time = false, timeZone } = options;
  const year = now === undefined || !sameYear(ms, now, timeZone);
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
    ...(time ? { hour: 'numeric', minute: '2-digit' } : {}),
    timeZone,
  }).format(ms);
}

/** Names or addresses as one list in her language: "Maya, Sam, and Leo", "Maya, Sam y Leo". */
export const listOf = (items: readonly string[], locale: string): string =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

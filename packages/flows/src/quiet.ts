import { QUIET_FROM_HOUR, QUIET_UNTIL_HOUR } from './vocabulary.ts';

/** A moment as the wall clock of a zone reads it. */
export interface Clock {
  year: number;
  month: number;
  day: number;
  hour: number;
}

/** The wall clock of a zone at a moment (`Intl` knows each zone's daylight saving). */
export function clockIn(zone: string, at: Date): Clock & { minute: number; second: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(at);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

/** How far the zone's clock is ahead of UTC at a moment, in milliseconds. */
function offsetAt(zone: string, at: Date): number {
  const c = clockIn(zone, at);
  return (
    Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second) -
    Math.floor(at.getTime() / 1000) * 1000
  );
}

/** The moment a zone's wall clock first reads this hour (and minute) on this day (the day may overflow into the next month). */
export function instantOf(zone: string, c: Clock, minute = 0): Date {
  const wall = Date.UTC(c.year, c.month - 1, c.day, c.hour, minute);
  let guess = wall;
  // The offset depends on the moment and the moment on the offset: two rounds settle it, even across a clock change.
  for (let round = 0; round < 3; round += 1) guess = wall - offsetAt(zone, new Date(guess));
  return new Date(guess);
}

/** What quiet hours say for a person at a moment: whether it is quiet where they are, and when it ends. */
export interface Quiet {
  quiet: boolean;
  /** The next 8 am in their zone; null when it is not quiet. */
  until: Date | null;
}

/**
 * Quiet hours are 9 pm to 8 am where the person is. A send in them waits for the next 8 am, whichever
 * side of midnight it is on, and across a clock change.
 */
export function quietHours(zone: string, at: Date): Quiet {
  const now = clockIn(zone, at);
  if (now.hour >= QUIET_FROM_HOUR) {
    // Tonight is quiet until tomorrow morning; Date.UTC carries a day past the month's end.
    return {
      quiet: true,
      until: instantOf(zone, { ...now, day: now.day + 1, hour: QUIET_UNTIL_HOUR }),
    };
  }
  if (now.hour < QUIET_UNTIL_HOUR) {
    return { quiet: true, until: instantOf(zone, { ...now, hour: QUIET_UNTIL_HOUR }) };
  }
  return { quiet: false, until: null };
}

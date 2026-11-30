/**
 * The part of her day, for Home's greeting (HOME-05): morning from 5 to 11, afternoon from 12 to
 * 17, evening otherwise. Pure, so the app's route and the prototype's scenes read it alike.
 */
export type DayPart = 'morning' | 'afternoon' | 'evening';

export function dayPartOf(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}

/** The part of the day a moment falls in, in a time zone (hers); the device's own when left out. */
export function dayPartAt(at: Date, timeZone?: string): DayPart {
  const hour = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone })
    .formatToParts(at)
    .find((part) => part.type === 'hour')?.value;
  return dayPartOf(Number(hour ?? 0));
}

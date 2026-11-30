import { formatDate, type T } from '@buffcore/i18n';
import { type HoursLike, hoursKind } from 'reach-extension/lines-page';
import { dayTime } from './formats.ts';

/** A "HH:MM" time of day as the reader's language writes it ("9:00 AM"); no day or zone comes into it. */
const timeOfDay = (locale: string, time: string) => {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return formatDate(locale, Date.UTC(1970, 0, 1, hour, minute), {
    timeStyle: 'short',
    timeZone: 'UTC',
  });
};

/** A line's hours in words: "Any time", "Weekdays, 9:00 AM to 5:00 PM", or that they vary by day. */
export function hoursWords(t: T, locale: string, hours: HoursLike | null) {
  const kind = hoursKind(hours);
  if (kind.kind === 'any') return t('app.line.hours.any');
  if (kind.kind === 'other') return t('app.line.hours.other');
  return t('app.line.hours.weekdays', {
    from: timeOfDay(locale, kind.from),
    to: timeOfDay(locale, kind.to),
  });
}

/** When a message came or went, in the reader's language and time zone: the year only when it isn't this one. */
export const messageTime = (locale: string, at: string, now = Date.now()) =>
  dayTime(locale, at, now, { time: true });

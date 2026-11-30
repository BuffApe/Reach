/**
 * Home's head in the prototype: the date over the greeting, and the part of her day the greeting
 * says (HOME-05), both from the prototype's now (never the clock), in her time zone.
 */
import { formatDate } from '@buffcore/i18n';
import { type DayPart, dayPartAt } from '../apps/app/src/screens/day-part.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';

/** The part of her day at a moment (the prototype's now when left out), in her time zone. */
export const homePart = (at: string = NOW): DayPart => dayPartAt(new Date(at), workspace.timeZone);

export function homeDayOf(now: string, locale: string) {
  return {
    today: formatDate(locale, now, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      timeZone: workspace.timeZone,
    }),
    part: homePart(now),
  };
}

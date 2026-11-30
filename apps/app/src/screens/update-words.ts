/** What an update says in words (C-013): hours as her language writes them, who gets it, and where each update stands. */
import type { T } from '@buffcore/i18n';
import { type TopicWords, topicInSentence } from './topic-words.ts';

/** Tomorrow's send time, in each person's zone (Q8): the hour the plan says, written the way her language does. */
export const SEND_HOUR = 10;
/** Quiet hours, local to each person: nobody gets a send from 9 PM to 8 AM. */
export const QUIET = { from: 21, to: 8 };

/** An hour of the day, as her language writes a time ("10:00 AM"). */
export const hourText = (locale: string, hour: number): string =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(2026, 10, 19, hour));

/** A moment, as her language writes the time of day in her own time zone. */
export const momentText = (locale: string, iso: string): string =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(iso));

/** When it goes: tomorrow at ten in each person's zone, or right now. */
export const whenText = (t: T, locale: string, when: 'later' | 'now'): string =>
  when === 'now'
    ? t('app.update.when.now')
    : t('app.update.when.later', { time: hourText(locale, SEND_HOUR) });

/** When it goes, short, on the draft's When line: "Tomorrow, 10:00 AM their time", or right now. */
export const whenShort = (t: T, locale: string, when: 'later' | 'now'): string =>
  when === 'now'
    ? t('app.update.when.now')
    : t('app.update.when.their', { time: hourText(locale, SEND_HOUR) });

/**
 * How many of her people must have agreed for an update to go, as "3 in 4", from the most who may
 * not have (0.25). A share that is no whole "1 in n" is said in hundreds ("75 in 100").
 */
export function agreedOf(share: number): { need: number; per: number } {
  const n = 1 / share;
  const per = Number.isInteger(n) ? n : 100;
  return { need: Math.round((1 - share) * per), per };
}

/** What the topic is called inside a sentence: hers, or its key when topics have not answered yet. */
export const topicWords = (
  t: T,
  locale: string,
  key: string,
  topics: readonly TopicWords[],
): string => {
  const found = topics.find((one) => one.key === key);
  return found ? topicInSentence(t, locale, found) : key;
};

/** Who gets it, in a few words: how many agreed to the topic, and the topic; nobody says so. */
export function whoText(
  t: T,
  locale: string,
  audience: { agreed: number; topic: string },
  topics: readonly TopicWords[],
): string {
  if (audience.agreed === 0) return t('app.people.nobody');
  return t('app.update.who.value', {
    n: new Intl.NumberFormat(locale).format(audience.agreed),
    topic: topicWords(t, locale, audience.topic, topics),
  });
}

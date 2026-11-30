import type { T } from '@buffcore/i18n';
import type { Consent } from '../../../../design/components/ConsentChip.tsx';
import { dayTime } from './formats.ts';

/** What `contacts` says a person stands at for a channel. */
export type Standing = 'agreed' | 'not-agreed' | 'stopped' | 'unknown';

/** The chip's look for each: nobody who hasn't answered looks agreed, and a "no" looks like a stop. */
export const LOOK: Record<Standing, Consent> = {
  agreed: 'agreed',
  unknown: 'waiting',
  'not-agreed': 'stopped',
  stopped: 'stopped',
};

const KEY: Record<Standing, string> = {
  agreed: 'agreed',
  unknown: 'unknown',
  'not-agreed': 'notAgreed',
  stopped: 'stopped',
};

/** "Agreed", "Said no", "Asked us to stop" or "Hasn't answered". */
export const standingWords = (t: T, state: Standing) => t(`app.consent.${KEY[state]}`);

/** What one channel's answer is, for a person's screen: where we heard it and when, or that we haven't asked. */
export interface ConsentFact {
  state: Standing;
  source: 'import' | 'signup' | 'reply' | 'event' | 'owner' | 'page' | null;
  evidence: string | null;
  at: string | null;
}

/** A day held on one line ("Nov 15"), so a wrapped cell breaks before it, never inside it. */
export const oneLine = (words: string) => words.replace(/ /g, ' ');

/**
 * Where we heard it and when, in the few words a grid's cell or a row of names has room for: "Your
 * import · Nov 15", "Signup · Oct 3" (PEOPLE-17, PEOPLE-22), the day kept whole. None when we
 * haven't heard.
 */
export function shortHeard(
  t: T,
  locale: string,
  fact: ConsentFact,
  now = Date.now(),
): string | undefined {
  if (!fact.source || !fact.at) return undefined;
  return t('app.person.since', {
    from: t(`app.consent.short.${fact.source}`),
    date: oneLine(dayTime(locale, fact.at, now)),
  });
}

/** Where we heard it, in one line: "Your import file: beta-users.csv, Nov 15" (the year only when it isn't this one). */
export function heardWords(t: T, locale: string, fact: ConsentFact, now = Date.now()): string {
  if (!fact.source || !fact.at) return t('app.consent.noSource');
  const from = t(`app.consent.from.${fact.source}`);
  return t('app.consent.source', {
    from: fact.evidence ? t('app.consent.fromEvidence', { from, evidence: fact.evidence }) : from,
    date: dayTime(locale, fact.at, now),
  });
}

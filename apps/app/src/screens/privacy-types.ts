/**
 * Privacy's shapes (C-042), as the screens take them: a copy and where it stands (BuffCore's export
 * request), what Reach holds about a person part by part, and one row of the requests.
 */
import { formatList, formatNumber } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { dayTime } from './formats.ts';

/**
 * A copy, of the workspace or of one person: none yet, being made, ready until a day (with the day
 * it was made, so its counts can differ from today's), ended, failed with nothing changed, or
 * waiting for her to sign in again (a copy needs a recent sign-in). A copy ends when its days are
 * over, or when a forget runs on someone in it (`forgot`).
 */
export type CopyState =
  | { status: 'none' | 'waiting' | 'failed' | 'sign-in' }
  | { status: 'ready'; madeAt: string; expiresAt: string; bytes?: number }
  | { status: 'expired'; endedAt: string; forgot?: boolean };

/** What Reach holds about one person: each extension answers for its part. */
export interface Holds {
  addresses: number;
  tags: number;
  /** Where they came from (a file, Stripe, a form): 1 when it is known. */
  origin: number;
  consent: number;
  conversations: number;
  messages: number;
  notes: number;
  sends: number;
  memories: number;
  ai: number;
  /** The AI's suggestions about them (the kind it thinks they are), each with its reason. */
  suggestions: number;
}

/** Someone on the team, as a face: who asked. */
export interface Asker {
  name: string;
  first: string;
  hue?: number;
}

/** One request, newest first: what it is, whose (while they are kept), who asked and where it stands. */
export interface RequestRow {
  id: string;
  what: 'workspace' | 'copy' | 'forget';
  /** The person's name while they are kept; left out once they are forgotten. */
  name?: string;
  status: 'waiting' | 'ready' | 'expired' | 'failed' | 'done' | 'cancelled';
  by: Asker;
  at: string;
  /** When a forget runs. */
  holdUntil?: string;
  /** A done forget: how many things went. */
  removed?: number;
  /** A tap opens it: the person, or a forget's proof. */
  opens?: boolean;
}

/**
 * A forget that ran: who on the team asked and when, when it ran, what went, the copies still ready
 * that it ended, and the day the backups that hold them roll over.
 */
export interface Proof {
  by: Asker;
  asked: string;
  done: string;
  holds: Holds;
  copies: number;
  backupsGone: string;
}

/**
 * A day in her language and her workspace's time zone: "Nov 27" in the year it is now, "Nov 27,
 * 2025" in another. Without `now` the year is always said.
 */
export function useDay(timeZone?: string, now?: string) {
  const { locale } = useLocale();
  return (at: string) => dayTime(locale, at, now ? Date.parse(now) : undefined, { timeZone });
}

/**
 * A file's size in her language, kilobytes under a megabyte, else megabytes: the number through
 * `Intl`, the unit through the catalog ("18.4 MB").
 */
export function useBytes() {
  const t = useT();
  const { locale } = useLocale();
  return (bytes: number) => {
    const kb = bytes < 1_000_000;
    const n = formatNumber(locale, kb ? bytes / 1000 : bytes / 1_000_000, {
      maximumFractionDigits: kb ? 0 : 1,
    });
    return t('app.privacy.copy.size', { unit: kb ? 'kb' : 'mb', n });
  };
}

/** Their record in words: their name, then each part it has ("Name, 1 address, 1 tag, and where…"). */
function useRecord() {
  const t = useT();
  const { locale } = useLocale();
  return (h: Holds) =>
    formatList(locale, [
      t('app.privacy.part.record.name'),
      ...(h.addresses > 0 ? [t('app.privacy.part.record.addresses', { n: h.addresses })] : []),
      ...(h.tags > 0 ? [t('app.privacy.part.record.tags', { n: h.tags })] : []),
      ...(h.origin > 0 ? [t('app.privacy.part.record.origin')] : []),
    ]);
}

/**
 * What a person's record holds, as label rows: their record always, then each part they have.
 * A part with nothing in it is left out, so the list says only what a forget takes.
 */
export function useHoldRows() {
  const t = useT();
  const record = useRecord();
  return (h: Holds): { label: string; value: string }[] => {
    const parts: [keyof Holds, Record<string, number>][] = [
      ['consent', { n: h.consent }],
      ['conversations', { n: h.conversations, m: h.messages }],
      ['notes', { n: h.notes }],
      ['sends', { n: h.sends }],
      ['memories', { n: h.memories }],
      ['ai', { n: h.ai }],
      ['suggestions', { n: h.suggestions }],
    ];
    return [
      { label: t('app.privacy.part.record'), value: record(h) },
      ...parts
        .filter(([k]) => h[k] > 0)
        .map(([key, vars]) => ({
          label: t(`app.privacy.part.${key}`),
          value: t(`app.privacy.part.${key}.value`, vars),
        })),
    ];
  };
}

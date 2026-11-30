/** The words Templates (C-069) says about time, lists and what a template last sent. */
import type { T } from '@buffcore/i18n';
import { dayTime } from './formats.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** When something last happened, in words the way her phone says it: "6 minutes ago", "yesterday". */
export function agoWords(locale: string, iso: string, now: number = Date.now()): string {
  const f = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const gone = now - Date.parse(iso);
  if (gone < HOUR) return f.format(-Math.max(1, Math.round(gone / MINUTE)), 'minute');
  if (gone < DAY) return f.format(-Math.round(gone / HOUR), 'hour');
  return f.format(-Math.round(gone / DAY), 'day');
}

/** Names in a sentence: "Welcome and Thank-you". */
export const listWords = (locale: string, names: readonly string[]): string =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names);

/**
 * What a row on Templates says under a template, in one meta line (SEND-14): how many it sent and
 * when it last went (this year's day with no year), then which flows use it ("126 sent · last Nov 18
 * · used by Receipt"). One her product starts says so first, in place of a chip.
 */
export function rowWords(
  t: T,
  locale: string,
  one: {
    purpose?: string;
    last: { at: string; count: number } | null;
    usedBy: readonly { name: string }[];
  },
  now: number = Date.now(),
): string {
  const last = one.last
    ? t('app.tpl.last', { count: one.last.count, date: dayTime(locale, one.last.at, now) })
    : t('app.tpl.never');
  const used =
    one.usedBy.length > 0
      ? t('app.tpl.usedBy.flows', {
          flows: listWords(
            locale,
            one.usedBy.map((flow) => flow.name),
          ),
        })
      : t('app.tpl.row.unused');
  const row = t('app.tpl.row', { last, used });
  return one.purpose === 'transactional' ? t('app.tpl.started', { row }) : row;
}

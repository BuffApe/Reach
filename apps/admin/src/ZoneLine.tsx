import { useLocale, useT } from '@buffcore/i18n/react';
import type { CSSProperties } from 'react';

/** The zone by its name in the reader's language: "Eastern Time". */
export function zoneName(locale: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'longGeneric' })
    // Any moment: the name is the zone's, and `timeZoneName` always gives one.
    .formatToParts(new Date(0));
  return (parts.find((p) => p.type === 'timeZoneName') as Intl.DateTimeFormatPart).value;
}

/** Where the zone's name goes in the sentence, so it can be marked apart from the catalog's words. */
const SLOT = '';

/** Meta under the figures, a step under the 14 px rows it describes (CONSOLE-07). */
const caption: CSSProperties = {
  color: 'var(--text-muted)',
  fontSize: 'var(--font-size-caption)',
  lineHeight: 'var(--line-height-caption)',
};

/**
 * "Days and times in Eastern Time." (C-129): the one zone a page's days and times are in, named
 * once, at caption size, and only where a day or a time is on screen. The name is Intl's, not the
 * catalog's, so it is marked as data (`translate="no"`). A `lead` goes first, the Money tab's
 * balance: "Balance $14.20 · Days and times in Eastern Time."
 */
export function ZoneLine({ timeZone, lead }: { timeZone: string; lead?: string }) {
  const t = useT();
  const { locale } = useLocale();
  const [before, after] = t('admin.reach.money.zone', { zone: SLOT }).split(SLOT);
  return (
    <span style={caption}>
      {lead ? `${lead} · ` : null}
      {before}
      <span translate="no">{zoneName(locale, timeZone)}</span>
      {after}
    </span>
  );
}

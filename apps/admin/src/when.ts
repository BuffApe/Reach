import { useLocale } from '@buffcore/i18n/react';

/** A time as a workspace's page writes it. */
export type When = (at: string, withTime?: boolean) => string;

/**
 * Times on a workspace's page (C-128, C-129): in one zone, which the page names, with the year only
 * when it isn't this year's ("Nov 12, 5:15 AM", "Dec 30, 2025, 10:00 AM").
 */
export function useWhen(timeZone: string, now: string): When {
  const { locale } = useLocale();
  const year = (at: string) =>
    new Intl.DateTimeFormat('en', { year: 'numeric', timeZone }).format(new Date(at));
  return (at, withTime = true) =>
    new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      ...(year(at) === year(now) ? {} : { year: 'numeric' }),
      ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      timeZone,
    }).format(new Date(at));
}

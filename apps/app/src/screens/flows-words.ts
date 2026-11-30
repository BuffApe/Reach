import { MARKUP_PERCENT } from 'reach-extension/markup';

/** What `count` emails have cost: the brief's $0.10 per 1,000 plus the markup, in her language through `Intl`. */
export const emailCost = (locale: string, count: number): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(count * (0.1 / 1000) * (1 + MARKUP_PERCENT / 100));

/** How long ago, in her language: minutes under an hour, hours under a day, otherwise days. */
export function agoWords(locale: string, at: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(at).getTime()) / 60_000));
  const f = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (minutes < 60) return f.format(-minutes, 'minute');
  if (minutes < 1_440) return f.format(-Math.round(minutes / 60), 'hour');
  return f.format(-Math.round(minutes / 1_440), 'day');
}

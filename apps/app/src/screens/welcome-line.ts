import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getWaitlist } from 'flows-extension/waitlist-contract';

type Waitlist = RouteOutput<typeof getWaitlist>;

/** What her waitlist's welcome does now (C-136), in one line: not made yet, off, or on and whom it welcomed. */
export function welcomeLine(t: T, locale: string, list: Pick<Waitlist, 'welcome'>): string {
  const w = list.welcome;
  if (!w) return t('app.waitlist.welcome.none');
  if (!w.on) return t('app.waitlist.welcome.off');
  if (w.sent === 1 && w.last) {
    const place = new Intl.NumberFormat(locale).format(w.last.place);
    return t('app.waitlist.welcome.onNamed', { name: w.last.name, place });
  }
  return t('app.waitlist.welcome.on', { n: w.sent });
}

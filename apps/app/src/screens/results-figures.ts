/** A sent update's six figures (C-016, SEND-07), as Results draws them: each count with its rate under it. */
import type { T } from '@buffcore/i18n';
import type { ResultsFigure } from '../../../../design/components/Results.tsx';

/** What a send did, as counts. */
export interface ResultCounts {
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  replied: number;
  bounced: number;
}

/**
 * Delivered, opened, clicked, replies, bounced and what it took. Delivered and bounced are rates
 * of what was sent; opened, clicked and replied of what was delivered ("51% opened"). `spent` is
 * the amount, formatted with `Intl` by the caller. A rate is left out while its base is nothing.
 */
export function resultFigures(
  t: T,
  locale: string,
  c: ResultCounts,
  spent: string,
): ResultsFigure[] {
  const n = new Intl.NumberFormat(locale);
  const pct = new Intl.NumberFormat(locale, { style: 'percent' });
  const one = (id: string, label: string, value: number, word: string, of: number) => ({
    id,
    label,
    value: n.format(value),
    ...(of > 0 ? { rate: t(`app.results.rate.${word}`, { rate: pct.format(value / of) }) } : {}),
  });
  return [
    one('delivered', t('design.results.delivered'), c.delivered, 'delivered', c.sent),
    one('opened', t('design.results.opened'), c.opened, 'opened', c.delivered),
    one('clicked', t('design.results.clicked'), c.clicked, 'clicked', c.delivered),
    one('replies', t('app.results.replies'), c.replied, 'replied', c.delivered),
    one('bounced', t('app.results.bounced'), c.bounced, 'bounced', c.sent),
    { id: 'cost', label: t('design.results.cost'), value: spent },
  ];
}

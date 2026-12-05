/**
 * The lines a template's page says about it, from what Reach has: who a receipt goes to and whether her
 * product is connected, the caption by Save, and whose event the preview reads (C-135).
 */
import type { T } from '@buffcore/i18n';
import { type ProductEvent, words } from './product-data.ts';
import { agoWords } from './templates-words.ts';

/** A receipt's facts: who gets it, whether her product is connected and when it last told us, the cost. */
export function factsOf(
  t: T,
  locale: string,
  connected: boolean,
  lastEvent: ProductEvent | undefined,
) {
  return {
    who: t('app.tpl.who.product'),
    connected,
    link: !connected
      ? t('app.tpl.link.off')
      : lastEvent
        ? t('app.tpl.link.on', { when: agoWords(locale, lastEvent.at) })
        : t('app.tpl.link.noneYet'),
    cost: t('app.tpl.cost.plain'),
  };
}

/**
 * The caption by Save: why a test did not go, then what saving does (an email that waits, first). A
 * transactional template is also what her product sends with one call (C-137), so saving it is live
 * for those sends too.
 */
export function saveNoteOf(
  t: T,
  p: {
    notSent: string;
    waiting: string | undefined;
    mine: boolean;
    flows: number;
    transactional: boolean;
    usedBy: string;
  },
): string {
  const doing = p.waiting
    ? p.waiting
    : p.mine
      ? t('app.tpl.saveNote.new')
      : p.flows === 0
        ? t(p.transactional ? 'app.tpl.saveNote.callOnly' : 'app.tpl.saveNote.none')
        : t(p.transactional ? 'app.tpl.saveNote.call' : 'app.tpl.saveNote.flows', {
            flows: p.usedBy,
          });
  return [p.notSent ? t('app.tpl.test.notSent', { why: p.notSent }) : '', doing]
    .filter(Boolean)
    .join(' ');
}

/**
 * Whose event the preview reads, and when it came ("Priya's upgraded, 4:18 PM"); her waitlist's join and
 * Stripe's payment are said as what they are, so their keys never read as her product's (C-136).
 */
export function previewFromOf(t: T, locale: string, example: ProductEvent) {
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(
    Date.parse(example.at),
  );
  const who = example.who ?? '';
  if (example.origin !== 'product')
    return t(`app.tpl.previewFrom.${example.origin}`, { who, time });
  return t('app.tpl.previewFrom', { who, event: words(example.name), time });
}

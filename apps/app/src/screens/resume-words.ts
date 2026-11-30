import { formatMoney, type T } from '@buffcore/i18n';
import type { ResumeAsk } from './ResumeSheet.tsx';

/** What waits for Resume, as `flows` says it: the soonest update, how many updates, their people and the most they take. */
export interface Waiting {
  subject: string;
  updates: number;
  people: number;
  atMostCents: number;
}

/**
 * The words Resume asks with (SEND-02), as Results and the prototype both say them: the update that goes and to how
 * many people, at most what, then how many of her flows carry on; or only the flows when no update waits.
 */
export function resumeAsk(
  t: T,
  locale: string,
  what: { waiting: Waiting | null; flows: number; stopped: number },
): ResumeAsk {
  const { waiting, flows, stopped } = what;
  const goes = waiting
    ? [
        t('app.results.resume.goes', {
          subject: waiting.subject,
          more: waiting.updates - 1,
          people: waiting.people,
          cost: formatMoney(locale, waiting.atMostCents, 'USD'),
        }),
        ...(flows > 0 ? [t('app.results.resume.then', { flows })] : []),
      ].join(' ')
    : t('app.results.resume.flows', { flows });
  return {
    goes,
    ...(stopped > 0 ? { skips: t('app.results.resume.skips', { n: stopped }) } : {}),
    confirm: waiting
      ? t('app.results.resume.send', { people: waiting.people })
      : t('app.results.resume.carryOn', { flows }),
  };
}

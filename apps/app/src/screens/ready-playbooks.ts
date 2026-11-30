import type { T } from '@buffcore/i18n';
import type { PlaybookRow } from './PlaybookList.tsx';

export const READY_PLAYBOOKS = [
  ['welcome', 'mail'],
  ['waitlist', 'list-ordered'],
  ['launch', 'flag'],
  ['investor', 'trending-up'],
  ['beta-feedback', 'lightbulb'],
  ['trial-ending', 'clock'],
  ['onboarding', 'footprints'],
] as const satisfies readonly [string, PlaybookRow['icon']][];

export function readyPlaybookWords(
  t: T,
  id: (typeof READY_PLAYBOOKS)[number][0],
  business: string,
) {
  const count = id === 'welcome' ? 3 : 2;
  return {
    name: t(`app.starters.ready.${id}.name`, { count }),
    line: t(`app.starters.ready.${id}.line`, { business, count }),
  };
}

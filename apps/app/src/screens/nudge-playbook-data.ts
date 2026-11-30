import type { RouteOutput } from '@buffcore/contracts';
import { formatMoney, type T } from '@buffcore/i18n';
import type { getPlaybook } from 'flows-extension/contract';
import { Clipboard, Platform } from 'react-native';
import type { RecipeStep } from '../../../../design/components/Recipe.tsx';
import type { PlaybookViewProps } from './PlaybookView.tsx';
import { choose } from './playbook-editor.ts';
import { copyText } from './share.ts';
import { signUpOverlap } from './welcome-series-data.ts';

type Playbook = RouteOutput<typeof getPlaybook>['playbook'];
type Nudge = NonNullable<Playbook['nudge']>;
const EVENT = 'note_created';

export const wantsOffer = (steps: readonly RecipeStep[]) =>
  steps.some((step) => step.id === 'offer' && step.chosen === 'month');

export function chooseNudge(
  nudge: Nudge | undefined,
  steps: RecipeStep[],
  id: string,
  option: string,
) {
  const picked = choose(steps, id, option);
  if (id !== 'offer' || !nudge || wantsOffer(steps) === wantsOffer(picked)) return picked;
  const words = option === 'month' ? nudge.month : nudge.plain;
  return words
    ? picked.map((step) => (step.id === 'mail-2' ? { ...step, ...words } : step))
    : picked;
}

interface Options {
  t: T;
  locale: string;
  steps: RecipeStep[];
  balance: number | undefined;
  owner?: string | undefined;
  addMoney?: (() => void) | undefined;
  seeWhy?: ((id: string | null) => void) | undefined;
  onTopics: () => void;
  check: () => void;
}

async function copyEvent() {
  if (Platform.OS === 'web') return copyText(EVENT);
  try {
    Clipboard.setString(EVENT);
    return true;
  } catch {
    return false;
  }
}

function waiting(nudge: Nudge, o: Options) {
  const { t } = o;
  if (nudge.pause) {
    const id = nudge.pause.updateId;
    return {
      title: t('app.nudge.paused.title'),
      body: t('app.nudge.paused.body'),
      action: o.seeWhy
        ? { label: t('app.nudge.paused.action'), onPress: () => o.seeWhy?.(id) }
        : undefined,
    };
  }
  if (o.balance !== 0) return undefined;
  return {
    title: t('app.nudge.empty.title'),
    body: t('app.nudge.empty.body'),
    action: o.addMoney ? { label: t('app.nudge.empty.action'), onPress: o.addMoney } : undefined,
    only: o.addMoney
      ? undefined
      : o.owner
        ? t('app.nudge.empty.only', { name: o.owner })
        : t('app.nudge.empty.owner'),
  };
}

export function nudgeView(p: Playbook, o: Options): Partial<PlaybookViewProps> {
  const { t, locale } = o;
  const nudge = p.nudge;
  if (!nudge) return {};
  const offer = wantsOffer(o.steps) && nudge.offerNeed;
  const takeover = nudge.takeover
    ? t('app.nudge.takeover', { flow: nudge.takeover })
    : nudge.takenOver
      ? t('app.nudge.tookOver', { flow: nudge.takenOver })
      : p.state !== 'on' && nudge.limit !== null
        ? signUpOverlap(t, locale, ['welcome', 'beta-feedback'], 5, nudge.limit)
        : undefined;
  const { progress } = nudge;
  const fmt = new Intl.NumberFormat(locale);
  const told = progress?.told ?? [];
  return {
    ...(nudge.needsFirstNote
      ? {
          status: 'cannot' as const,
          need: {
            title: t('app.nudge.event.title'),
            body: t('app.nudge.event.body'),
            action: t('app.nudge.event.action'),
            onAction: o.check,
          },
          event: { name: EVENT, onCopy: copyEvent },
        }
      : offer
        ? {
            status: 'cannot' as const,
            need: {
              title: t('app.nudge.offer.title'),
              body: t('app.nudge.offer.body'),
              action: t('app.nudge.offer.action'),
              onAction: o.onTopics,
            },
          }
        : {}),
    turnOnHint: nudge.takeover
      ? t('app.playbook.hint.takeover', { flow: nudge.takeover })
      : t(`app.nudge.hint.${p.key}`),
    ...(progress
      ? {
          numbers: {
            line: t(`app.nudge.numbers.${p.key}`, {
              in: fmt.format(progress.entered),
              did: fmt.format(progress.did),
              sent: fmt.format(p.sent),
              replied: fmt.format(progress.replied),
            }),
            spent: t('app.playbook.numbers.spent', {
              spent: formatMoney(locale, progress.spentCents, 'USD'),
            }),
          },
        }
      : {}),
    series: {
      takeover,
      short: p.state === 'on' ? waiting(nudge, o) : undefined,
      told: told.length
        ? {
            text: t(`app.nudge.told.${p.key}`, { n: told.length }),
            action: t('app.nudge.told.see'),
            people: told,
          }
        : undefined,
    },
  };
}

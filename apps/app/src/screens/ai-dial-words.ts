/**
 * The AI's dials in words (C-075, More › The AI), from what `knowledge` keeps and what `conversations`
 * counted this week: each kind with what fell into it and who, what each of its four settings does and
 * costs, and who moved it last and when. Costs and times go through `Intl`; every word is in the catalog.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { aiDials } from 'knowledge-extension/contract';
import { choosable, DIAL_SETTINGS, groupOf } from 'knowledge-extension/contract';
import type { listKinds } from '../../../../packages/conversations/src/ai-record-contract.ts';
import {
  DRAFT_COST_MICROS,
  SORT_COST_MICROS,
} from '../../../../packages/conversations/src/ai-vocabulary.ts';
import type { DialKindRow } from './AiDialView.tsx';
import { fourOf, timeOf } from './ai-record-words.ts';
import type { Member } from './inbox-data.ts';

export type Dial = RouteOutput<typeof aiDials>['items'][number];
export type Week = RouteOutput<typeof listKinds>;

/** What fell into a kind this week: how many, what they cost and who (newest first), or none. */
function weekFor(t: T, locale: string, dial: Dial, week: Week) {
  if (dial.kind === 'remember') return { line: t('app.aiDial.kept', { n: week.remembered }) };
  const got = week.items.find((item) => item.kind === dial.kind);
  if (!got) return { line: t('app.aiDial.none') };
  return {
    line: t('app.aiDial.got', { n: got.count, cost: fourOf(locale, got.costMicros) }),
    names: new Intl.ListFormat(locale, { type: 'conjunction' }).format(got.people),
  };
}

/** Who moved a dial and when, or how every workspace starts. */
function movedOf(t: T, locale: string, dial: Dial, members: readonly Member[]): string {
  if (!dial.by || !dial.at) return t('app.aiDial.start');
  return t('app.aiDial.moved', {
    name: members.find((m) => m.id === dial.by)?.first ?? t('app.team.someone'),
    setting: t(`design.dial.${dial.setting}`),
    time: timeOf(locale, dial.at),
  });
}

/** One kind as the screen shows it: its words, its four settings, and who moved it. */
export function rowOf(
  t: T,
  locale: string,
  dial: Dial,
  week: Week,
  members: readonly Member[],
): DialKindRow {
  const group = groupOf(dial.kind);
  // Replies and the locked kinds share their words for each setting.
  const words = group === 'locked' ? 'reply' : group;
  const cost = { draft: fourOf(locale, DRAFT_COST_MICROS), sort: fourOf(locale, SORT_COST_MICROS) };
  const w = weekFor(t, locale, dial, week);
  return {
    id: dial.kind,
    group,
    label: t(`app.aiDial.kind.${dial.kind}`),
    about: t(`app.aiDial.about.${dial.kind}`),
    week: w.line,
    names: w.names,
    moved: movedOf(t, locale, dial, members),
    changed: dial.by !== null,
    setting: dial.setting,
    options: DIAL_SETTINGS.map((id) => {
      // What a kind may take is a rule: Alone on a reply is Later, anything past Suggest on a locked kind is Locked.
      const blocked = choosable(dial.kind).includes(id)
        ? undefined
        : group === 'locked'
          ? ('locked' as const)
          : ('later' as const);
      return {
        id,
        label: t(`design.dial.${id}`),
        help: blocked ? '' : t(`app.aiDial.help.${words}.${id}`, cost),
        blocked,
        blockedLabel: blocked ? t(`app.aiDial.blocked.${blocked}`) : undefined,
      };
    }),
    locked: dial.locked,
  };
}

/** Starter playbook props shared by the live routes and the prototype. */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import { type getStarterCheck, QUIET_FROM_HOUR, QUIET_UNTIL_HOUR } from 'flows-extension/contract';
import { type aiDials, groupOf } from 'knowledge-extension/contract';
import type { Listed } from './ai-record-words.ts';
import type { PlaybookRow } from './PlaybookList.tsx';
import type { PlaybookStarterProps, StarterRow } from './PlaybookStarter.tsx';
import { fourOf } from './rate.ts';

type Dial = Pick<RouteOutput<typeof aiDials>['items'][number], 'kind' | 'setting'>;
type CheckSummary = RouteOutput<typeof getStarterCheck>;
type Owner = { owner: boolean; ownerName?: string | undefined };

const ownerOnly = (t: T, p: Owner) =>
  p.owner
    ? undefined
    : t('app.aiDial.ownerOnly', { name: p.ownerName ?? t('app.team.role.owner') });

export function starterRowSummary(
  t: T,
  key: string,
  week: { sorted: number; off: boolean } | undefined,
  check: Pick<CheckSummary, 'checked'> | undefined,
): Partial<PlaybookRow> {
  if (key === 'triage' && week) {
    return week.off
      ? { end: undefined, need: t('app.starters.row.off') }
      : { end: t('app.starters.row.sorted', { n: week.sorted }) };
  }
  if (key === 'check' && check) {
    return { end: t('app.starters.row.checked', { n: check.checked }) };
  }
  return {};
}

const GROUPS = ['sort', 'reply', 'locked'] as const;

/** A group of kinds and their dial: the setting most of them have, and any that differ by name. */
function groupRow(t: T, dials: readonly Dial[], group: (typeof GROUPS)[number]): StarterRow {
  const grouped = dials.filter((d) => groupOf(d.kind) === group);
  const count = (s: string) => grouped.filter((d) => d.setting === s).length;
  const base = [...grouped].sort((a, b) => count(b.setting) - count(a.setting))[0]?.setting;
  const odd = grouped.filter((d) => d.setting !== base);
  const value = group === 'locked' ? 'locked' : (base ?? 'suggest');
  const but = odd.map((d) =>
    t('app.starters.value.but', {
      kind: t(`app.aiDial.kind.${d.kind}`),
      setting: t(`design.dial.${d.setting}`),
    }),
  );
  return {
    id: group,
    label: t(`app.starters.triage.${group}`),
    value: [t(`app.starters.value.${value}`), ...but].join(' · '),
    fixed: group === 'locked',
  };
}

export function triageStarter(
  t: T,
  locale: string,
  p: Owner & {
    week: Pick<Listed['week'], 'sorted' | 'drafts' | 'sent' | 'costMicros'>;
    off: { name: string; time: string } | undefined;
    dials: readonly Dial[];
    onAi?: (() => void) | undefined;
  },
): PlaybookStarterProps {
  const { week: w, off, owner: may } = p;
  return {
    did:
      w.sorted + w.drafts > 0
        ? {
            title: t('app.starters.triage.week'),
            line: t('app.aiRecord.week.line', w),
            help: t('app.starters.triage.weekHelp', { cost: fourOf(locale, w.costMicros) }),
          }
        : { title: t('app.starters.triage.none'), help: t('app.starters.triage.noneHelp') },
    off: off
      ? {
          title: t('app.starters.triage.off.title'),
          body: t('app.starters.triage.off.body', {
            name: off.name,
            time: off.time,
          }),
        }
      : undefined,
    title: t('app.starters.triage.rows'),
    rows: GROUPS.map((g) => groupRow(t, p.dials, g)),
    action:
      may && p.onAi
        ? {
            label: t(off ? 'app.starters.triage.off.action' : 'app.starters.triage.change'),
            onPress: p.onAi,
          }
        : undefined,
    only: ownerOnly(t, p),
  };
}

const LAW = ['consent', 'unsubscribe', 'postal'] as const;
const ALWAYS = ['quiet', 'spam', 'cost'] as const;

export function checkStarter(
  t: T,
  locale: string,
  n: CheckSummary & Owner & { onLimits?: (() => void) | undefined },
): PlaybookStarterProps {
  const fmt = new Intl.NumberFormat(locale).format;
  const clock = new Intl.DateTimeFormat(locale, { hour: 'numeric', hour12: true, timeZone: 'UTC' });
  const hour = (h: number) => clock.format(Date.UTC(2000, 0, 1, h));
  const fixed = (id: string, value: string, args?: Record<string, string>): StarterRow => ({
    id,
    label: t(`app.starters.check.${id}`, args),
    value: t(`app.starters.check.${value}`),
    fixed: true,
  });
  return {
    did:
      n.checked > 0 || n.held > 0
        ? {
            title: t('app.starters.check.did'),
            line: t('app.starters.check.line', {
              checked: fmt(n.checked),
              skipped: fmt(n.skipped),
              held: fmt(n.held),
            }),
            help: t('app.starters.check.help'),
          }
        : { title: t('app.starters.check.none'), help: t('app.starters.check.noneHelp') },
    title: t('app.starters.check.rows'),
    rows: [
      ...LAW.map((id) => fixed(id, 'law')),
      fixed('quiet', 'always', { start: hour(QUIET_FROM_HOUR), end: hour(QUIET_UNTIL_HOUR) }),
      {
        id: 'weekly',
        label: t('app.starters.check.weekly', { n: n.limit }),
        value: t('app.starters.check.yours'),
        onChange: n.owner ? n.onLimits : undefined,
      },
      ...ALWAYS.filter((id) => id !== 'quiet').map((id) => fixed(id, 'always')),
    ],
    changeLabel: t('app.starters.check.change'),
    only: ownerOnly(t, n),
  };
}

export function homeStarter(
  t: T,
  off: boolean,
  n: number,
  owner: boolean,
  go: { ai: () => void; list: () => void },
) {
  const fix = off && owner;
  return {
    starters: {
      line: off
        ? t('app.home.starters.off')
        : n > 0
          ? t('app.home.starters.week', { n })
          : t('app.home.starters.on'),
      off,
      action: fix ? t('app.home.starters.turnOn') : undefined,
    },
    onStarters: fix ? go.ai : go.list,
  };
}

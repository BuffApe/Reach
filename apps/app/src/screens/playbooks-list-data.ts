import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listPlaybooks } from 'flows-extension/contract';
import type { PlaybookListProps, PlaybookRow } from './PlaybookList.tsx';
import { READY_PLAYBOOKS, readyPlaybookWords } from './ready-playbooks.ts';
import { starterRowSummary } from './starter-words.ts';
import { loadOf } from './topics.ts';
import { useStarterReads } from './use-starters.ts';
import { useOnline } from './use-workspaces.ts';

type Item = RouteOutput<typeof listPlaybooks>['items'][number];

/** Where each way out of the playbook screens leads: set by the routes. */
export interface PlaybooksGo {
  onBack: () => void;
  onOpen: (key: string) => void;
  /** "Say it in a sentence": Flows already reads one into steps to check. */
  onSentence: () => void;
  /** The flow a playbook runs as, with who is in it by name. */
  onFlow: (id: string) => void;
  /** Where nobody-said-yes is fixed: Topics. */
  onTopics: () => void;
  onAi: () => void;
  onLimits: () => void;
  onEvents: () => void;
  onAddMoney: () => void;
  onReply: (thread: string) => void;
  onSendingReason?: (id: string | null) => void;
}

/** The line under a running playbook's name says what it did; one that needs a yes says so. */
function rowOf(t: ReturnType<typeof useT>, item: Item, locale: string): PlaybookRow {
  return {
    id: item.key,
    icon: item.icon as PlaybookRow['icon'],
    name: item.name,
    line: item.line,
    ...(item.waitlistSummary
      ? {
          end: t('app.waitlist.row', {
            n: new Intl.NumberFormat(locale).format(item.waitlistSummary.confirmed),
          }),
        }
      : item.state === 'on'
        ? { end: t('app.playbooks.did', { sent: item.sent }) }
        : {}),
    ...(item.state === 'cannot'
      ? {
          need: t(
            item.needsFirstNote
              ? 'app.nudge.event.row'
              : item.needsSignUps
                ? 'app.welcome.row.need'
                : 'app.playbooks.state.needs.consent',
          ),
        }
      : {}),
  };
}

/** The list: what is running (the starters and what she turned on), what is ready, and what comes later. */
export function useListRows(go: PlaybooksGo, open?: string) {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const list = useRoute(api, listPlaybooks, {});
  const items = list.data?.items ?? [];
  const triage =
    open === 'triage' || items.some((one) => one.key === 'triage' && one.state === 'starter');
  const check =
    open === 'check' || items.some((one) => one.key === 'check' && one.state === 'starter');
  const reads = useStarterReads(triage, check);
  const { week, summary } = reads;
  const ai = week.data;
  const rows = (states: readonly Item['state'][]) =>
    items
      .filter((one) => states.includes(one.state))
      .map((one) => ({
        ...rowOf(t, one, locale),
        ...starterRowSummary(
          t,
          one.key,
          ai && { sorted: ai.week.sorted, off: Boolean(ai.off) },
          summary.data,
        ),
      }));
  const available = rows(['ready', 'cannot', 'off']);
  const ready = READY_PLAYBOOKS.flatMap(([id, icon]): PlaybookRow[] => {
    if (items.some((item) => item.key === id && item.state === 'on')) return [];
    const live = available.find((row) => row.id === id);
    return [
      live ?? {
        id,
        icon,
        ...readyPlaybookWords(t, id, t('app.starters.ready.business')),
        ...(id === 'waitlist' ? {} : { need: t('app.starters.ready.pending'), unavailable: true }),
      },
    ];
  });
  const props: PlaybookListProps = {
    running: rows(['starter', 'on']),
    ready,
    existing: available.filter((row) => !ready.some((r) => row.id === r.id)),
    later: rows(['later']),
    open,
    onOpen: go.onOpen,
    onSentence: go.onSentence,
  };
  return {
    props,
    on: list.data?.on,
    reads,
    pending: list.isPending || (triage && week.isPending) || (check && summary.isPending),
    failed: list.isError || (triage && week.isError) || (check && summary.isError),
    refetch: () => {
      void list.refetch();
      if (triage) void week.refetch();
      if (check) void summary.refetch();
    },
  };
}

/** The playbooks screen's data. */
export function usePlaybooksList(go: PlaybooksGo) {
  const { props, pending, failed, refetch } = useListRows(go);
  const online = useOnline();
  return { ...props, load: loadOf(!failed && pending, failed), offline: !online, onRetry: refetch };
}

/** Reaches' row for Playbooks and Home's card read the same list. */
export function usePlaybookSummary() {
  const { api } = useShell();
  const list = useRoute(api, listPlaybooks, {}, { refetchInterval: 30_000 });
  const all = list.data?.items ?? [];
  const latestNudge = all
    .filter((one) => one.nudgeSummary)
    .sort((a, b) => (b.nudgeSummary?.at ?? '').localeCompare(a.nudgeSummary?.at ?? ''))[0];
  return {
    on: list.data?.on,
    starters: list.data?.items.some((one) => one.key === 'triage' && one.state === 'starter'),
    running: latestNudge ?? all.find((one) => one.state === 'on' && one.key !== 'waitlist'),
    waitlist: list.data?.items.find((one) => one.state === 'on' && one.key === 'waitlist')
      ?.waitlistSummary,
  };
}

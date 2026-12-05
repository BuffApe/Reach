import { useShell } from '@buffcore/app-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction } from '@buffcore/sdk/react';
import { router, useFocusEffect } from 'expo-router';
import { aiState, setAiSwitch } from 'knowledge-extension/contract';
import { useCallback, useState } from 'react';
import { getAi, listAi } from '../../../../packages/conversations/src/ai-contract.ts';
import {
  listKinds,
  listRecord,
} from '../../../../packages/conversations/src/ai-record-contract.ts';
import { offOf } from './ai-record-words.ts';
import { type BriefData, liveBriefLists, readBrief } from './brief-data.ts';
import { briefAiWords, briefCounts } from './brief-words.ts';
import { type HomeBriefProps, NEED_SHOWN } from './HomeBrief.tsx';
import { useMembers } from './inbox-data.ts';
import { useSenderKinds } from './inbox-kinds.ts';
import { kindedRow, rowOf } from './inbox-list.ts';
import { inboxPath, threadPath } from './inbox-paths.ts';
import { sinceDay } from './inbox-remind.ts';
import { clockOf } from './inbox-words.ts';
import { useWorkspace } from './use-workspace.ts';
import { useOnline } from './use-workspaces.ts';
import { readDomainSkip } from './workspace-choice.ts';

const EMPTY_AI = { sorted: 0, drafts: 0, sent: 0, handled: 0, drawn: 0 };

/** Read again on focus or reconnect, keeping the last complete brief in the signed-in cache. */
function useBriefRead(memberId: string, accountId: string) {
  const { api, queryClient } = useShell();
  const online = useOnline();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'offline'>('loading');
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    // biome-ignore lint/correctness/useExhaustiveDependencies: Try again starts a fresh read while focused.
    useCallback(() => {
      if (!online || !accountId) return;
      const read = new AbortController();
      setStatus('loading');
      void readBrief(api, Date.now(), read.signal).then(
        (brief) => {
          if (read.signal.aborted) return;
          queryClient.setQueryDefaults(['home-brief'], { gcTime: Infinity });
          queryClient.setQueryData(['home-brief', accountId, memberId], brief);
          setStatus('ready');
        },
        (error: unknown) => {
          if (read.signal.aborted) return;
          read.abort();
          setStatus(error instanceof TypeError ? 'offline' : 'error');
        },
      );
      return () => read.abort();
    }, [api, queryClient, accountId, memberId, online, attempt]),
  );
  const key = ['home-brief', accountId, memberId];
  const data = queryClient.getQueryData<BriefData>(key);
  const offline = !online || status === 'offline';
  return {
    data,
    offline,
    load: offline ? (data ? 'ready' : 'error') : status,
    key,
    retry: () => {
      setStatus('loading');
      setAttempt((n) => n + 1);
    },
  };
}

function useDomainSkipped(accountId: string, atDomain: boolean) {
  const [skipped, setSkipped] = useState<string>();
  useFocusEffect(
    useCallback(() => {
      if (!accountId || !atDomain) return;
      let focused = true;
      void readDomainSkip(accountId).then((value) => {
        if (focused) setSkipped(value ? accountId : undefined);
      });
      return () => {
        focused = false;
      };
    }, [accountId, atDomain]),
  );
  return atDomain && skipped === accountId;
}

export function useHomeBrief(
  next:
    | 'website'
    | 'first-email'
    | 'people'
    | 'domain'
    | 'domain-again'
    | 'domain-server'
    | null
    | undefined,
): { brief?: HomeBriefProps; offline: boolean; domainSkipped: boolean } {
  const { api, queryClient } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { accountId, isOwner } = useWorkspace();
  const { me, members } = useMembers();
  const domainSkipped = useDomainSkipped(accountId, next === 'domain');
  const { data, load, offline, key, retry } = useBriefRead(me.id, accountId);
  const [notice, setNotice] = useState<{ accountId: string; on: boolean }>();
  const change = useAction(api, setAiSwitch, [
    aiState.path,
    listRecord.path,
    listKinds.path,
    getAi.path,
    listAi.path,
  ]);
  const turn = async (on: boolean) => {
    if (offline || change.isPending) return;
    try {
      const state = await change.mutateAsync({ body: { on } });
      queryClient.setQueryData<BriefData>(key, (current) => current && { ...current, state });
      setNotice({ accountId, on });
    } catch {
      setNotice(undefined);
    }
  };

  const now = data?.now ?? Date.now();
  const open = data?.open.items ?? [];
  const { risk, need } = liveBriefLists(
    open,
    data?.mine.items ?? [],
    data?.sorts ?? new Map(),
    now,
    me.id,
    me.role !== 'watcher',
  );
  const kindOf = useSenderKinds([...risk, ...need.slice(0, NEED_SHOWN)]);
  const row = (x: (typeof open)[number]) => {
    const sort = data?.sorts.get(x.id);
    return {
      ...kindedRow(rowOf(x, { t, locale, now, members }), kindOf(x), t),
      sort: sort
        ? { kind: sort.kind, filed: sort.filed, unsure: sort.sure === 'low', forYou: sort.forYou }
        : undefined,
    };
  };
  const first = !(data?.open.brief?.receivedMail ?? open.length > 0);
  if (first && next !== null && !domainSkipped && load !== 'error')
    return { offline, domainSkipped };

  const team =
    me.role === 'watcher' ? [] : members.filter((m) => m.id !== me.id && m.role !== 'watcher');
  const mate = team
    .map((member) => ({
      member,
      answered: data?.open.brief?.answered.find((a) => a.memberId === member.id)?.count ?? 0,
      holds: open.filter((x) => x.holder?.memberId === member.id).length,
      online: open.some((x) => x.replying.includes(member.id)),
    }))
    .find((m) => m.answered + m.holds > 0);
  const state = data?.state;
  const off =
    state && !state.on && state.at
      ? offOf(t, locale, { by: state.by, at: state.at }, members)
      : undefined;
  const record = data?.record;
  const ai = record
    ? { ...record.week, handled: record.handled, drawn: record.week.drawnCents }
    : EMPTY_AI;
  return {
    offline,
    domainSkipped,
    brief: {
      first,
      load,
      asOf: offline && data ? clockOf(locale, new Date(now).toISOString()) : undefined,
      counts: briefCounts(
        new Intl.NumberFormat(locale).format,
        need.length,
        risk.length,
        ai.handled,
      ),
      risk: risk.map((x) => ({
        ...row(x),
        waiting: x.last ? sinceDay(locale, x.last.at, now) : undefined,
      })),
      need: need.slice(0, NEED_SHOWN).map(row),
      me: me.name,
      mate: mate && {
        name: mate.member.name,
        line: t('app.home.brief.team', {
          name: mate.member.first,
          answered: mate.answered,
          holds: mate.holds,
        }),
        online: mate.online,
      },
      ai: briefAiWords(
        ai,
        t,
        (cents) => formatMoney(locale, cents, 'USD'),
        off && t('app.home.brief.ai.off', off),
      ),
      recordUnavailable: !!data && !record,
      owner: isOwner && !offline,
      onOpen: (id) =>
        router.push(threadPath(id, risk.some((x) => x.id === id) ? 'everything' : 'for-me')),
      onNeedAll: () => router.push(inboxPath('for-me')),
      onAi: () => router.push('/more/ai/record'),
      onSwitch: () => void turn(true),
      backOn: notice?.accountId === accountId && notice.on && state?.on === true && !offline,
      onOff: () => void turn(false),
      onToastGone: () => setNotice(undefined),
      onRetry: retry,
    },
  };
}

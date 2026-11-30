import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { getStarterCheck } from 'flows-extension/contract';
import { aiDials } from 'knowledge-extension/contract';
import { useState } from 'react';
import { listRecord } from '../../../../packages/conversations/src/ai-record-contract.ts';
import { offOf, weekStart } from './ai-record-words.ts';
import { useMembers } from './inbox-data.ts';
import { checkStarter, triageStarter } from './starter-words.ts';

export function useStarterWeek(enabled: boolean) {
  const { api } = useShell();
  const [weekFrom] = useState(() => weekStart(Date.now()));
  return useRoute(
    api,
    listRecord,
    {
      query: { limit: 1, weekFrom },
    },
    { enabled },
  );
}

export function useCheckSummary(enabled: boolean) {
  const { api } = useShell();
  return useRoute(api, getStarterCheck, {}, { enabled });
}

export function useStarterDetail(
  key: string,
  desk: ReturnType<typeof useStarterReads>,
  go: {
    onAi: () => void;
    onLimits: () => void;
  },
) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const triage = key === 'triage';
  const check = key === 'check';
  const { me, members, load, retry } = useMembers(triage || check);
  const dials = useRoute(api, aiDials, {}, { enabled: triage });
  const viewer = {
    owner: me.role === 'owner',
    ownerName: members.find((member) => member.role === 'owner')?.first,
  };
  const { week, summary } = desk;
  const starter =
    triage && week.data && dials.data
      ? triageStarter(t, locale, {
          ...viewer,
          week: week.data.week,
          off: offOf(t, locale, week.data.off, [me, ...members]),
          dials: dials.data.items,
          onAi: go.onAi,
        })
      : check && summary.data
        ? checkStarter(t, locale, {
            ...viewer,
            ...summary.data,
            onLimits: go.onLimits,
          })
        : undefined;

  return {
    starter,
    noRecipe: check,
    pending:
      (triage && (dials.isPending || week.isPending)) ||
      (check && summary.isPending) ||
      ((triage || check) && load === 'loading'),
    failed:
      (triage && (dials.isError || week.isError)) ||
      (check && summary.isError) ||
      ((triage || check) && load === 'error'),
    retry: () => {
      if (triage) void dials.refetch();
      if (triage || check) retry();
    },
  };
}

export function useStarterReads(triage: boolean, check: boolean) {
  return {
    week: useStarterWeek(triage),
    summary: useCheckSummary(check),
  };
}

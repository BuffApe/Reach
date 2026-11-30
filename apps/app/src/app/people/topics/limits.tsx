import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import {
  getStarterCheck,
  getWeeklyLimit,
  setWeeklyLimit,
  WEEKLY_LIMIT_CHOICES,
} from 'flows-extension/contract';
import { getUpdateCard } from 'flows-extension/update-contract';
import { LimitsView } from '../../../screens/LimitsView.tsx';
import { loadOf } from '../../../screens/topics.ts';
import { useOwner, useWorkspace } from '../../../screens/use-workspace.ts';
import { useOnline } from '../../../screens/use-workspaces.ts';

export default function Limits() {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { isOwner } = useWorkspace();
  const owner = useOwner();
  const online = useOnline();
  const read = useRoute(api, getWeeklyLimit, {});
  const save = useAction(api, setWeeklyLimit, [
    getWeeklyLimit.path,
    getStarterCheck.path,
    getUpdateCard.path,
  ]);
  const fmt = new Intl.NumberFormat(locale).format;
  const limit = read.data?.limit;
  const atLimit = read.data?.atLimit ?? 0;
  const choices =
    limit === undefined || WEEKLY_LIMIT_CHOICES.some((n) => n === limit)
      ? WEEKLY_LIMIT_CHOICES
      : [...WEEKLY_LIMIT_CHOICES, limit].sort((a, b) => a - b);
  const canChange = isOwner && online && !save.isPending;
  return (
    <LimitsView
      limit={limit ?? 0}
      options={choices.map((n) => ({
        id: String(n),
        label: t('app.limits.option', { n: fmt(n) }),
      }))}
      atLimit={t(atLimit > 0 ? 'app.limits.at' : 'app.limits.none', {
        n: atLimit,
        limit: fmt(limit ?? 0),
      })}
      load={loadOf(read.isPending, read.isError)}
      offline={!online}
      failed={save.isError ? t('app.limits.failed') : undefined}
      only={
        isOwner
          ? undefined
          : t('app.aiDial.ownerOnly', { name: owner?.first ?? t('app.team.role.owner') })
      }
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/flows/playbooks/check'))}
      onRetry={() => void read.refetch()}
      onLimit={
        canChange
          ? (next) => {
              if (next !== limit) save.mutate({ body: { limit: next } });
            }
          : undefined
      }
    />
  );
}

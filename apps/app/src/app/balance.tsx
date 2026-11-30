import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { getSite } from 'reach-extension/contract';
import { BalanceView } from '../screens/BalanceView.tsx';
import { drawRows, useBalance } from '../screens/balance.ts';
import { emailRate, emailsLeft } from '../screens/rate.ts';
import { useOwner, useWorkspace } from '../screens/use-workspace.ts';

/**
 * Balance (C-012), pushed from Home or More: what is left, a heads-up when it is low, a clear stop
 * at zero, and the recent draws in plain words. Adding money is its one action. Anyone else reads
 * the workspace's balance by its name, with the Owner's face where Add money would be.
 */
export default function Balance() {
  const t = useT();
  const { locale } = useLocale();
  const { query, data, text, level } = useBalance();
  const left = data?.freeLeft ?? 0;
  // Only the Owner adds money (C-125): anyone else is told who does, instead of being offered it.
  const { isOwner } = useWorkspace();
  const owner = useOwner();
  const { api } = useShell();
  const site = useRoute(api, getSite, {}, { enabled: !isOwner });
  const workspace = isOwner
    ? undefined
    : site.data?.profile?.businessName ||
      (owner ? t('app.workspaces.unnamed.team', { first: owner.first }) : undefined);
  return (
    <BalanceView
      {...(isOwner ? { onAdd: () => router.push('/balance/add') } : owner ? { owner } : {})}
      {...(workspace ? { workspaceName: workspace } : {})}
      balance={text}
      level={level}
      // Running low says about how many emails are left (HOME-08).
      emailsLeft={data ? emailsLeft(data.balanceCents) : undefined}
      draws={drawRows(t, locale, data?.entries ?? [], isOwner ? undefined : owner?.first)}
      freeLeft={left > 0 ? left : undefined}
      rate={emailRate(locale)}
      load={query.isPending ? 'loading' : query.isError ? 'error' : 'ready'}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
      onRetry={() => void query.refetch()}
    />
  );
}

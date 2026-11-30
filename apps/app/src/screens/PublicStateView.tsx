import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { LoadState } from './LoadState.tsx';
import { PublicFrame } from './PublicFrame.tsx';
import type { PublicState } from './public-page.ts';

export interface PublicStateViewProps {
  state: PublicState;
  offline?: boolean;
  onRetry: () => void;
}

/**
 * What a business's own person sees before there is a page for them (C-064): the link is on its way,
 * it could not be read, or it was never ours. It names no business: an unknown link names nobody.
 */
export function PublicStateView(p: PublicStateViewProps) {
  const t = useT();
  return (
    <PublicFrame business={t('app.public.fallbackName')}>
      {p.offline ? (
        <StateLine tone="offline" title={t('app.wlpage.offline')} />
      ) : p.state === 'unknown' ? (
        <>
          <Text variant="heading-1">{t('app.public.unknown.title')}</Text>
          <Text color="text-muted">{t('app.public.unknown.body')}</Text>
        </>
      ) : (
        <LoadState card load={p.state === 'loading' ? 'loading' : 'error'} onRetry={p.onRetry} />
      )}
    </PublicFrame>
  );
}

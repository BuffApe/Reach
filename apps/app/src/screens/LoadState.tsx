import { useT } from '@buffcore/i18n/react';
import { StateLine, StateRows } from '../../../../design/components/StateLine.tsx';

/**
 * A read on its way or failed, in place of the content (polish PC-03): quiet rows while it loads,
 * in a card on the canvas (`card`) or bare in a white pane; one line with Try again when it failed.
 * Never a tinted box, and never "nothing was charged": a read charges nothing.
 */
export function LoadState(p: { load: 'loading' | 'error'; onRetry?: () => void; card?: boolean }) {
  const t = useT();
  if (p.load === 'loading') return <StateRows card={p.card} label={t('app.load.title')} />;
  return (
    <StateLine
      tone="error"
      title={t('app.load.error.title')}
      body={t('app.load.error.body')}
      action={{ label: t('app.load.retry'), onPress: p.onRetry }}
    />
  );
}

import { ErrorState, Loading, useAdmin } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import { getProviders } from 'reach-extension/contract';
import { useCallback, useEffect, useState } from 'react';
import type { z } from 'zod';
import { ProvidersView } from './ProvidersView.tsx';

type Answer = z.infer<typeof getProviders.response>;

/** BuffCore's own screens, which a product can reach only by their address. */
export const STATUS_PATH = '/operations/status';
export const ERRORS_PATH = '/operations/errors';

/**
 * The providers panel on the Overview (C-131): the services Reach depends on, read from
 * `reach.get_providers`, which takes each state from BuffCore's own Status answer. It only reads; the
 * Overview is the Owners'. A row opens the screen that explains it.
 */
export function ProvidersPanel() {
  const t = useT();
  const { api } = useAdmin();
  const [read, setRead] = useState<{
    answer?: Answer;
    error?: unknown;
    load?: 'loading' | 'error';
  }>({ load: 'loading' });
  const ask = useCallback(async () => {
    setRead({ load: 'loading' });
    try {
      setRead({ answer: await api.call(getProviders, {}) });
    } catch (error) {
      setRead({ load: 'error', error });
    }
  }, [api]);
  useEffect(() => {
    void ask();
  }, [ask]);

  if (read.load === 'loading') return <Loading label={t('admin.reach.providers.loading')} />;
  if (!read.answer) return <ErrorState error={read.error} onRetry={() => void ask()} />;
  return (
    <ProvidersView
      rows={read.answer.rows}
      checkedAt={read.answer.checkedAt}
      // The server's mail settings (C-139): the shared domain and the footer, read-only.
      mail={read.answer.mail}
      now={new Date().toISOString()}
      onOpenErrors={() => window.location.assign(ERRORS_PATH)}
      onOpenStatus={() => window.location.assign(STATUS_PATH)}
    />
  );
}

import type { T } from '@buffcore/i18n';
import { useT } from '@buffcore/i18n/react';
import { ToastHost } from '../../../../design/components/Toast.tsx';

/**
 * A write that didn't go through, in the reader's words (C-125): a refusal (403) says the role can't,
 * anything else that nothing changed. None when every write went through. The screen stays as it
 * was: a refused tap never turns a whole screen into "That didn't load".
 */
export function failedOf(t: T, ...errors: readonly unknown[]): string | undefined {
  const error = errors.find(Boolean);
  if (!error) return undefined;
  const status = (error as { status?: unknown }).status;
  return t(status === 403 ? 'app.people.refused' : 'app.people.notSaved');
}

/** That failure, as one toast over a page that stays as it was, until it is dismissed. */
export function FailedToast({ message, onDismiss }: { message?: string; onDismiss?: () => void }) {
  const t = useT();
  if (!message) return null;
  return (
    <ToastHost
      toasts={[{ id: 'failed', message, tone: 'error', duration: 0 }]}
      dismissLabel={t('app.people.dismiss')}
      onDismiss={() => onDismiss?.()}
      aboveTabs
    />
  );
}

import { Icon, IconButton } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import type { ReactNode } from 'react';

/**
 * What an action did, once it worked: a glyph and one sentence over what it changed, never a
 * tinted box (DESIGN.md, status), and a quiet way to let it go.
 */
export function DoneLine({ children, onDismiss }: { children: ReactNode; onDismiss?: () => void }) {
  const t = useT();
  return (
    <div role="status" style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
      <Icon name="circle-check" />
      <span>{children}</span>
      {onDismiss ? (
        <IconButton
          icon="x"
          size="sm"
          label={t('admin.reach.done.dismiss')}
          onClick={onDismiss}
          style={{ marginInlineStart: 'auto' }}
        />
      ) : null}
    </div>
  );
}

import { Icon } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import type { CSSProperties } from 'react';

/** A Reach tab on a workspace's page that only an Owner reads (C-125): Lines, Balance or Money. */
export type OwnersTab = 'lines' | 'balance' | 'money';

const quiet: CSSProperties = {
  display: 'flex',
  gap: 'var(--space-2)',
  alignItems: 'center',
  margin: 0,
  color: 'var(--text-muted)',
};

/**
 * What a tab says to an operator whose role can't read it (CONSOLE-01): one muted line with the
 * shield, in place of a read the route would refuse into an error. Never a red error state.
 */
export function OwnersOnly({ tab }: { tab: OwnersTab }) {
  const t = useT();
  return (
    <p style={quiet}>
      <Icon name="shield-check" />
      {t('admin.reach.workspace.ownersOnly', { tab })}
    </p>
  );
}

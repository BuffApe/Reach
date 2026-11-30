import type { IconName } from '@buffcore/admin-shell';
import { Icon } from '@buffcore/admin-shell';
import type { ReactNode } from 'react';

/**
 * Where a workspace stands, in the console, as one calm line (CONSOLE-13): a glyph in its ink and a
 * body sentence, with no fill and no border, as the Sending tab's paused line and `DoneLine` draw it.
 * Held (nothing left to send with, a domain that waits) is `attention-ink`; never a tinted `Banner`.
 */
export function StateLine({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <p style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', margin: 0 }}>
      <Icon name={icon} style={{ color: 'var(--attention-ink)', flexShrink: 0 }} />
      <span>{children}</span>
    </p>
  );
}

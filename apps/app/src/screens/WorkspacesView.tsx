import { useT } from '@buffcore/i18n/react';
import { Card } from '../../../../design/components/Card.tsx';
import { WorkspaceRow } from '../../../../design/components/WorkspaceRow.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

/** A workspace you belong to, from `GET /v1/me`'s accounts: its name and your role, in words. */
export interface WorkspaceItem {
  id: string;
  name: string;
  /** "Teammate · Maya’s team", "Owner · Your own". */
  line: string;
  /** The one open on this device. */
  open: boolean;
}

export interface WorkspacesViewProps {
  workspaces: readonly WorkspaceItem[];
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
  onBack: () => void;
  /** Opens that workspace's Home; it stays the one open on this device. */
  onOpen: (id: string) => void;
}

/**
 * The workspaces (C-126), from More's top row or the rail's head: each one you belong to, with
 * your role in it and the open one checked. Opening one needs the connection.
 */
export function WorkspacesView(p: WorkspacesViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.workspaces.title')}
      intro={t('app.workspaces.lead')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      <Card>
        {p.workspaces.map((w, i) => (
          <WorkspaceRow
            key={w.id}
            first={i === 0}
            name={w.name}
            line={w.line}
            open={w.open}
            muted={p.offline && !w.open}
            onPress={p.offline ? undefined : () => p.onOpen(w.id)}
          />
        ))}
      </Card>
    </PageFrame>
  );
}

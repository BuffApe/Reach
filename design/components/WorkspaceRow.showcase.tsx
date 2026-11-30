import { useT } from '@buffcore/i18n/react';
import { Card } from './Card.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';
import { WorkspaceRow } from './WorkspaceRow.tsx';

/** The workspace open, to switch from More; the list with the open one checked; and a lone one. */
export function WorkspaceRowShowcase() {
  const t = useT();
  const w = (key: string) => t(`design.workspace.${key}`);
  return (
    <Board title={t('design.workspaceRow.title')}>
      <State caption={t('design.state.workspace.more')}>
        <Card>
          <WorkspaceRow
            first
            name={w('team')}
            line={w('teamLine')}
            action={w('switch')}
            onPress={noop}
          />
        </Card>
      </State>
      <State caption={t('design.state.workspace.list')}>
        <Card>
          <WorkspaceRow first open name={w('team')} line={w('teamLine')} onPress={noop} />
          <WorkspaceRow name={w('own')} line={w('ownLine')} onPress={noop} />
        </Card>
      </State>
      <State caption={t('design.state.workspace.offline')}>
        <Card>
          <WorkspaceRow first open name={w('team')} line={w('teamLine')} />
          <WorkspaceRow muted name={w('own')} line={w('ownLine')} />
        </Card>
      </State>
      <State caption={t('design.state.workspace.one')}>
        <Card>
          <WorkspaceRow first open name={w('own')} line={w('ownLine')} />
        </Card>
      </State>
    </Board>
  );
}

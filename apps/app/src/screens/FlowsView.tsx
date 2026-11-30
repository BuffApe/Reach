import { useT } from '@buffcore/i18n/react';
import { Button } from '@buffcore/ui';
import { EmptyState } from '../../../../design/components/EmptyState.tsx';
import { ListDetail } from '../../../../design/components/ListDetail.tsx';
import { FlowList, type FlowListProps, FlowsPane } from './FlowList.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { useSize } from './size.tsx';

export type { FlowListProps, FlowRow, FlowState } from './FlowList.tsx';

export interface FlowsViewProps extends FlowListProps {
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
}

/**
 * Flows (C-068, `/flows`): what is running, what is waiting for her and what is off, each a
 * playbook's row (SEND-05): a quiet glyph, the name on one line over its short recipe, and what it
 * sent at the end. The heading says the state, so no row repeats it; only one that waits for her
 * says "Needs you". A new one starts from a sentence or a template. On a tablet or a computer it is
 * the desk (SEND-13): the list in its pane, and the open flow beside it.
 */
export function FlowsView(p: FlowsViewProps) {
  const t = useT();
  const size = useSize();
  if (size !== 'phone') {
    return (
      <ListDetail
        size={size}
        list={<FlowsPane p={p} load={p.load} offline={p.offline} onRetry={p.onRetry} />}
        hint={t(p.rows.length === 0 ? 'app.flows.none.body' : 'app.flows.pick')}
        hintIcon="list-checks"
      />
    );
  }
  return (
    <PageFrame
      title={t('app.flows.title')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" disabled={p.offline} onPress={p.onNew}>
          {t('app.flows.new')}
        </Button>
      }
    >
      {p.rows.length === 0 ? (
        <EmptyState
          icon="list-checks"
          title={t('app.flows.none.title')}
          body={t('app.flows.none.body')}
        />
      ) : null}
      <FlowList p={p} />
    </PageFrame>
  );
}

import { useT } from '@buffcore/i18n/react';
import { EmptyState } from './EmptyState.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

export function EmptyStateShowcase() {
  const t = useT();
  return (
    <Board title={t('design.empty.name')}>
      <State caption={t('design.state.withAction')}>
        <EmptyState
          icon="users"
          title={t('design.empty.title')}
          body={t('design.empty.body')}
          actionLabel={t('design.empty.action')}
          onAction={noop}
        />
      </State>
      <State caption={t('design.state.noAction')}>
        <EmptyState
          icon="message-square-text"
          title={t('design.empty.quietTitle')}
          body={t('design.empty.quietBody')}
        />
      </State>
    </Board>
  );
}

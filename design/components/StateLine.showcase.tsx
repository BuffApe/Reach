import { useT } from '@buffcore/i18n/react';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';
import { StateLine, StateRows } from './StateLine.tsx';

/** Every tone of the state line, and the rows that stand in while a page loads. */
export function StateLineShowcase() {
  const t = useT();
  return (
    <Board title={t('design.stateLine.name')}>
      <State caption={t('design.stateLine.error')}>
        <StateLine
          tone="error"
          title={t('app.load.error.title')}
          body={t('app.load.error.body')}
          action={{ label: t('app.load.retry'), onPress: noop }}
        />
      </State>
      <State caption={t('design.stateLine.offline')}>
        <StateLine
          tone="offline"
          title={t('app.net.offline.title')}
          body={t('app.net.offline.body')}
        />
      </State>
      <State caption={t('design.stateLine.held')}>
        <StateLine
          tone="held"
          title={t('app.balance.zero.title')}
          body={t('app.balance.zero.body')}
        />
      </State>
      <State caption={t('design.stateLine.low')}>
        <StateLine tone="low" title={t('app.balance.low.title')} body={t('app.balance.low.body')} />
      </State>
      <State caption={t('design.stateLine.done')}>
        <StateLine
          tone="done"
          title={t('app.postal.saved.title')}
          body={t('app.postal.saved.body')}
        />
      </State>
      <State caption={t('design.stateLine.waiting')}>
        <StateLine
          tone="waiting"
          icon="loader-circle"
          title={t('app.add.paying.title')}
          body={t('app.add.paying.body')}
        />
      </State>
      <State caption={t('design.stateLine.loading')}>
        <StateRows card label={t('app.load.title')} />
      </State>
    </Board>
  );
}

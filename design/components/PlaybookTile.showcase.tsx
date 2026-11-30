import { useT } from '@buffcore/i18n/react';
import { PlaybookRows, PlaybookTile } from './PlaybookTile.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** A playbook's row: ready to turn on, running with what it did, and needing something first. */
export function PlaybookTileShowcase() {
  const t = useT();
  const tile = {
    icon: 'sprout' as const,
    title: t('design.playbook.title'),
    description: t('design.playbook.description'),
    first: true,
    onPress: noop,
  };
  return (
    <Board title={t('design.playbook.name')}>
      <State caption={t('design.state.playbook.ready')}>
        <PlaybookRows>
          <PlaybookTile {...tile} />
        </PlaybookRows>
      </State>
      <State caption={t('design.state.playbook.running')}>
        <PlaybookRows>
          <PlaybookTile {...tile} end={t('design.playbook.end')} />
        </PlaybookRows>
      </State>
      <State caption={t('design.state.playbook.needs')}>
        <PlaybookRows>
          <PlaybookTile {...tile} need={t('design.playbook.need')} />
        </PlaybookRows>
      </State>
      <State caption={t('design.state.playbook.selected')}>
        <PlaybookRows bare>
          <PlaybookTile {...tile} bare selected end={t('design.playbook.end')} />
          <PlaybookTile {...tile} bare first={false} need={t('design.playbook.need')} />
        </PlaybookRows>
      </State>
    </Board>
  );
}

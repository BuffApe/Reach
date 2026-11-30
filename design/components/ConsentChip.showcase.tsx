import { useT } from '@buffcore/i18n/react';
import { ConsentChip } from './ConsentChip.tsx';
import { Board, State } from './ShowcaseKit.showcase.tsx';

export function ConsentChipShowcase() {
  const t = useT();
  return (
    <Board title={t('design.consent.name')}>
      <State caption={t('design.state.agreed')}>
        <ConsentChip consent="agreed" label={t('design.consent.agreed')} />
      </State>
      <State caption={t('design.state.waiting')}>
        <ConsentChip consent="waiting" label={t('design.consent.waiting')} />
      </State>
      <State caption={t('design.state.stopped')}>
        <ConsentChip consent="stopped" label={t('design.consent.stopped')} />
      </State>
    </Board>
  );
}

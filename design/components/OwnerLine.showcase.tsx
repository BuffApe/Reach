import { useT } from '@buffcore/i18n/react';
import { OwnerLine } from './OwnerLine.tsx';
import { Board, State } from './ShowcaseKit.showcase.tsx';

/** Who does what the reader's role can't: one line, and one that wraps, with the Owner's face. */
export function OwnerLineShowcase() {
  const t = useT();
  const owner = { name: t('design.ownerLine.owner') };
  return (
    <Board title={t('design.ownerLine.name')}>
      <State caption={t('design.state.ownerShort')}>
        <OwnerLine owner={owner}>{t('design.ownerLine.short')}</OwnerLine>
      </State>
      <State caption={t('design.state.ownerLong')}>
        <OwnerLine owner={owner}>{t('design.ownerLine.long')}</OwnerLine>
      </State>
    </Board>
  );
}

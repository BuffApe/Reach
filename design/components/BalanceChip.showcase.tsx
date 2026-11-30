import { useT } from '@buffcore/i18n/react';
import { BalanceChip } from './BalanceChip.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

export function BalanceChipShowcase() {
  const t = useT();
  return (
    <Board title={t('design.balance.name')}>
      <State caption={t('design.state.enough')}>
        <BalanceChip
          label={t('design.balance.label')}
          amount={t('design.balance.ok')}
          onPress={noop}
        />
      </State>
      <State caption={t('design.state.low')}>
        <BalanceChip
          label={t('design.balance.label')}
          amount={t('design.balance.lowAmount')}
          low
          hint={t('design.balance.hint')}
          onPress={noop}
        />
      </State>
    </Board>
  );
}

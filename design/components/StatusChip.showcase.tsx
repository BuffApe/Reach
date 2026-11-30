import { useT } from '@buffcore/i18n/react';
import { Board, State } from './ShowcaseKit.showcase.tsx';
import { StatusChip } from './StatusChip.tsx';

export function StatusChipShowcase() {
  const t = useT();
  return (
    <Board title={t('design.status.name')}>
      <State caption={t('design.state.sent')}>
        <StatusChip status="sent" label={t('design.status.sent')} />
      </State>
      <State caption={t('design.state.held')}>
        <StatusChip status="held" label={t('design.status.held')} />
      </State>
      <State caption={t('design.state.paused')}>
        <StatusChip status="paused" label={t('design.status.paused')} />
      </State>
    </Board>
  );
}

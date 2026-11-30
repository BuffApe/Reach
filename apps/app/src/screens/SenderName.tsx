import { useT } from '@buffcore/i18n/react';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';

/** How a shared address signs a reply: with the writer's name, or the address's own. */
export type SignAs = 'person' | 'address';

export interface SenderNameProps {
  /** The writer's name as it goes ("Sam at Lumen Notes"), built by the route. */
  writer: string;
  /** The address's own name ("Lumen Notes"). */
  own: string;
  address: string;
  selected: SignAs;
  onSelect: (sign: SignAs) => void;
}

/**
 * A shared address's sender name (C-113): a reply from hello@ goes with the name of whoever on the
 * team wrote it, by default, or always with the address's own name, as rows with an ink radio in
 * one card (look C). Under them, the From line people see.
 */
export function SenderName(p: SenderNameProps) {
  const t = useT();
  const name = p.selected === 'person' ? p.writer : p.own;
  return (
    <Card title={t('app.sendas.sign.title')}>
      <ChoiceRows
        label={t('app.sendas.sign.title')}
        options={[
          { id: 'person', label: p.writer, sub: t('app.sendas.sign.person') },
          { id: 'address', label: p.own, sub: t('app.sendas.sign.address') },
        ]}
        selected={p.selected}
        onSelect={(id) => p.onSelect(id as SignAs)}
      />
      <Figure tone="muted" size="sm">
        {t('app.sendas.sign.preview', { name, address: p.address })}
      </Figure>
    </Card>
  );
}

import { useT } from '@buffcore/i18n/react';
import { type Option, Sheet } from '@buffcore/ui';
import { useState } from 'react';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { type Fact, FactRows } from '../../../../design/components/FactRows.tsx';
import type { LineOwner } from './LineOwner.tsx';
import { useSize } from './size.tsx';

export interface LineFactsProps {
  owner?: LineOwner;
  purpose: string;
  purposes: readonly Option[];
  hours: string;
  can: string;
  loginCodes?: boolean;
  /** Whose the codes are, on someone else's phone (C-087). */
  codesBy?: string;
  /** A Watcher's phone: what it is for is said, not chosen (C-087). */
  readOnly?: boolean;
  onPurpose: (id: string) => void;
}

/** What it is for, picked in a sheet of rows with an ink radio; on a teammate's own, only said. */
function PurposeSheet(p: LineFactsProps & { open: boolean; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet
      open={p.open}
      title={t('app.line.purpose')}
      onClose={p.onClose}
      closeLabel={t('app.close')}
    >
      <ChoiceRows
        label={t('app.line.purpose')}
        options={p.purposes}
        selected={p.purpose}
        onSelect={(id) => {
          p.onPurpose(id);
          p.onClose();
        }}
      />
    </Sheet>
  );
}

/**
 * A line's facts, as fact rows in one white card (look C): what it is used for (one row; she taps it
 * to change it, except on a teammate's own), its hours, what it can do, that its login codes are
 * hers only, and who answers it when nobody owns it. Labels are muted, values ink.
 */
export function LineFacts(p: LineFactsProps) {
  const t = useT();
  const desk = useSize() !== 'phone';
  const [picking, setPicking] = useState(false);
  const chosen = p.purposes.find((o) => o.id === p.purpose)?.label ?? '';
  const mine = !p.readOnly && p.owner?.kind !== 'mate';
  const codes = p.codesBy
    ? t('app.line.codes.bodyOf', { name: p.codesBy })
    : t('app.line.codes.body');
  const facts: Fact[] = [
    {
      id: 'for',
      label: t('app.line.usedFor'),
      value: chosen,
      onPress: mine ? () => setPicking(true) : undefined,
    },
    { id: 'hours', label: t('app.line.hours'), value: p.hours, tabular: true },
    { id: 'can', label: t('app.line.can'), value: p.can },
    ...(p.loginCodes ? [{ id: 'codes', label: t('app.line.codes.label'), value: codes }] : []),
    ...(p.owner ? [] : [{ id: 'owner', label: t('app.line.owner'), value: t('app.line.you') }]),
  ];
  return (
    <Card>
      <FactRows facts={facts} desk={desk} />
      {mine ? <PurposeSheet {...p} open={picking} onClose={() => setPicking(false)} /> : null}
    </Card>
  );
}

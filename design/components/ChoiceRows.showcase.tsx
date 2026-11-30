import { useLocale, useT } from '@buffcore/i18n/react';
import { Card } from './Card.tsx';
import { type Choice, ChoiceChips, ChoiceRows } from './ChoiceRows.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** Pick one in ink: rows with a radio (one and two lines), ways in, one-tap rows and chips. */
export function ChoiceRowsShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.choice.${key}`);
  const roles: Choice[] = ['teammate', 'watcher'].map((id) => ({
    id,
    label: word(id),
    sub: word(`${id}Sub`),
  }));
  const limits: Choice[] = ['two', 'four', 'seven'].map((id) => ({ id, label: word(id) }));
  const ways: Choice[] = [
    { id: 'sheet', label: word('sheet'), sub: word('sheetSub'), icon: 'file-text' },
    { id: 'stripe', label: word('stripe'), sub: word('stripeSub'), icon: 'credit-card' },
  ];
  const times: Choice[] = ['later', 'tomorrow', 'monday'].map((id) => ({ id, label: word(id) }));
  const { locale } = useLocale();
  // Made-up days, said through `Intl` as the reminder's sheet says them ("Tue, Nov 24").
  const dates: Choice[] = ['24', '25', '26', '30'].map((day) => ({
    id: day,
    label: new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(Date.parse(`2026-11-${day}T12:00:00Z`)),
  }));
  const templates: Choice[] = ['welcome', 'receipt', 'trial'].map((id) => ({
    id,
    label: word(id),
    sub: word(`${id}Sub`),
  }));
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.choice.pick')}>
        <Card title={word('roleQuestion')}>
          <ChoiceRows
            label={word('roleQuestion')}
            options={roles}
            selected="teammate"
            onSelect={noop}
          />
        </Card>
      </State>
      <State caption={t('design.state.choice.short')}>
        <Card>
          <ChoiceRows label={word('limit')} options={limits} selected="four" onSelect={noop} />
        </Card>
      </State>
      <State caption={t('design.state.choice.none')}>
        <Card>
          <ChoiceRows label={word('limit')} options={limits} onSelect={noop} />
        </Card>
      </State>
      <State caption={t('design.state.choice.go')}>
        <Card>
          <ChoiceRows label={word('ways')} options={ways} tap="go" onSelect={noop} />
        </Card>
      </State>
      <State caption={t('design.state.choice.do')}>
        <ChoiceRows label={word('snooze')} options={times} tap="do" onSelect={noop} />
      </State>
      <State caption={t('design.state.choice.columns')}>
        <ChoiceRows label={word('onDate')} options={dates} tap="do" columns={2} onSelect={noop} />
      </State>
      <State caption={t('design.state.choice.chips')}>
        <ChoiceChips
          label={word('template')}
          options={templates}
          selected="receipt"
          onSelect={noop}
        />
      </State>
      <State caption={t('design.state.choice.chipsMd')}>
        <ChoiceChips
          label={word('limit')}
          options={limits}
          selected="four"
          size="md"
          onSelect={noop}
        />
      </State>
    </Board>
  );
}

import { useLocale, useT } from '@buffcore/i18n/react';
import { Card } from './Card.tsx';
import { FactRows } from './FactRows.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/**
 * A person's facts in a card, a line's settings that open a sheet, counts at the row's end, and the
 * same rows on a computer.
 */
export function FactRowsShowcase() {
  const t = useT();
  const { locale } = useLocale();
  const count = (n: number) => new Intl.NumberFormat(locale).format(n);
  const word = (key: string) => t(`design.facts.${key}`);
  const person = [
    { id: 'zone', label: word('zone'), value: word('zoneValue'), help: word('zoneHelp') },
    { id: 'from', label: word('from'), value: word('fromValue') },
    { id: 'tags', label: word('tags'), value: word('tagsValue') },
  ];
  const line = [
    { id: 'for', label: word('usedFor'), value: word('usedForValue'), onPress: noop },
    { id: 'can', label: word('can'), value: word('canValue') },
    { id: 'answers', label: word('answers'), value: word('answersValue'), onPress: noop },
  ];
  const counts = [
    { id: 'rows', label: word('rows'), value: count(260), tabular: true },
    {
      id: 'merged',
      label: word('merged'),
      value: count(2),
      help: word('mergedHelp'),
      tabular: true,
    },
  ];
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.facts.person')}>
        <Card title={word('about')}>
          <FactRows facts={person} />
        </Card>
      </State>
      <State caption={t('design.state.facts.open')}>
        <Card>
          <FactRows facts={line} />
        </Card>
      </State>
      <State caption={t('design.state.facts.ends')}>
        <Card title={word('details')}>
          <FactRows facts={counts} ends />
        </Card>
      </State>
      <State caption={t('design.state.facts.desk')}>
        <Card title={word('about')}>
          <FactRows facts={person} desk />
        </Card>
      </State>
    </Board>
  );
}

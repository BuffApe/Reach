import { useLocale, useT } from '@buffcore/i18n/react';
import { Results, type ResultsProps } from './Results.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

const FUNNEL = [
  ['sent', 1200],
  ['delivered', 1176],
  ['opened', 612],
  ['clicked', 144],
  ['answered', 38],
] as const;
const DAYS = [120, 340, 560, 410, 240, 180, 90] as const;

/** Every state of the results, light and dark: complete, partial, paused, tiny, none, and as a table. */
export function ResultsShowcase() {
  const t = useT();
  const { locale } = useLocale();
  const word = (key: string) => t(`design.results.${key}`);
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  const money = (cents: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(cents / 100);
  const day = (i: number) =>
    new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 10, 9 + i)),
    );
  const pct = new Intl.NumberFormat(locale, { style: 'percent' });
  // Each rate under its figure: delivered of sent, the rest of delivered.
  const RATE: Record<string, [string, number]> = {
    delivered: ['delivered', 1200],
    opened: ['opened', 1176],
    clicked: ['clicked', 1176],
    answered: ['replied', 1176],
  };
  const rateOf = (id: string, value: number) => {
    const r = RATE[id];
    return r ? { rate: t(`app.results.rate.${r[0]}`, { rate: pct.format(value / r[1]) }) } : {};
  };
  const figures = [
    ...FUNNEL.map(([id, value]) => ({
      id,
      label: word(id),
      value: n(value),
      ...rateOf(id, value),
    })),
    { id: 'cost', label: word('cost'), value: money(3104) },
  ];
  const base: ResultsProps = {
    figures,
    funnelTitle: word('funnel'),
    funnelAlt: word('funnelAlt'),
    funnel: FUNNEL.map(([id, value]) => ({ id, label: word(id), value, display: n(value) })),
    daysTitle: word('days'),
    daysAlt: word('daysAlt'),
    days: DAYS.map((value, i) => ({ id: `d${i}`, label: day(i), value, display: n(value) })),
    view: 'chart',
    onView: noop,
    chartLabel: word('chart'),
    tableLabel: word('table'),
  };
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.results.full')}>
        <Results {...base} />
      </State>
      <State caption={t('design.state.results.table')}>
        <Results {...base} view="table" />
      </State>
      <State caption={t('design.state.results.partial')}>
        <Results
          {...base}
          figures={figures.slice(0, 2)}
          funnel={base.funnel?.slice(0, 2)}
          days={base.days?.slice(0, 3)}
          partial={word('partial')}
        />
      </State>
      <State caption={t('design.state.results.paused')}>
        <Results {...base} paused={{ title: word('pausedTitle'), body: word('pausedBody') }} />
      </State>
      <State caption={t('design.state.results.small')}>
        <Results
          {...base}
          figures={[
            { id: 'sent', label: word('sent'), value: n(3) },
            { id: 'opened', label: word('opened'), value: n(1) },
            { id: 'cost', label: word('cost'), value: money(4) },
          ]}
          funnel={[
            { id: 'sent', label: word('sent'), value: 3, display: n(3) },
            { id: 'opened', label: word('opened'), value: 1, display: n(1) },
          ]}
          days={undefined}
          small={word('small')}
        />
      </State>
      <State caption={t('design.state.results.none')}>
        <Results figures={[]} empty={{ title: word('emptyTitle'), body: word('emptyBody') }} />
      </State>
    </Board>
  );
}

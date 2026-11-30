import { Icon, Text } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Segments } from '../parts/Segments.tsx';
import { type ChartPoint, ChartTable, DaysChart, FunnelChart } from '../results/Charts.tsx';
import { Card } from './Card.tsx';
import { EmptyState } from './EmptyState.tsx';
import { Figure } from './Figure.tsx';
import { StateLine } from './StateLine.tsx';

export type { ChartPoint } from '../results/Charts.tsx';

export interface ResultsFigure {
  id: string;
  /** "Sent", "Opened", "Spent". */
  label: string;
  /** The count or amount, formatted with `Intl`. */
  value: string;
  /** Its rate, formatted with `Intl` ("51% opened"); left out where there is none (what it cost). */
  rate?: string;
}

export interface ResultsProps {
  /** Sent, delivered, opened, clicked, answered and cost. Leave out what is not known yet. */
  figures: readonly ResultsFigure[];
  /** The funnel's steps, with a text alternative. */
  funnel?: readonly ChartPoint[];
  funnelTitle?: string;
  funnelAlt?: string;
  /** A line over days, with a text alternative. */
  days?: readonly ChartPoint[];
  daysTitle?: string;
  daysAlt?: string;
  /** Charts, or the same numbers as a table. */
  view?: 'chart' | 'table';
  onView?: (view: 'chart' | 'table') => void;
  chartLabel?: string;
  tableLabel?: string;
  /** Only part of the numbers are in ("Opens are still coming in."). */
  partial?: string;
  /** Nothing has been sent yet. */
  empty?: { title: string; body: string };
  /** A pause on bounces: it says why and what to do. */
  paused?: { title: string; body: string };
  /** The numbers are too small to read much into ("Too few to say much yet."). */
  small?: string;
}

/** From this width the figures stand six in a row; under it, three by two (a phone). */
const SIX_FROM = 520;

/** The figures as a grid: each its label, its number at `heading-3` and its rate. */
function Figures({ figures }: { figures: readonly ResultsFigure[] }) {
  const [width, setWidth] = useState(0);
  const six = width >= SIX_FROM;
  return (
    <View style={styles.figures} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {figures.map((f) => (
        <View key={f.id} style={styles.figure(six)}>
          <Text variant="caption" color="text-muted">
            {f.label}
          </Text>
          <Figure tone="strong" size="stat">
            {f.value}
          </Figure>
          {f.rate ? (
            <Text variant="caption" color="text-muted" tabular>
              {f.rate}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/**
 * What was sent, opened, answered and spent, in one white card: the figures (three by two on a
 * phone, six in a row on a wider screen), then two small charts, each with a text alternative and
 * a table view. Counts, rates and amounts arrive formatted with `Intl`.
 */
export function Results(p: ResultsProps) {
  if (p.empty) return <EmptyState icon="trending-up" title={p.empty.title} body={p.empty.body} />;
  const table = p.view === 'table';
  return (
    <Card>
      <View style={styles.box}>
        {p.paused ? <StateLine tone="held" title={p.paused.title} body={p.paused.body} /> : null}
        <Figures figures={p.figures} />
        {p.partial ? (
          <View style={styles.partial}>
            <Icon name="clock" size="sm" color="text-muted" />
            <Text variant="caption" color="text-muted">
              {p.partial}
            </Text>
          </View>
        ) : null}
        {p.small ? (
          <Text variant="body-sm" color="text-muted">
            {p.small}
          </Text>
        ) : null}
        {p.onView && p.chartLabel && p.tableLabel ? (
          <Segments
            options={[
              { id: 'chart', label: p.chartLabel },
              { id: 'table', label: p.tableLabel },
            ]}
            selected={table ? 'table' : 'chart'}
            onSelect={(id) => p.onView?.(id)}
          />
        ) : null}
        {p.funnel && p.funnel.length > 0 ? (
          <View style={styles.section}>
            {p.funnelTitle ? (
              <Text variant="label" weight="semibold" color="text-strong">
                {p.funnelTitle}
              </Text>
            ) : null}
            {table ? (
              <ChartTable rows={p.funnel} />
            ) : (
              <FunnelChart steps={p.funnel} alt={p.funnelAlt ?? ''} />
            )}
          </View>
        ) : null}
        {p.days && p.days.length > 0 ? (
          <View style={styles.section}>
            {p.daysTitle ? (
              <Text variant="label" weight="semibold" color="text-strong">
                {p.daysTitle}
              </Text>
            ) : null}
            {table ? (
              <ChartTable rows={p.days} />
            ) : (
              <DaysChart days={p.days} alt={p.daysAlt ?? ''} />
            )}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-4'] },
  /** A grid with no gaps of its own: each figure takes its share, so the columns line up. */
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: theme.space['space-4'] },
  figure: (six: boolean) => ({
    width: six ? '16.66%' : '33.33%',
    paddingEnd: theme.space['space-2'],
    gap: theme.space['space-1'] / 2,
  }),
  partial: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  section: { gap: theme.space['space-2'] },
}));

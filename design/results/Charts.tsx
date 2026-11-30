import { Text, useTheme } from '@buffcore/ui';
import { View } from 'react-native';
import Svg, { Polyline, Rect } from 'react-native-svg';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../components/Figure.tsx';

/** One step of a funnel (sent, delivered, opened...) and one day of a line. */
export interface ChartPoint {
  id: string;
  /** The step or the day, in plain words, through `t()` or `Intl`. */
  label: string;
  value: number;
  /** The value as people read it, formatted with `Intl`. */
  display: string;
}

/**
 * A funnel: one bar per step, each as long as its share of the first, in ink on a sunken track (never
 * the accent, in either theme).
 */
export function FunnelChart({ steps, alt }: { steps: readonly ChartPoint[]; alt: string }) {
  const theme = useTheme();
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={alt} style={styles.chart}>
      {steps.map((s) => (
        <View key={s.id} style={styles.step}>
          <View style={styles.line}>
            <Text variant="body-sm" color="text-muted">
              {s.label}
            </Text>
            <Figure tone="strong">{s.display}</Figure>
          </View>
          <Svg width="100%" height={10} viewBox="0 0 100 10" preserveAspectRatio="none">
            <Rect x={0} y={0} width={100} height={10} fill={theme.color['surface-sunken']} />
            <Rect
              x={0}
              y={0}
              width={Math.max(s.value > 0 ? 1 : 0, (s.value / top) * 100)}
              height={10}
              fill={theme.color['text-strong']}
            />
          </Svg>
        </View>
      ))}
    </View>
  );
}

/** A line over days, in ink, with the first and last day under it. */
export function DaysChart({ days, alt }: { days: readonly ChartPoint[]; alt: string }) {
  const theme = useTheme();
  const top = Math.max(1, ...days.map((d) => d.value));
  const step = days.length > 1 ? 100 / (days.length - 1) : 0;
  const points = days.map((d, i) => `${i * step},${36 - (d.value / top) * 32}`).join(' ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={alt} style={styles.chart}>
      <Svg width="100%" height={80} viewBox="0 0 100 40" preserveAspectRatio="none">
        <Rect x={0} y={37} width={100} height={0.5} fill={theme.color['border-default']} />
        <Polyline
          points={points}
          fill="none"
          stroke={theme.color['text-strong']}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </Svg>
      <View style={styles.line}>
        <Text variant="caption" color="text-muted">
          {days[0]?.label ?? ''}
        </Text>
        <Text variant="caption" color="text-muted">
          {days[days.length - 1]?.label ?? ''}
        </Text>
      </View>
    </View>
  );
}

/** The same numbers as a table, for anyone who would rather read them. */
export function ChartTable({ rows }: { rows: readonly ChartPoint[] }) {
  return (
    <View style={styles.table}>
      {rows.map((r) => (
        <View key={r.id} style={styles.row}>
          <Text variant="body-sm" color="text-muted">
            {r.label}
          </Text>
          <Figure tone="strong">{r.display}</Figure>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  chart: { gap: theme.space['space-2'] },
  step: { gap: theme.space['space-1'] },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.space['space-2'] },
  table: { gap: theme.space['space-1'] },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-2'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderBottomColor: theme.color['border-hairline'],
  },
}));

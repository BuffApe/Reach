import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { type Consent, ConsentChip } from './ConsentChip.tsx';

/** What a person said for one channel and topic. */
export type ConsentState = 'agreed' | 'notAgreed' | 'stopped' | 'unknown';

/** The look of each answer, reusing the consent chip: not agreed and stopped both read as stopped. */
const LOOK: Record<ConsentState, Consent> = {
  agreed: 'agreed',
  notAgreed: 'stopped',
  stopped: 'stopped',
  unknown: 'waiting',
};

export interface ConsentCell {
  channel: string;
  state: ConsentState;
  /** The answer in plain words ("OK to email", "Hasn't answered", "Asked us to stop"). */
  label: string;
  /** Where and when it came from ("Signup form, Oct 3"); leave out when there is none. */
  source?: string;
}

export interface ConsentRow {
  topic: string;
  /** The topic in plain words ("Newsletter"). */
  label: string;
  /** One cell per channel, in the order of `channels`. */
  cells: readonly ConsentCell[];
}

export interface ConsentGridProps {
  /** The channels across ("Email", "Texts", "Push alerts"). */
  channels: readonly { id: string; label: string }[];
  /** The topics down, each with a cell per channel. */
  rows: readonly ConsentRow[];
  /** The button on an unknown cell ("Ask"). */
  askLabel: string;
  onAsk?: (topic: string, channel: string) => void;
  /** Channels across and topics down (a computer); otherwise one card per topic (a phone). */
  wide?: boolean;
}

function Cell({
  cell,
  askLabel,
  onAsk,
}: {
  cell: ConsentCell;
  askLabel: string;
  onAsk: () => void;
}) {
  return (
    <View style={styles.cell}>
      <ConsentChip consent={LOOK[cell.state]} label={cell.label} />
      {cell.source ? (
        <Text variant="caption" color="text-muted">
          {cell.source}
        </Text>
      ) : null}
      {cell.state === 'unknown' ? (
        <Button size="sm" variant="secondary" onPress={onAsk}>
          {askLabel}
        </Button>
      ) : null}
    </View>
  );
}

/**
 * A person's consent at a glance: channels across, topics down, each cell agreed, not agreed, asked
 * to stop or unknown, with where it came from, and "Ask" on an unknown one. One card per topic on a phone.
 */
export function ConsentGrid(p: ConsentGridProps) {
  const ask = (topic: string, channel: string) => () => p.onAsk?.(topic, channel);
  if (!p.wide) {
    return (
      <View style={styles.stack}>
        {p.rows.map((row) => (
          <View key={row.topic} style={styles.card}>
            <Text variant="label" color="text-strong">
              {row.label}
            </Text>
            {row.cells.map((cell) => (
              <View key={cell.channel} style={styles.line}>
                <Text variant="caption" color="text-muted">
                  {cell.channel}
                </Text>
                <Cell cell={cell} askLabel={p.askLabel} onAsk={ask(row.topic, cell.channel)} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.topic} />
        {p.channels.map((c) => (
          <View key={c.id} style={styles.col}>
            <Text variant="label" color="text-strong">
              {c.label}
            </Text>
          </View>
        ))}
      </View>
      {p.rows.map((row) => (
        <View key={row.topic} style={styles.gridRow}>
          <View style={styles.topic}>
            <Text variant="label" color="text-strong">
              {row.label}
            </Text>
          </View>
          {row.cells.map((cell) => (
            <View key={cell.channel} style={styles.col}>
              <Cell cell={cell} askLabel={p.askLabel} onAsk={ask(row.topic, cell.channel)} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  stack: { gap: theme.space['space-3'] },
  card: {
    gap: theme.space['space-3'],
    padding: theme.space['space-4'],
    borderRadius: theme.radius['radius-panel'],
    borderWidth: theme.border['border-width-panel'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-panel'],
  },
  line: { gap: theme.space['space-1'] },
  cell: { alignItems: 'flex-start', gap: theme.space['space-1'] },
  head: { flexDirection: 'row', gap: theme.space['space-3'] },
  gridRow: {
    flexDirection: 'row',
    gap: theme.space['space-3'],
    paddingTop: theme.space['space-3'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
  topic: { flex: 1, minWidth: 0 },
  col: { flex: 2, minWidth: 0 },
}));

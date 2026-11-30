import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';

export interface DrawRow {
  id: string;
  /** What it was for, in plain words ("Reading your website"). */
  what: string;
  /** When, formatted with `Intl` by the route; for emails, also what they came to ("about $0.0289"). */
  time: string;
  /** What moved the balance ("+$2.00", "−$0.02"), or the words for a line that moved none ("Free"). */
  amount: string;
  kind: 'credit' | 'draw' | 'free';
  /** Emails whose running total reached no cent on this line: nothing left, so the end says so, quiet. */
  inTotal?: boolean;
}

/** One line of the ledger: what it was (semibold) over when (caption, muted), and what it moved at the end. */
function Line({ d, first }: { d: DrawRow; first: boolean }) {
  const quiet = d.kind === 'free' || d.inTotal;
  return (
    <View style={styles.row(first)}>
      <View style={styles.words}>
        <Text weight="semibold" color="text-strong">
          {d.what}
        </Text>
        <Text variant="caption" color="text-muted">
          {d.time}
        </Text>
      </View>
      {quiet ? (
        <Text variant="body-sm" color="text-muted">
          {d.amount}
        </Text>
      ) : (
        <Figure tone="strong">{d.amount}</Figure>
      )}
    </View>
  );
}

/**
 * The balance's recent entries as content (HOME-08): one flush card headed "Recent", rows of 64 px with
 * a hairline between them, and the running-total rule said once, as a caption under the card.
 */
export function DrawsCard({
  title,
  draws,
  rule,
}: {
  title: string;
  draws: readonly DrawRow[];
  rule: string;
}) {
  return (
    <View style={styles.block}>
      <Card title={title} flush>
        <View style={styles.rows}>
          {draws.map((d, i) => (
            <Line key={d.id} d={d} first={i === 0} />
          ))}
        </View>
      </Card>
      <View style={styles.rule}>
        <Text variant="caption" color="text-muted">
          {rule}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  block: { gap: theme.space['space-2'] },
  rows: { paddingStart: theme.space['space-4'] },
  /** The hairline runs from where the words start, as the comp's lists do. */
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.space['space-16'],
    paddingVertical: theme.space['space-3'],
    paddingEnd: theme.space['space-4'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  words: { flex: 1, minWidth: 0 },
  /** The rule sits under the card, on the card's own start edge for its words. */
  rule: { paddingHorizontal: theme.space['space-4'] },
}));

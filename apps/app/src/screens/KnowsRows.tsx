import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';

/** One thing Reach knows, as a row: its name over its words (or where it came from). */
export interface KnowsLine {
  id: string;
  title: string;
  words: string;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** A row that opens the thing: the name in body semibold, two muted lines of its words, a chevron. */
function Line(p: { line: KnowsLine; first: boolean; onOpen: (id: string) => void }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${p.line.title}. ${p.line.words}`}
      onPress={() => p.onOpen(p.line.id)}
      style={(s: PressState) => [
        styles.row(s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.words(p.first)}>
        <View style={styles.grow}>
          <Text weight="semibold" color="text-strong">
            {p.line.title}
          </Text>
          <Text variant="body-sm" color="text-muted" numberOfLines={2}>
            {p.line.words}
          </Text>
        </View>
        <Icon name="chevron-right" size="sm" color="text-subtle" />
      </View>
    </Pressable>
  );
}

/**
 * What Reach knows from one source, as content (look C): a white card headed by where it came from
 * ("From your website", "You added"), its rows edge to edge with a hairline between them.
 */
export function KnowsCard(p: {
  title: string;
  lines: readonly KnowsLine[];
  /** A line under the head, before the rows ("In the draft it wrote for Priya Nair."). */
  note?: string;
  onOpen: (id: string) => void;
}) {
  return (
    <Card title={p.title} flush>
      {p.note ? (
        <View style={styles.note}>
          <Text variant="body-sm" color="text-muted">
            {p.note}
          </Text>
        </View>
      ) : null}
      <View style={styles.rows}>
        {p.lines.map((l, i) => (
          <Line key={l.id} line={l} first={i === 0} onOpen={p.onOpen} />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  note: { paddingHorizontal: theme.space['space-4'], paddingBottom: theme.space['space-2'] },
  rows: { paddingBottom: theme.space['space-2'] },
  row: (pressed: boolean, hovered: boolean) => ({
    paddingStart: theme.space['space-4'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** The hairline runs from where the words start, as the comp's lists do. */
  words: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-3'],
    paddingEnd: theme.space['space-4'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
}));

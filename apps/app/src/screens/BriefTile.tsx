// One of the morning brief's three numbers (C-031), in look C: a small panel of its own, as the
// comp's `.tile`, that opens the list it counts. The brief places three in a row (HomeBrief.tsx).
import { focusRing, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * The figure, then its word (At risk's red dot only above zero). It opens the list the number
 * counts (HOME-06); with nothing to open it is only read. Its word may take two lines, and the row
 * stretches the three to one height (LIVE-03).
 */
export function BriefTile(p: {
  value: string;
  label: string;
  risk?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${p.value} ${p.label}`}
      disabled={!p.onPress}
      onPress={p.onPress}
      style={(s: PressState) => [
        styles.tile(s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <Text variant="heading-2" tabular>
        {p.value}
      </Text>
      <View style={styles.word}>
        {p.risk ? <View style={styles.dot} /> : null}
        <View style={styles.grow}>
          <Text variant="caption" weight="medium" color="text-muted" numberOfLines={2}>
            {p.label}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** A small panel of its own, as the comp's `.tile` (HOME-20): 12 px all round, 4 px inside. */
  tile: (pressed: boolean, hovered: boolean) => ({
    flex: 1,
    minWidth: 0,
    minHeight: theme.size['control-lg'],
    gap: theme.space['space-1'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  word: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  /** At risk's status dot: the product's `risk`, beside its word. */
  dot: {
    width: theme.space['space-2'],
    height: theme.space['space-2'],
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.tokens.risk,
  },
  grow: { flex: 1, minWidth: 0 },
}));

import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { ColumnRow } from './ImportFileView.tsx';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * A file's columns as hairline rows inside one card (START-12): the column's header and an example
 * from it, then what we think it is as a quiet word at the end, with a small check when it is
 * matched and "Not used" in muted ink when it isn't. No chip and no chevron: the whole row opens
 * the choice of what it means.
 */
export function ColumnRows(p: { columns: readonly ColumnRow[]; onEdit: (header: string) => void }) {
  return (
    <View>
      {p.columns.map((c, i) => (
        <Pressable
          key={c.header}
          role="button"
          accessibilityLabel={`${c.header}, ${c.fieldLabel}`}
          onPress={() => p.onEdit(c.header)}
          style={(s: PressState) => [
            styles.row(s.pressed, Boolean(s.hovered)),
            styles.focus(s.focused),
          ]}
        >
          <View style={styles.inner(i === 0)}>
            <View style={styles.grow}>
              <Text weight="semibold" color="text-strong" numberOfLines={1}>
                {c.header}
              </Text>
              <Text variant="body-sm" color="text-muted" numberOfLines={1}>
                {c.sample}
              </Text>
            </View>
            <View style={styles.meaning}>
              {c.matched ? <Icon name="check" size="sm" color="success-ink" /> : null}
              <Text color={c.matched ? 'text-body' : 'text-muted'}>{c.fieldLabel}</Text>
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean, hovered: boolean) => ({
    paddingHorizontal: theme.space['space-4'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** Hairlines between rows, inside the card's padding, as the comp's lists draw them. */
  inner: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));

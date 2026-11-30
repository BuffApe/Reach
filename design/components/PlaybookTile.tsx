import { Chip, Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface PlaybookTileProps {
  icon: IconName;
  /** The playbook's name ("First-week check-in"): it wraps, never cut. */
  title: string;
  /** What it does for the person, whole: it wraps, never ends in "…". */
  description: string;
  /** What a running one did ("4 sent this week"), quiet at the end of the name's line. */
  end?: string;
  /** What it needs before it can turn on ("Needs a yes"): the one chip a row has. */
  need?: string;
  /** The first row in its card has no hairline above it. */
  first?: boolean;
  /** The playbook open beside the list on a tablet or a computer: a fill, never an edge. */
  selected?: boolean;
  /** In a desk pane: rows run plain and inset. */
  bare?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}

/**
 * One playbook as a row in a card: a quiet glyph, its name with what it did or what it needs at
 * that line's end, then what it does. Words people read are never cut: both wrap. The whole row is
 * the button. No accent: a heading says which are running, so no row repeats it. The
 * one open beside the list is `surface-selected`, radius 8, as ConversationRow's.
 */
export function PlaybookTile({
  icon,
  title,
  description,
  end,
  need,
  first = false,
  selected = false,
  bare = false,
  disabled,
  onPress,
}: PlaybookTileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, end ?? need].filter(Boolean).join('. ')}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => styles.row(first, pressed, selected, bare)}
    >
      <View style={styles.mark}>
        <Icon name={icon} size="md" color="text-muted" />
      </View>
      <View style={styles.text}>
        <View style={styles.top}>
          <View style={styles.name}>
            <Text variant="body" weight="semibold" color="text-strong">
              {title}
            </Text>
          </View>
          {need ? (
            <Chip tone="attention" size="sm">
              {need}
            </Chip>
          ) : end ? (
            <Text variant="caption" color="text-muted" tabular numberOfLines={1}>
              {end}
            </Text>
          ) : null}
        </View>
        <Text variant="body-sm" color="text-muted">
          {description}
        </Text>
      </View>
    </Pressable>
  );
}

/** Rows of playbooks: a white card on the canvas, or plain in a desk pane that is already one. */
export function PlaybookRows({ bare = false, children }: { bare?: boolean; children: ReactNode }) {
  return <View style={styles.card(bare)}>{children}</View>;
}

const styles = StyleSheet.create((theme) => ({
  card: (bare: boolean) => ({
    overflow: 'hidden',
    gap: bare ? theme.space['space-1'] : 0,
    borderRadius: bare ? 0 : theme.radius['radius-panel'],
    backgroundColor: bare ? 'transparent' : theme.color['surface-panel'],
    boxShadow: bare ? 'none' : theme.shadow['shadow-panel'],
  }),
  // In a desk pane a row is inset 8 px, so its fill keeps the pane's edge and its words the pane's
  // 16 px start; between rows the space does a hairline's job.
  row: (first: boolean, pressed: boolean, selected: boolean, bare: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-3'],
    paddingHorizontal: theme.space[bare ? 'space-2' : 'space-4'],
    marginHorizontal: bare ? theme.space['space-2'] : 0,
    borderRadius: bare ? theme.radius['radius-control'] : 0,
    borderTopWidth: first || bare ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: selected
      ? theme.color['surface-selected']
      : pressed
        ? theme.color['surface-pressed']
        : 'transparent',
  }),
  mark: {
    width: theme.size['control-md'],
    height: theme.size['control-md'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  text: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** The name takes the room left; what it did or needs keeps its own width at the line's end. */
  top: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  name: { flex: 1, minWidth: 0 },
}));

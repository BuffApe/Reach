import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Mark } from '../parts/Mark.tsx';

export interface WorkspaceRowProps {
  /** The workspace's name; its mark is the first letter. */
  name: string;
  /** Your place in it, in words ("Teammate · Maya’s team"). */
  line: string;
  /** The one open on this device: a check at the end, and pressing it does nothing. */
  open?: boolean;
  /** The words before the chevron, when the row opens somewhere ("Switch"). */
  action?: string;
  /** It can't open now (offline): its words go quiet. */
  muted?: boolean;
  /** The first row has no hairline above it. */
  first?: boolean;
  onPress?: () => void;
}

interface Press {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * A workspace you belong to, as a row inside a Card: its mark (the rail's, a letter on ink), its
 * name, and your role in it. The open one carries an ink check, never the accent; one that opens
 * somewhere says so before its chevron. Hairlines run from where the words start.
 */
export function WorkspaceRow(p: WorkspaceRowProps) {
  const press = p.onPress && !p.open ? p.onPress : undefined;
  return (
    <Pressable
      accessibilityRole={press ? 'button' : undefined}
      accessibilityState={{ selected: Boolean(p.open) }}
      accessibilityLabel={`${p.name}, ${p.line}${p.action ? `, ${p.action}` : ''}`}
      disabled={!press}
      onPress={press}
      style={(s: Press) => [
        styles.row(Boolean(press && s.pressed), Boolean(press && s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.mark}>
        <Mark name={p.name} />
      </View>
      <View style={styles.words(Boolean(p.first))}>
        <View style={styles.fill}>
          <Text weight="semibold" color={p.muted ? 'text-muted' : 'text-strong'} numberOfLines={1}>
            {p.name}
          </Text>
          <Text variant="body-sm" color="text-muted">
            {p.line}
          </Text>
        </View>
        {p.open ? <Icon name="check" size="md" color="text-strong" /> : null}
        {!p.open && p.action ? (
          <Text variant="body-sm" color="text-muted">
            {p.action}
          </Text>
        ) : null}
        {press ? <Icon name="chevron-right" size="sm" color="text-muted" /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  mark: { justifyContent: 'center' },
  words: (first: boolean) => ({
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-2'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  fill: { flex: 1, minWidth: 0 },
}));

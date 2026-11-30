// A quiet button of the person panel (design/components/ProfileHeader.tsx): a glyph and a word on
// the pane with a hairline round it, or a glyph alone. It always taps at 44 px; in the person panel
// on a computer its shape is drawn 28 px, centered in that tap area (DESIGN.md, Layout). On a card
// (a phone, a page) its word reads at `body-sm`, as look C's Email and Note do.
import type { ColorToken } from '@buffcore/tokens';
import { focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

interface QuietProps {
  label: string;
  icon?: IconName;
  /** Only the glyph shows; the label is read aloud. */
  alone?: boolean;
  disabled?: boolean;
  /** On a card (a phone, a page) the shape fills the 44 px tap area; in the person panel, 28 px. */
  card?: boolean;
  onPress?: () => void;
}

interface Press {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** A quiet button, tapped at 44 px, drawn 28 px on the pane. */
export function Quiet({
  label,
  icon,
  alone = false,
  disabled = false,
  card = false,
  onPress,
}: QuietProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.tap}
    >
      {(s: Press) => (
        <View
          style={[
            styles.shape(alone, card, s.pressed, Boolean(s.hovered)),
            styles.focus(s.focused),
          ]}
        >
          {icon ? <Icon name={icon} size="sm" color={inkOf(disabled, card)} /> : null}
          {alone ? null : (
            <Text
              variant={card ? 'body-sm' : 'caption'}
              weight={card ? 'medium' : 'semibold'}
              color={disabled ? 'text-disabled' : 'text-strong'}
            >
              {label}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

/** On a card the glyph is ink, as the word beside it (look C's Email and Note); in the panel, muted. */
const inkOf = (disabled: boolean, card: boolean): ColorToken =>
  disabled ? 'text-disabled' : card ? 'text-strong' : 'text-muted';

/** How tall the shape is drawn in the person panel on a computer (DESIGN.md, Layout). */
const DRAWN = 28;

const styles = StyleSheet.create((theme) => ({
  tap: {
    minWidth: theme.size.target,
    minHeight: theme.size.target,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shape: (alone: boolean, card: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['space-1'],
    height: card ? theme.size.target : DRAWN,
    minWidth: card ? theme.size.target : DRAWN,
    paddingHorizontal: alone ? 0 : theme.space[card ? 'space-4' : 'space-2'],
    borderRadius: theme.radius['radius-control'],
    borderWidth: alone ? 0 : theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : alone
          ? 'transparent'
          : theme.color['surface-panel'],
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

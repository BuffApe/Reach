import { focusRing, Icon } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from '../../../../design/components/Face.tsx';

/** The slot's drawn size (look C's desk head); it taps at 44 px around it. */
const SLOT = 28;

interface Press {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** Nobody holds it, as a mark only: the empty round slot with a dashed edge and a plus (look C). */
export function EmptySlot({ size = SLOT }: { size?: number }) {
  return (
    <View style={styles.slot(false, size)}>
      <Icon name="plus" size="sm" color="text-muted" />
    </View>
  );
}

/**
 * Who holds it, at the end of a thread's head (look C): a 28 px (+) slot while nobody does, and the
 * holder's face once someone does. A tap is the one holder action ("I'm on it", "Take it", "Hand to
 * Sam", "Ask in a note"), which is also what it says aloud. With no action, the face only shows.
 */
export function AssignSlot(p: {
  face?: FacePerson;
  action?: { label: string; onPress: () => void };
}) {
  if (!p.action) {
    return p.face ? (
      <View style={styles.tap}>
        <Face {...p.face} size={24} />
      </View>
    ) : null;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.action.label}
      onPress={p.action.onPress}
      style={styles.tap}
    >
      {(s: Press) =>
        p.face ? (
          <View style={[styles.ring(s.pressed || Boolean(s.hovered)), styles.focus(s.focused)]}>
            <Face {...p.face} size={24} />
          </View>
        ) : (
          <View style={[styles.slot(s.pressed || Boolean(s.hovered)), styles.focus(s.focused)]}>
            <Icon name="plus" size="sm" color="text-muted" />
          </View>
        )
      }
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  tap: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: theme.size.target,
    minHeight: theme.size.target,
  },
  /** Nobody holds it: an empty round slot with a dashed edge and a plus. */
  slot: (hovered: boolean, size = SLOT) => ({
    alignItems: 'center',
    justifyContent: 'center',
    width: size,
    height: size,
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-control'],
    borderStyle: 'dashed',
    borderColor: theme.color['border-control'],
    backgroundColor: hovered ? theme.color['surface-hover'] : 'transparent',
  }),
  /** Someone holds it: their face, in the same round place. */
  ring: (hovered: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    width: SLOT,
    height: SLOT,
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: hovered ? theme.color['surface-hover'] : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

// The first few people behind a count, as overlapping 20 px faces: the update card's To row and
// each count of a send's results. Not a component of its own (no showcase): it is drawn inside them.
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from '../components/Face.tsx';

/** How many faces lead a count; the count says the rest. */
export const STACK = 3;

/**
 * Up to three faces, each ringed in the panel's white, each over the one before it. `slot` keeps
 * three faces' width however many there are, so the words after it line up down a list.
 */
export function FaceStack({ faces, slot }: { faces: readonly FacePerson[]; slot?: boolean }) {
  const shown = faces.slice(0, STACK);
  if (shown.length === 0 && !slot) return null;
  return (
    <View style={[styles.stack, slot ? styles.slot : null]}>
      {shown.map((x, i) => (
        <View key={x.name} style={[styles.ring, i > 0 ? styles.over : null]}>
          <Face {...x} size={20} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  stack: { flexDirection: 'row', flexShrink: 0 },
  /** Three ringed 20 px faces, each but the first pulled 8 px over the one before. */
  slot: {
    width:
      STACK * (20 + 2 * theme.border['border-width-selected']) -
      (STACK - 1) * theme.space['space-2'],
  },
  ring: {
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-selected'],
    borderColor: theme.color['surface-panel'],
  },
  over: { marginStart: -theme.space['space-2'] },
}));

// Two or three ways to see one thing (Chart and Table), as look C's segmented control: the
// composer's Reply and Note well. Not a component of its own (no showcase): it is drawn inside them.
import { focusRing, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachShadow } from '../reach-tokens.ts';

export interface SegmentsProps<K extends string> {
  /** Read aloud for the group ("How to show the numbers"). */
  label?: string;
  options: readonly { id: K; label: string }[];
  selected: K;
  onSelect: (id: K) => void;
}

/** A 2 px well on the sunken surface; the chosen segment lifted on the panel, each in a 44 px tap. */
export function Segments<K extends string>(p: SegmentsProps<K>) {
  return (
    <View role="tablist" aria-label={p.label} style={styles.well}>
      {p.options.map((o) => {
        const on = o.id === p.selected;
        return (
          <Pressable
            key={o.id}
            role="tab"
            aria-selected={on}
            onPress={() => p.onSelect(o.id)}
            style={(s: { pressed: boolean; focused?: boolean }) => [
              styles.tap,
              styles.focus(s.focused),
            ]}
          >
            <View style={styles.seg(on)}>
              <Text variant="caption" weight="semibold" color={on ? 'text-strong' : 'text-muted'}>
                {o.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  well: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: theme.space['space-1'] / 2,
    padding: theme.space['space-1'] / 2,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  /** The 44 px tap, overhanging the drawn segment so the well stays 32 px tall. */
  tap: {
    justifyContent: 'center',
    minHeight: theme.size.target,
    marginVertical: -theme.space['space-2'],
    borderRadius: theme.radius['radius-sm'],
  },
  seg: (on: boolean) => ({
    justifyContent: 'center',
    height: theme.size.target - 2 * theme.space['space-2'],
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-sm'],
    backgroundColor: on ? theme.color['surface-panel'] : 'transparent',
    boxShadow: on ? reachShadow(theme, 'shadow-raised') : 'none',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

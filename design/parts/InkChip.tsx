// A filter's chip, as DESIGN.md draws it (PEOPLE-18): the chosen one solid ink with the inverse
// words, the rest the quiet well with a hairline. BuffCore's `Chip` has no ink tone (its solid
// neutral is grey), so Reach draws this one itself. Not a component of its own (no showcase): it is
// drawn inside the chip rows (People's kinds and tags, FilterBar).
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface InkChipProps {
  /** Chosen: solid ink. */
  on: boolean;
  children: string;
}

/** One chip: 22 px tall, as BuffCore's small chip, so a row of them keeps its height. */
export function InkChip({ on, children }: InkChipProps) {
  return (
    <View style={styles.chip(on)}>
      <Text
        variant="caption"
        weight="semibold"
        color={on ? 'text-inverse' : 'text-body'}
        numberOfLines={1}
      >
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  chip: (on: boolean) => ({
    paddingHorizontal: theme.space['space-2'],
    paddingVertical: theme.space['space-1'] / 2,
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color[on ? 'text-strong' : 'border-default'],
    backgroundColor: theme.color[on ? 'text-strong' : 'surface-sunken'],
  }),
}));

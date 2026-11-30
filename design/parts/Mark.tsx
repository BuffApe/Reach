import { Text, type TextVariant } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** The sizes a mark comes in: a face's, so it can stand where a face would. */
export type MarkSize = 20 | 24 | 32 | 40 | 56;

/** The letter at each size: about half the mark, as the rail's 24 px mark has it. */
const LETTER: Record<MarkSize, TextVariant> = {
  20: 'caption',
  24: 'caption',
  32: 'body-lg',
  40: 'title',
  56: 'heading-2',
};

/**
 * A workspace's mark: its first letter on ink, as look C's `ws-mark` draws it: 24 px on the rail and
 * in rows, 20 px inside a line of text, and a face's size (32 on a desk, 40 on a phone) where it
 * stands for the team in a list of people (PEOPLE-11). Its corners grow with it, so it keeps the
 * rail's shape.
 */
export function Mark({ name, size = 24 }: { name: string; size?: MarkSize }) {
  return (
    <View style={styles.mark(size)}>
      <Text variant={LETTER[size]} weight="bold" color="text-inverse">
        {Array.from(name)[0] ?? ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  mark: (size: MarkSize) => ({
    width: size,
    height: size,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius:
      size <= 24
        ? theme.radius['radius-sm']
        : size <= 32
          ? theme.radius['radius-control']
          : theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-inverse'],
  }),
}));

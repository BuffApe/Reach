import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from './Face.tsx';

export interface OwnerLineProps {
  /** Who does it: the workspace's Owner, as the team's solid face draws them. */
  owner: FacePerson;
  /** The one sentence: who does it, and what is left to the reader ("Maya, the Owner, adds money…"). */
  children: string;
}

/** A 20 px face beside the label's first line: the face's middle on the line's middle. */
const FACE = 20;

/**
 * Who does what the reader's role can't, said once (PEOPLE-09): the Owner's 20 px face and one
 * sentence in `label`, `text-body`. It takes the place of a button the role has no use for, on
 * Team, Privacy, Balance and a Watcher's People. Never a grey glyph, never a box.
 */
export function OwnerLine(p: OwnerLineProps) {
  return (
    <View style={styles.line}>
      <View style={styles.face}>
        <Face {...p.owner} team size={FACE} />
      </View>
      <View style={styles.fill}>
        <Text variant="label" color="text-body">
          {p.children}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  face: { marginTop: (theme.lineHeight['line-height-label'] - FACE) / 2 },
  fill: { flex: 1, minWidth: 0 },
}));

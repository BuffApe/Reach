// A white pane floating on the canvas, as the desk's thread sits in one on a computer. The
// showcases put the computer's states in it, so a fold or a note reads on the ground it is made for.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export function Pane({ children }: { children: ReactNode }) {
  return <View style={styles.pane}>{children}</View>;
}

const styles = StyleSheet.create((theme) => ({
  pane: {
    gap: theme.space['space-4'],
    padding: theme.space['space-6'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
}));

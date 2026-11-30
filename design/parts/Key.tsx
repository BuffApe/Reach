// A keyboard hint beside a button on a computer ("Tab", "⌘↵"). The caller gives it only there.
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachRadius } from '../reach-tokens.ts';

export function Key({ children }: { children: string }) {
  return (
    <View style={styles.key} aria-hidden>
      <Text variant="caption" color="text-muted">
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  key: {
    paddingHorizontal: theme.space['space-1'],
    borderRadius: reachRadius(theme, 'radius-key'),
    backgroundColor: theme.tokens['ink-wash'],
  },
}));

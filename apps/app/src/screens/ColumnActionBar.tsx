import { ActionBar, type ActionBarProps } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { NARROW } from './PageBar.tsx';

/**
 * BuffCore's ActionBar held under the page's narrow column, never the window's (polish PC-04): on a
 * phone it is the bar itself; on a tablet or computer a full-width primary is the column's width,
 * and its edge spans the column, so "Change it" and Continue sit under what they act on.
 */
export function ColumnActionBar(p: ActionBarProps) {
  return (
    <View style={styles.column}>
      <ActionBar {...p} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The column and the bar's own side padding, so its actions line up with the page's content. */
  column: {
    width: '100%',
    maxWidth: NARROW + 2 * theme.space['space-6'],
    alignSelf: 'center',
  },
}));

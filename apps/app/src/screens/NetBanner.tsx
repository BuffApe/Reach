import { useT } from '@buffcore/i18n/react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { StateLine } from '../../../../design/components/StateLine.tsx';

/** No connection, as one quiet line in the page: the `wifi-off` glyph, the words, never a box. */
export function NetLine({ offline }: { offline?: boolean }) {
  const t = useT();
  if (!offline) return null;
  return (
    <StateLine tone="offline" title={t('app.net.offline.title')} body={t('app.net.offline.body')} />
  );
}

/** The page's narrow column (`Page width="narrow"`), which the line keeps to on a wider screen. */
const COLUMN = 600;

/**
 * The same line in a frame's `banner` slot, which runs edge to edge: inside the 16 px gutter on a
 * phone, and in the page's column on a wider screen (START-05).
 */
export function NetBanner({ offline }: { offline?: boolean }) {
  if (!offline) return null;
  return (
    <View style={styles.slot}>
      <NetLine offline />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  slot: {
    width: '100%',
    maxWidth: COLUMN + 2 * theme.space['space-4'],
    alignSelf: 'center',
    paddingHorizontal: theme.space['space-4'],
    paddingTop: theme.space['space-4'],
  },
}));

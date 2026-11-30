import { useT } from '@buffcore/i18n/react';
import { IconButton, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';

const styles = StyleSheet.create((theme) => ({
  copyable: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
}));

/**
 * The invitation's link, for her to send herself if the email gets lost (C-124). BuffCore gives it
 * once, to the person who asked for it, so it is only here while this screen is.
 */
export function TeamLink(p: { link: string; onCopy?: () => void }) {
  const t = useT();
  return (
    <>
      <Text variant="title">{t('app.team.orLink')}</Text>
      <Text color="text-muted">{t('app.team.sent.linkBody')}</Text>
      <View style={styles.copyable}>
        <View style={styles.grow}>
          <Figure tone="strong">{p.link}</Figure>
        </View>
        <IconButton icon="copy" label={t('app.team.copy')} onPress={() => p.onCopy?.()} />
      </View>
    </>
  );
}

/** "Copied", for a moment over the screen. */
export function CopiedToast() {
  const t = useT();
  return (
    <ToastHost
      toasts={[{ id: 'copied', message: t('app.team.copied'), duration: 0 }]}
      onDismiss={() => {}}
      aboveTabs
    />
  );
}

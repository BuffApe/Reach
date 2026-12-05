import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/**
 * "Make a new key?" (START-18): her product's key stops at once, so it asks first, with "Keep this
 * key" beside the red "Make a new key". Sources' key card and a template's call (C-137) open it.
 */
export function NewKeySheet(p: { open: boolean; onClose: () => void; onNewKey?: () => void }) {
  const t = useT();
  return (
    <Sheet
      open={p.open}
      title={t('app.events.newKey.title')}
      onClose={p.onClose}
      closeLabel={t('app.events.newKey.cancel')}
      footer={
        <>
          <Button variant="ghost" size="lg" onPress={p.onClose}>
            {t('app.events.newKey.cancel')}
          </Button>
          <Button
            variant="danger"
            size="lg"
            onPress={() => {
              p.onClose();
              p.onNewKey?.();
            }}
          >
            {t('app.events.newKey')}
          </Button>
        </>
      }
    >
      <Text>{t('app.events.newKey.body')}</Text>
    </Sheet>
  );
}

/**
 * The one line under code to copy (C-135, C-137): which key goes in it, or that the new one is in
 * it. Where no key card is on the page, "Make a new key" follows it, its word on the text's start
 * edge as StateLine's next step, and it asks first.
 */
export function KeyLine(p: { text: string; offline?: boolean; onNewKey?: () => void }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  return (
    <View style={styles.line}>
      <Text variant="body-sm" color="text-muted">
        {p.text}
      </Text>
      {p.onNewKey && !p.offline ? (
        <>
          <View style={styles.action}>
            <Button variant="ghost" size="sm" onPress={() => setAsking(true)}>
              {t('app.events.newKey')}
            </Button>
          </View>
          <NewKeySheet open={asking} onClose={() => setAsking(false)} onNewKey={p.onNewKey} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { gap: theme.space['space-1'] },
  /** A ghost button's word keeps the text's start edge; its 44 px tap reaches past it. */
  action: { alignItems: 'flex-start', marginStart: -theme.space['space-3'] },
}));

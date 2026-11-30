import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ToastHost } from '../../../../design/components/Toast.tsx';

/**
 * The AI switched off, drawn one way on Home's brief and on its record (HOME-11): the pause glyph,
 * who switched it off and when, and for the owner "Turn the AI back on", a ghost under the words
 * whose word keeps their start edge. Anyone else reads the line alone.
 */
export function AiOffLine(p: { words: string; offline?: boolean; onOn?: () => void }) {
  const t = useT();
  return (
    <View style={styles.line}>
      <View style={styles.glyph}>
        <Icon name="pause" size="sm" color="text-muted" />
      </View>
      <View style={styles.words}>
        <Text variant="body-sm" color="text-body">
          {p.words}
        </Text>
        {p.onOn ? (
          <View style={styles.action}>
            <Button size="sm" variant="ghost" disabled={p.offline} onPress={p.onOn}>
              {t('app.aiRecord.off.switch')}
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Just turned back on: said for a few seconds, with Undo to switch it off again. */
export function AiOnToast(p: { show?: boolean; onUndo?: () => void; onDismiss?: () => void }) {
  const t = useT();
  if (!p.show) return null;
  return (
    <ToastHost
      toasts={[
        {
          id: 'ai-on',
          message: t('app.aiRecord.on.again'),
          actionLabel: t('app.aiRecord.on.undo'),
          onAction: p.onUndo,
        },
      ]}
      onDismiss={() => p.onDismiss?.()}
      aboveTabs
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  /** The glyph on the words' first line (body-sm's line, centred). */
  glyph: { height: theme.size['icon-md'], justifyContent: 'center' },
  words: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** A ghost in text flow: its word keeps the words' start edge. */
  action: { flexDirection: 'row', marginStart: -theme.space['space-3'] },
}));

import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { EmptySlot } from './ThreadAssign.tsx';
import type { ThreadAiProps } from './thread-ai-types.ts';

/**
 * On a phone (C-022): who the AI thinks the mail is for, in the holder bar's place while nobody
 * holds it, as one line. "For you?" with Yes and No; "For Sam?" with Yes and "No, I'm on it", so
 * who takes it is one choice. Why it asks and what each answer does are read aloud with the bar;
 * once she answers, the holder bar says who has it. Nobody holds it yet: the dashed (+) slot, and
 * the answers are quiet, as the holder bar's are (INBOX-10).
 */
export function AiForBar({ ai, onHold }: { ai: ThreadAiProps; onHold: () => void }) {
  const t = useT();
  const f = ai.forMate;
  if (!f) return null;
  const ask = f.me ? t('app.ai.for.me') : t('app.ai.for.mate', { name: f.name });
  const what = f.me ? t('app.ai.for.whatMe') : t('app.ai.for.whatMine', { name: f.name });
  const mine = () => {
    ai.onFor(false);
    onHold();
  };
  return (
    <View role="group" accessibilityLabel={`${ask} ${f.why} ${what}`} style={styles.bar}>
      <EmptySlot size={24} />
      <View style={styles.fill}>
        <Text variant="label" weight="semibold" color="text-strong">
          {ask}
        </Text>
      </View>
      <View style={styles.answers}>
        <Button size="sm" variant="ghost" icon="check" onPress={() => ai.onFor(true)}>
          {t('app.ai.yes')}
        </Button>
        <Button size="sm" variant="ghost" onPress={f.me ? () => ai.onFor(false) : mine}>
          {f.me ? t('app.ai.no') : t('app.ai.for.mine')}
        </Button>
      </View>
    </View>
  );
}

// The holder bar's own measure, so the question sits exactly where "who has it" will.
const styles = StyleSheet.create((theme) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-1'],
    paddingHorizontal: theme.space['space-4'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderBottomColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-panel'],
  },
  fill: { flex: 1, minWidth: 0 },
  answers: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));

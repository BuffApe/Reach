import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { QuietLine } from './ThreadLines.tsx';
import type { ThreadAiProps } from './thread-ai-types.ts';

type Props = { ai: ThreadAiProps };

/**
 * The owner switched the AI off (C-032): who and when, and that what it did stays. It names the
 * switch, not setup, so there is no Teach it.
 */
export function SwitchedOff({ ai }: Props) {
  const t = useT();
  if (!ai.switchedOff) return null;
  return (
    <QuietLine icon="pause">
      <Text variant="label" color="text-body">
        {t('app.ai.switchedOff', ai.switchedOff)}
      </Text>
    </QuietLine>
  );
}

/**
 * Its kind's dial (C-075), under the sort's why, and always when the dial isn't Suggest: Off says
 * why there is no draft, Ask first that one tap sends it (HOME-13). With the way to that dial on
 * More › The AI.
 */
export function DialLine({ ai }: Props) {
  const t = useT();
  const s = ai.sort;
  if (!s?.dial || !(s.open || s.dial.off || s.dial.ask)) return null;
  // Off with a draft it already wrote (HOME-12): the thread shows none, so it says the draft is put aside.
  const held = s.dial.off && s.drafted && !ai.draft;
  const off = held ? 'app.ai.dial.held' : 'app.ai.dial.off';
  const words = s.dial.off ? off : s.dial.ask ? 'app.ai.dial.ask' : 'app.ai.dial.on';
  return (
    <View style={styles.indent}>
      <QuietLine
        icon="sliders-horizontal"
        action={
          <Button size="sm" variant="ghost" onPress={ai.onDial}>
            {t('app.ai.dial.open')}
          </Button>
        }
      >
        <Text variant="caption" color="text-muted">
          {t(words, s.dial)}
        </Text>
      </QuietLine>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  indent: { paddingStart: theme.space['space-6'] },
}));

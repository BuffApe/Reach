// Home's setup step for the two starter playbooks (C-082): one quiet line in the next step's card,
// "Your inbox is being sorted", with what it did this week, and its one way on under it.
import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/**
 * The line, through `t()` by the route; `off` when the AI is switched off, so nothing is sorted.
 * `action` names where the button goes: "Turn it on" opens More › The AI while it is off (for who
 * may switch it), else "See how" opens the playbooks.
 */
export interface HomeStartersProps {
  line: string;
  off?: boolean;
  action?: string;
  onPress?: () => void;
}

export function HomeStarters({ line, off, action, onPress }: HomeStartersProps) {
  const t = useT();
  return (
    <View style={styles.line}>
      <View style={styles.glyph}>
        <Icon
          name={off ? 'pause' : 'circle-check'}
          size="sm"
          color={off ? 'attention-ink' : 'success-solid'}
        />
      </View>
      <View style={styles.text}>
        <Text variant="caption" color="text-muted">
          {line}
        </Text>
        {onPress ? (
          <View style={styles.action}>
            <Button size="sm" variant="ghost" onPress={onPress}>
              {action ?? t('app.home.starters.see')}
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  /** As tall as the caption's first line, so the glyph sits on it. */
  glyph: { height: theme.lineHeight['line-height-caption'], justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  /** Under the line, at its start: a ghost button's word on the text's edge, its tap past it. */
  action: { alignItems: 'flex-start', marginStart: -theme.space['space-3'] },
}));

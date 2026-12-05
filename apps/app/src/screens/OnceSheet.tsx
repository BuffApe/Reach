import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Sheet, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';
import { KeyboardSafeSheet } from '../../../../design/components/KeyboardSafe.tsx';
import { WritingField } from '../../../../design/components/WritingField.tsx';

/**
 * The investor update, read whole before it goes (C-036): its words to change, who gets it one
 * email each, from her own address, what it costs and what is checked. Without `onSend` it only
 * reads (a Teammate, or once it went).
 */
export interface OnceSheetProps {
  subject: string;
  value: string;
  onChange?: (value: string) => void;
  /** "Priya Nair · from maya@ · at most $0.01 · checks pass": who, from where, cost and checks. */
  summary: string;
  /** Why it can't go now, with the button's place kept for the way forward. */
  block?: string;
  balance?: string;
  error?: string;
  button?: string;
  onSend?: () => void;
  onClose: () => void;
}

export function OnceSheet({ s }: { s: OnceSheetProps }) {
  const t = useT();
  return (
    <Sheet open title={s.subject} onClose={s.onClose} closeLabel={t('app.once.close')}>
      {/* The body scrolls inside the sheet, and the sheet rises with the keyboard, Send under the
          words, so the line she is changing and Send stay in view. */}
      <KeyboardSafeSheet
        action={
          s.button && s.onSend ? (
            <Button size="lg" disabled={Boolean(s.block)} onPress={s.onSend}>
              {s.button}
            </Button>
          ) : undefined
        }
      >
        {/* As tall as the email: the sheet scrolls, never the field, so it reads whole (PLAY-13). */}
        <WritingField
          label={t('app.once.words')}
          value={s.value}
          onChange={s.onChange}
          disabled={!s.onChange}
          maxLines={Number.POSITIVE_INFINITY}
        />
        <Figure tone="strong">{s.summary}</Figure>
        {s.balance ? <Text color="text-muted">{s.balance}</Text> : null}
        {s.error ? <Text color="attention-ink">{s.error}</Text> : null}
        {s.block ? (
          <View style={styles.row}>
            <Icon name="pause" size="md" color="attention-ink" />
            <View style={styles.grow}>
              <Text variant="body-sm" weight="semibold" color="text-strong">
                {s.block}
              </Text>
            </View>
          </View>
        ) : null}
      </KeyboardSafeSheet>
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
}));

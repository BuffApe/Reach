import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Sheet, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';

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

/**
 * The field is as tall as the email, with a line to spare: the sheet scrolls, never the field, so
 * the email reads whole (PLAY-13). A long line counts as the lines it wraps to on a phone.
 */
const rowsOf = (text: string) =>
  text.split(NEWLINE).reduce((n, line) => n + Math.max(1, Math.ceil(line.length / WRAP)), 1);

export function OnceSheet({ s }: { s: OnceSheetProps }) {
  const t = useT();
  return (
    <Sheet
      open
      title={s.subject}
      onClose={s.onClose}
      closeLabel={t('app.once.close')}
      footer={
        s.button && s.onSend ? (
          <Button size="lg" disabled={Boolean(s.block)} onPress={s.onSend}>
            {s.button}
          </Button>
        ) : undefined
      }
    >
      <View style={styles.box}>
        <TextField
          label={t('app.once.words')}
          value={s.value}
          onChange={s.onChange}
          disabled={!s.onChange}
          multiline
          rows={rowsOf(s.value)}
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
      </View>
    </Sheet>
  );
}

/** About how many characters a phone's line holds at the field's size. */
const WRAP = 40;
const NEWLINE = String.fromCharCode(10);

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-3'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
}));

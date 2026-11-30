import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import type { MailToolsProps } from './ThreadActions.tsx';
import { type HolderLineProps, useHolder } from './ThreadLines.tsx';

export interface SnoozeSheetProps {
  open: boolean;
  /** Each a time she can pick, in words ("Monday, 8:00 AM"), formatted with `Intl`. */
  options: readonly { id: string; label: string }[];
  onSnooze: (id: string) => void;
  onClose: () => void;
}

/** Snooze until a time (C-021): it leaves the views and comes back to them then, with Undo. */
export function SnoozeSheet(p: SnoozeSheetProps) {
  const t = useT();
  return (
    <Sheet
      open={p.open}
      title={t('app.snooze.title')}
      onClose={p.onClose}
      closeLabel={t('app.close')}
      placement="auto"
    >
      <Text color="text-muted">{t('app.snooze.body')}</Text>
      <ChoiceRows
        label={t('app.snooze.title')}
        options={p.options}
        tap="do"
        onSelect={p.onSnooze}
      />
    </Sheet>
  );
}

/**
 * A phone thread's "More": the holder action, Reply all (when others were on the newest email),
 * Forward, snooze and Done, one tap each.
 */
export function ThreadMenu(
  p: HolderLineProps &
    MailToolsProps & {
      open: boolean;
      onSnooze: () => void;
      onDone: () => void;
      onClose: () => void;
    },
) {
  const t = useT();
  const h = useHolder(p);
  return (
    <Sheet
      open={p.open}
      title={t('app.thread.more')}
      onClose={p.onClose}
      closeLabel={t('app.close')}
    >
      <View style={styles.list}>
        {h.action ? (
          <Button
            size="lg"
            variant="secondary"
            icon={h.action.icon}
            fullWidth
            onPress={h.action.onPress}
          >
            {h.action.label}
          </Button>
        ) : null}
        {p.others ? (
          <Button
            size="lg"
            variant="secondary"
            icon={p.replyAll ? 'user' : 'users'}
            fullWidth
            onPress={p.onReplyAll}
          >
            {p.replyAll ? t('app.thread.replyOne') : t('app.thread.replyAll')}
          </Button>
        ) : null}
        <Button size="lg" variant="secondary" icon="arrow-right" fullWidth onPress={p.onForward}>
          {t('app.thread.forward')}
        </Button>
        <Button size="lg" variant="secondary" icon="clock" fullWidth onPress={p.onSnooze}>
          {t('app.inbox.snooze')}
        </Button>
        <Button size="lg" variant="secondary" icon="check" fullWidth onPress={p.onDone}>
          {t('app.inbox.done')}
        </Button>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  list: { gap: theme.space['space-2'] },
}));

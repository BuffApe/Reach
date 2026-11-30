import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** What Resume lets go, in her words, formatted by the route (SEND-02). */
export interface ResumeAsk {
  /** What goes, to how many, the most it takes, and what carries on after it; none before the route has read it. */
  goes?: string;
  /** Who Reach still skips, when anyone: the addresses that bounced or marked an email as spam. */
  skips?: string;
  /** The primary, saying exactly what happens: "Resume and send to 239 people". */
  confirm: string;
}

export interface ResumeSheetProps {
  open: boolean;
  ask: ResumeAsk;
  offline?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * "Resume sending?" (SEND-02): mail leaves the moment the pause lifts, so Resume asks first. One line says what goes,
 * to how many people and the most it takes, then what carries on; one quiet line says who Reach still skips. The
 * primary names what happens; "Keep it paused" changes nothing.
 */
export function ResumeSheet(p: ResumeSheetProps) {
  const t = useT();
  return (
    <Sheet
      open={p.open}
      title={t('app.results.resume.title')}
      onClose={p.onCancel}
      closeLabel={t('app.close')}
      placement="auto"
      footer={
        <>
          <Button variant="ghost" size="lg" onPress={p.onCancel}>
            {t('app.results.resume.keep')}
          </Button>
          <Button size="lg" disabled={p.offline} onPress={p.onConfirm}>
            {p.ask.confirm}
          </Button>
        </>
      }
    >
      <View style={styles.body}>
        {p.ask.goes ? (
          <Text weight="semibold" color="text-strong">
            {p.ask.goes}
          </Text>
        ) : null}
        {p.ask.skips ? (
          <Text variant="body-sm" color="text-muted">
            {p.ask.skips}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  body: { gap: theme.space['space-3'] },
}));

import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { EmailPreview, type EmailPreviewProps } from './EmailPreview.tsx';

/** Welcome them when they join, before it is on: the welcome as it arrives, and who gets it. */
export interface WaitlistWelcomeSheet {
  /** The welcome as it arrives, each `{variable}` a chip (her first name, her place). */
  email: EmailPreviewProps;
  /** Who gets it ("each person who confirms a place, from now on"). */
  who: string;
  /** When and what it costs, in one muted line, formatted with `Intl`. */
  detail: string;
  /** Offline, or a role that can't turn flows on: the button waits. */
  disabled?: boolean;
  /** Makes the welcome, already set to start when someone joins, and turns it on. */
  onTurnOn: () => void;
  onClose: () => void;
}

/**
 * The welcome's sheet (C-136), from the waitlist's "Welcome them when they join": the email as each
 * person will get it, then who gets it, when and what it costs, and "Turn it on", which turns the
 * welcome on in one step. A bottom sheet on a phone, a dialog on a computer; taller than the
 * screen, it scrolls inside, so its title and its button stay in view.
 */
export function WaitlistWelcome({ s }: { s: WaitlistWelcomeSheet }) {
  const t = useT();
  const { height } = useWindowDimensions();
  return (
    <Sheet
      open
      title={t('app.waitlist.welcome.action')}
      onClose={s.onClose}
      closeLabel={t('app.waitlist.close')}
      placement="auto"
      footer={
        <Button size="lg" disabled={s.disabled} onPress={s.onTurnOn}>
          {t('app.waitlist.welcome.turnOn')}
        </Button>
      }
    >
      <ScrollView style={styles.scroll(height)} contentContainerStyle={styles.body}>
        <EmailPreview {...s.email} />
        <View style={styles.who}>
          <Text weight="semibold" color="text-strong">
            {s.who}
          </Text>
          <Text variant="body-sm" color="text-muted">
            {s.detail}
          </Text>
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** At most the screen less the sheet's head, its foot and the room above it. */
  scroll: (height: number) => ({ flexGrow: 0, maxHeight: height - 3 * theme.space['space-20'] }),
  body: { gap: theme.space['space-4'] },
  who: { gap: theme.space['space-1'] },
}));

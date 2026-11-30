import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, type IconName, Sheet, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { useDay } from './privacy-types.ts';

export interface ForgetSheetProps {
  open: boolean;
  name: string;
  first: string;
  /** When the forget runs: the end of BuffCore's hold, if she asks now. */
  until: string;
  /** Copies still ready that hold them: the forget ends them when it runs. */
  copies: number;
  /** BuffCore's backups roll over after this many days. */
  backupDays: number;
  timeZone?: string;
  now?: string;
  /** The last ask didn't go through: nothing was forgotten. */
  failed?: boolean;
  /** Her sign-in is too old: she signs in again, then it forgets (BuffCore's recent sign-in). */
  signIn?: boolean;
  offline?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onSignIn: () => void;
}

/** A line that comes first when it matters: the ask didn't go through, or sign in again. */
function Flag({ icon, ink, children }: { icon: IconName; ink: ColorToken; children: string }) {
  return (
    <View style={styles.line}>
      <Icon name={icon} size="sm" color={ink} />
      <View style={styles.grow}>
        <Text variant="body-sm" weight="semibold" color="text-strong">
          {children}
        </Text>
      </View>
    </View>
  );
}

/**
 * "Forget Lena Haugen?" (C-042), in about six lines: the day they are erased from Reach first (and
 * the ready copy that ends with it, when there is one), then what stops now and that she can keep
 * them until then, then one quiet line of what a forget can't reach. Forget is the red button; with
 * an old sign-in it signs in again first.
 */
export function ForgetSheet(p: ForgetSheetProps) {
  const t = useT();
  const day = useDay(p.timeZone, p.now);
  const date = day(p.until);
  return (
    <Sheet
      open={p.open}
      title={t('app.privacy.forget.title', { name: p.name })}
      onClose={p.onCancel}
      closeLabel={t('app.close')}
      footer={
        <>
          <Button variant="ghost" size="lg" onPress={p.onCancel}>
            {t('app.privacy.forget.cancel')}
          </Button>
          <Button
            variant="danger"
            size="lg"
            disabled={p.offline}
            onPress={p.signIn ? p.onSignIn : p.onConfirm}
          >
            {p.signIn
              ? t('app.privacy.forget.signIn')
              : t('app.privacy.forget.confirm', { first: p.first })}
          </Button>
        </>
      }
    >
      <View style={styles.body}>
        {p.failed ? (
          <Flag icon="circle-alert" ink="error-ink">
            {t('app.privacy.forget.failed')}
          </Flag>
        ) : null}
        {p.signIn ? (
          <Flag icon="lock" ink="text-muted">
            {t('app.privacy.signIn')}
          </Flag>
        ) : null}
        <Text weight="semibold" color="text-strong">
          {p.copies > 0
            ? t('app.privacy.forget.dayCopy', { first: p.first, date })
            : t('app.privacy.forget.day', { first: p.first, date })}
        </Text>
        <Text color="text-body">{t('app.privacy.forget.now', { first: p.first })}</Text>
        <Text variant="body-sm" color="text-muted">
          {t('app.privacy.forget.limits', { days: p.backupDays })}
        </Text>
      </View>
    </Sheet>
  );
}

export interface HoldCardProps {
  first: string;
  until: string;
  timeZone?: string;
  now?: string;
  offline?: boolean;
  /** Left out when someone else is looking: only the Owner keeps them. */
  onKeep?: () => void;
}

/**
 * A forget in its hold: they are out of People and updates and flows have stopped; a reply in
 * their own conversation still reaches them until the day they are erased, so she can tell them;
 * and she can still keep them.
 */
export function HoldCard(p: HoldCardProps) {
  const t = useT();
  const day = useDay(p.timeZone, p.now);
  return (
    <Card title={t('app.privacy.hold.title', { first: p.first })} icon="clock">
      <Text variant="body-sm" color="text-body">
        {t('app.privacy.hold.body', { first: p.first, date: day(p.until) })}
      </Text>
      <Text variant="body-sm" color="text-muted">
        {t('app.privacy.hold.tell', { first: p.first })}
      </Text>
      {p.onKeep ? (
        <View style={styles.start}>
          <Button variant="secondary" disabled={p.offline} onPress={p.onKeep}>
            {t('app.privacy.hold.keep', { first: p.first })}
          </Button>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  body: { gap: theme.space['space-3'] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  start: { alignItems: 'flex-start' },
}));

import { useLocale, useT } from '@buffcore/i18n/react';
import { Button, Icon, SettingRow, Switch, Text, TimeSelect } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

/** What can buzz her phone (C-024). */
export type AlertKind = 'mine' | 'mention' | 'reminder' | 'handed' | 'paused' | 'milestone';

export interface AlertsViewProps {
  kinds: readonly { id: AlertKind; on: boolean }[];
  /** She turned every alert off: nothing buzzes, whatever each one says. */
  none: boolean;
  /** Whether this phone lets Reach notify at all. */
  phone: 'allowed' | 'blocked';
  quiet: { on: boolean; from: string; to: string };
  /** Her own address, which "mail to my own address" means. */
  address: string;
  /** The milestone the sample names, formatted with `Intl` ("100"). */
  milestone: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onKind: (id: AlertKind, on: boolean) => void;
  onAll: (on: boolean) => void;
  onQuiet: (on: boolean) => void;
  onQuietFrom: (time: string) => void;
  onQuietTo: (time: string) => void;
  /** Opens the phone's own setting to allow notifications. */
  onAllow: () => void;
}

/** The phone hasn't allowed notifications: one line and the way to allow them. */
function Blocked({ onAllow, offline }: { onAllow: () => void; offline?: boolean }) {
  const t = useT();
  return (
    <Card>
      <View style={styles.line}>
        <Icon name="bell" size="sm" color="attention-ink" />
        <View style={styles.grow}>
          <Text variant="body-sm">{t('app.alerts.blocked')}</Text>
        </View>
      </View>
      <Button variant="secondary" disabled={offline} onPress={onAllow}>
        {t('app.alerts.allow')}
      </Button>
    </Card>
  );
}

/** Quiet hours on her phone: on or off, and from when to when, in her time. */
function Quiet(p: AlertsViewProps & { off: boolean }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <>
      <SettingRow label={t('app.alerts.quiet')} help={t('app.alerts.quietHelp')}>
        <Switch
          on={p.quiet.on}
          label={t('app.alerts.quiet')}
          disabled={p.off}
          onChange={p.onQuiet}
        />
      </SettingRow>
      {p.quiet.on ? (
        <View style={styles.times}>
          {(['from', 'to'] as const).map((end) => (
            <View key={end} style={styles.grow}>
              <Text variant="caption" color="text-muted">
                {t(`app.alerts.quiet.${end}`)}
              </Text>
              <TimeSelect
                label={t(`app.alerts.quiet.${end}Label`)}
                value={p.quiet[end]}
                step={30}
                disabled={p.off}
                closeLabel={t('app.close')}
                locale={locale}
                onChange={end === 'from' ? p.onQuietFrom : p.onQuietTo}
              />
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

/** Every row in one white card: all of them at once, what buzzes it, and quiet hours. */
function Rows(p: AlertsViewProps & { off: boolean }) {
  const t = useT();
  return (
    <Card>
      <View style={styles.rows}>
        <SettingRow
          first
          label={t('app.alerts.all')}
          help={t(p.none ? 'app.alerts.allOff' : 'app.alerts.allOn')}
        >
          <Switch on={!p.none} label={t('app.alerts.all')} disabled={p.off} onChange={p.onAll} />
        </SettingRow>
        <View style={styles.what}>
          <Text variant="caption" weight="semibold" color="text-muted">
            {t('app.alerts.what')}
          </Text>
        </View>
        {p.kinds.map((k, i) => (
          <SettingRow
            key={k.id}
            first={i === 0}
            label={t(`app.alerts.kind.${k.id}`)}
            help={t(`app.alerts.kind.${k.id}.help`, { address: p.address, n: p.milestone })}
          >
            <Switch
              on={k.on && !p.none}
              label={t(`app.alerts.kind.${k.id}`)}
              disabled={p.off || p.none}
              onChange={(on) => p.onKind(k.id, on)}
            />
          </SettingRow>
        ))}
        <Quiet {...p} off={p.off || p.none} />
      </View>
    </Card>
  );
}

/**
 * Alerts (C-024, More › Settings): which events buzz her phone, all of them off at once, and quiet
 * hours, as rows in one white card (look C). Each person on the team picks their own. A buzz is
 * free and never carries the words of a message. When the phone hasn't allowed notifications, or
 * there is no connection, it says so.
 */
export function AlertsView(p: AlertsViewProps) {
  const t = useT();
  const off = Boolean(p.offline) || p.phone === 'blocked';
  return (
    <PageFrame
      title={t('app.alerts.title')}
      intro={t('app.alerts.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      {p.phone === 'blocked' ? <Blocked onAllow={p.onAllow} offline={p.offline} /> : null}
      <Rows {...p} off={off} />
      <View style={styles.line}>
        <Icon name="lock" size="sm" color="text-muted" />
        <View style={styles.grow}>
          <Text variant="body-sm" color="text-muted">
            {t('app.alerts.private')}
          </Text>
        </View>
      </View>
      {p.offline ? (
        <Text variant="caption" color="text-muted">
          {t('app.alerts.offline')}
        </Text>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The rows' own padding meets the card's: no gap between rows, only their hairlines. */
  rows: { marginVertical: -theme.space['space-2'] },
  /** The kinds' quiet head, under a hairline from the switch that turns them all off. */
  what: {
    paddingTop: theme.space['space-4'],
    paddingBottom: theme.space['space-1'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  times: {
    flexDirection: 'row',
    gap: theme.space['space-3'],
    paddingBottom: theme.space['space-3'],
  },
}));

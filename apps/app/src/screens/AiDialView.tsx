import { useT } from '@buffcore/i18n/react';
import { SettingRow, Switch, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import type { DialSetting } from '../../../../design/components/Dial.tsx';
import { ToastHost, type ToastItem } from '../../../../design/components/Toast.tsx';
import { type DialGroup, type DialKindRow, DialSheet, KindRow } from './AiDialKinds.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export type { DialGroup, DialKindRow } from './AiDialKinds.tsx';

export interface AiDialViewProps {
  rows: readonly DialKindRow[];
  /** What it did this week, from its record: the line and the cost; none yet. */
  did?: { line: string; cost: string };
  /** The AI's one switch (C-032): off, nothing new is sorted or drafted; what it did stays. */
  on: boolean;
  /** Who switched it off, and when ("8:20 AM"). */
  off?: { name: string; time: string };
  /** Only the owner switches it and moves a dial (Q9); anyone else reads them. */
  owner: boolean;
  ownerName: string;
  /** The kind whose dial is open. */
  open?: string;
  /** A move that didn't save: the kind and where it stays. */
  failed?: { label: string; setting: string };
  /** The switch didn't save: it stays as it was. */
  switchFailed?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onSwitch: (on: boolean) => void;
  onOpen: (id: string) => void;
  onClose: () => void;
  onSet: (id: string, setting: DialSetting) => void;
  /** What it did: the record. */
  onRecord: () => void;
  onTryAgain?: () => void;
  onSwitchAgain?: () => void;
  onDismiss?: () => void;
}

const GROUPS: readonly DialGroup[] = ['sort', 'reply', 'locked', 'memory'];

type T = ReturnType<typeof useT>;

/** The switch's line: what on and off mean now, and when it can change (whose it is is said once, below). */
function switchHelp(p: AiDialViewProps, t: T): string {
  const now = p.off ? t('app.aiDial.switch.off', p.off) : t('app.aiDial.switch.on');
  return p.owner && p.offline ? `${now} ${t('app.aiDial.switch.offline')}` : now;
}

/** What it did, from its record: this week and what it cost, or nothing yet; See all opens it. */
function DidCard(p: AiDialViewProps) {
  const t = useT();
  return (
    <Card title={t('app.aiDial.did')} meta={t('app.aiDial.did.all')} onMeta={p.onRecord}>
      <Text variant="body-sm" color="text-body">
        {p.did ? t('app.aiDial.did.week', p.did) : t('app.aiDial.did.none')}
      </Text>
    </Card>
  );
}

/** A move or the switch that didn't save, with Try again. */
function Toasts(p: AiDialViewProps) {
  const t = useT();
  const toasts: ToastItem[] = [];
  if (p.failed) {
    toasts.push({
      id: 'dial-failed',
      tone: 'error',
      message: t('app.aiDial.failed', p.failed),
      actionLabel: t('app.aiRecord.tryAgain'),
      onAction: p.onTryAgain,
    });
  }
  if (p.switchFailed) {
    toasts.push({
      id: 'switch-failed',
      tone: 'error',
      message: t(p.on ? 'app.aiDial.switch.failed.on' : 'app.aiDial.switch.failed.off'),
      actionLabel: t('app.aiRecord.tryAgain'),
      onAction: p.onSwitchAgain,
    });
  }
  if (toasts.length === 0) return null;
  return <ToastHost toasts={toasts} onDismiss={() => p.onDismiss?.()} aboveTabs />;
}

/**
 * The AI (C-075, More › The AI): its one switch on top (C-032), what it did this week, then each
 * kind of decision with what it got and its setting, grouped (filing mail, replies, the locked ones,
 * remembering answers). A kind opens its dial in a sheet. The cautious start files spam and
 * notifications quietly and suggests everything else; the locked kinds stay with a person whatever
 * the dial, and in the first release nothing but filing goes Alone. Only the owner switches it and
 * moves a dial; anyone else, or offline, reads them.
 */
export function AiDialView(p: AiDialViewProps) {
  const t = useT();
  const still = !p.owner || Boolean(p.offline);
  return (
    <PageFrame
      title={t('app.aiDial.title')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      overlay={
        <>
          {still ? null : (
            <DialSheet
              row={p.rows.find((r) => r.id === p.open)}
              onClose={p.onClose}
              onSet={p.onSet}
            />
          )}
          <Toasts {...p} />
        </>
      }
    >
      {/* Its head says where it stands; the page's title already says "The AI". */}
      <Card>
        <SettingRow
          first
          label={t(p.on ? 'app.aiDial.switch.head.on' : 'app.aiDial.switch.head.off')}
          help={switchHelp(p, t)}
        >
          <Switch on={p.on} label={t('app.aiDial.switch')} disabled={still} onChange={p.onSwitch} />
        </SettingRow>
      </Card>
      {/* What it does by itself, only while it does anything. */}
      {p.on ? <Text color="text-muted">{t('app.aiDial.body')}</Text> : null}
      {p.owner ? null : (
        <Text color="text-body">{t('app.aiDial.ownerOnly.all', { name: p.ownerName })}</Text>
      )}
      <DidCard {...p} />
      {GROUPS.map((g) => {
        const rows = p.rows.filter((r) => r.group === g);
        if (rows.length === 0) return null;
        return (
          <Card
            key={g}
            title={t(`app.aiDial.group.${g}`)}
            flush
            foot={
              g === 'locked' ? (
                <Text variant="body-sm" color="text-muted">
                  {t('app.aiDial.lockedFoot')}
                </Text>
              ) : undefined
            }
          >
            <View style={styles.rows}>
              {rows.map((r, i) => (
                <KindRow
                  key={r.id}
                  row={r}
                  divider={i > 0}
                  still={still}
                  on={p.on}
                  onOpen={() => p.onOpen(r.id)}
                />
              ))}
            </View>
          </Card>
        );
      })}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  rows: { marginTop: -theme.space['space-2'], paddingBottom: theme.space['space-2'] },
}));

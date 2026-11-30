import type { T } from '@buffcore/i18n';
import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { SendAsSeen } from './SendAsSeen.tsx';
import type { SendAsPerson, SendAsProps } from './send-as.ts';

/** What stands now, in one sentence, from where she is looking. */
function standing(t: T, p: SendAsProps): string {
  const owner = p.owner.first;
  const mate = p.mate?.first ?? '';
  const who = p.viewer === 'owner' ? 'owner' : 'mate';
  if (p.state === 'none') return t(`app.sendas.none.${who}`, { owner, mate });
  if (p.state === 'allowed') {
    return p.until
      ? t(`app.sendas.allowed.${who}`, { owner, mate, until: p.until })
      : t(`app.sendas.allowedOpen.${who}`, { owner, mate });
  }
  return t(`app.sendas.ended.${p.how ?? 'time'}.${who}`, { owner, mate, when: p.endedAt ?? '' });
}

/** After it ended, the teammate tried: nothing went, and what to do next. */
function tried(t: T, p: SendAsProps): string | null {
  if (!p.triedAt) return null;
  const who = p.viewer === 'owner' ? 'owner' : 'mate';
  return t(`app.sendas.tried.${who}`, {
    owner: p.owner.first,
    mate: p.mate?.first ?? '',
    when: p.triedAt,
  });
}

/** The person it is about, by face and name, and what stands now under the name. */
function Who({ face, words, strong }: { face: SendAsPerson; words: string; strong: boolean }) {
  return (
    <View style={styles.line}>
      <Face name={face.name} hue={face.hue} team size={32} />
      <View style={styles.grow}>
        <Text variant="label" weight="semibold" color="text-strong">
          {face.name}
        </Text>
        <Text variant="body-sm" color={strong ? 'text-body' : 'text-muted'}>
          {words}
        </Text>
      </View>
    </View>
  );
}

/**
 * Who may send as you (C-113), as one card (look C): on her own address, the teammate's face and
 * where it stands, then the ends she can pick as rows with an ink radio, and what people see in
 * one caption line. On the teammate's phone, whether he may. Alone on the team, it says what comes
 * once someone joins. On a tablet or computer the card holds the action too (`action`).
 */
export function SendAsCard({ p, action }: { p: SendAsProps; action?: ReactNode }) {
  const t = useT();
  const title = t(p.viewer === 'owner' ? 'app.sendas.title' : 'app.sendas.titleMate', {
    owner: p.owner.first,
  });
  const end = action ? <View style={styles.action}>{action}</View> : null;
  if (!p.mate) {
    return (
      <Card title={title}>
        <Text variant="body-sm" color="text-body">
          {t('app.sendas.alone')}
        </Text>
        {end}
      </Card>
    );
  }
  // On her phone, the teammate she lets send as her; on his, hers.
  const face = p.viewer === 'owner' ? p.mate : p.owner;
  const note = tried(t, p);
  return (
    <Card title={title}>
      <Who face={face} words={standing(t, p)} strong={p.state === 'allowed'} />
      {note ? (
        <View style={styles.line}>
          <Icon name="hand" size="sm" color="error-ink" />
          <View style={styles.grow}>
            <Text variant="body-sm">{note}</Text>
          </View>
        </View>
      ) : null}
      {p.asked ? (
        <Text variant="body-sm" color="text-muted">
          {t(`app.sendas.asked.${p.viewer === 'owner' ? 'owner' : 'mate'}`, {
            owner: p.owner.first,
            mate: p.mate.first,
          })}
        </Text>
      ) : null}
      {p.viewer === 'owner' ? (
        <ChoiceRows
          label={t('app.sendas.until')}
          options={p.untilOptions}
          selected={p.selectedUntil}
          onSelect={p.onUntil}
        />
      ) : null}
      <SendAsSeen p={p} />
      {end}
    </Card>
  );
}

/** Whether there is an action: none on the teammate's phone while he may, or alone with no invite. */
export function hasSendAsAction(p: SendAsProps): boolean {
  if (!p.mate) return Boolean(p.onInvite);
  if (p.viewer === 'teammate') return p.state !== 'allowed' && Boolean(p.onAsk);
  return true;
}

/** The one action: let him, take it back, ask her again, or invite someone first. */
export function SendAsAction({ p, offline }: { p: SendAsProps; offline?: boolean }) {
  const t = useT();
  if (!p.mate) {
    return p.onInvite ? (
      <Button size="lg" variant="secondary" disabled={offline} onPress={p.onInvite}>
        {t('app.sendas.invite')}
      </Button>
    ) : null;
  }
  if (p.viewer === 'teammate') {
    if (p.state === 'allowed') return null;
    return (
      <Button size="lg" disabled={offline || p.asked} onPress={() => p.onAsk?.()}>
        {t(p.asked ? 'app.sendas.askedButton' : 'app.sendas.ask', { owner: p.owner.first })}
      </Button>
    );
  }
  if (p.state === 'allowed') {
    return (
      <Button size="lg" variant="secondary" disabled={offline} onPress={p.onTakeBack}>
        {t('app.sendas.takeBack')}
      </Button>
    );
  }
  // After Take back no end is chosen: she picks one before the next yes.
  return (
    <Button size="lg" disabled={offline || p.selectedUntil === ''} onPress={p.onGrant}>
      {t('app.sendas.grant', { mate: p.mate.first })}
    </Button>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  action: { flexDirection: 'row' },
}));

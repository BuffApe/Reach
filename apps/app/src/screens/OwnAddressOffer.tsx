import { useT } from '@buffcore/i18n/react';
import { Switch, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';

/** A teammate's own address on the team's domain, offered when they are invited (C-113). */
export interface OwnAddress {
  /** The address offered ("sam@lumennotes.example"). */
  address: string;
  /** Their first name, or what their invite is called until they join. */
  first: string;
  on: boolean;
  /** Still an invite: the address is theirs when they join. */
  pending?: boolean;
  /** Her domain isn't ready yet: the address waits for it, as every own address does. */
  waiting?: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}

/** What the address does, in one line, from where it stands. */
function help(p: OwnAddress): string {
  if (!p.on) return 'app.own.off';
  if (p.waiting) return 'app.own.waiting';
  return p.pending ? 'app.own.pending' : 'app.own.on';
}

/**
 * Their own address (C-113): the address on the team's domain a teammate gets, on by default, with
 * one line of what it does. The team invite screen can place it beside the invite; Team's page for
 * one person shows it.
 */
export function OwnAddressOffer(p: OwnAddress) {
  const t = useT();
  const label = t('app.own.switch', { name: p.first });
  return (
    <Card title={t('app.own.title')}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Figure tone="strong">{p.address}</Figure>
        </View>
        <Switch on={p.on} label={label} disabled={p.disabled} onChange={p.onChange} />
      </View>
      <Text variant="body-sm" color="text-muted">
        {t(help(p), { name: p.first })}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
}));

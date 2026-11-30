// The foot of the views column (design/components/SideRail.tsx): the team, each with a face and
// what they are doing, then the balance.
import { Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, LiveDots } from '../components/Face.tsx';
import type { SideRailProps } from './types.ts';

/**
 * The team, each with their face and what they are doing, then the balance; running low or paused,
 * the warning glyph and its word say so beside it (HOME-04).
 */
export function Foot({
  teamHead,
  team,
  balanceLabel,
  balance,
  balanceHint,
  onBalance,
}: SideRailProps) {
  return (
    <View>
      {teamHead && team?.length ? (
        <View style={styles.head}>
          <Text variant="caption" weight="semibold" color="text-muted">
            {teamHead}
          </Text>
        </View>
      ) : null}
      {team?.map(({ key, status, replying, ...mate }) => (
        <View key={key} style={styles.mate}>
          <Face {...mate} size={24} ring="surface-canvas" />
          <View style={styles.fill}>
            <Text variant="label" color="text-strong" numberOfLines={1}>
              {mate.name}
            </Text>
            <View style={styles.status}>
              {replying ? <LiveDots /> : null}
              <Text
                variant="caption"
                weight={replying ? 'medium' : 'regular'}
                color={replying ? 'success-ink' : 'text-muted'}
              >
                {status}
              </Text>
            </View>
          </View>
        </View>
      ))}
      {balance ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            balanceHint
              ? `${balanceLabel ?? ''} ${balance}. ${balanceHint}`
              : `${balanceLabel ?? ''} ${balance}`
          }
          onPress={onBalance}
          style={styles.balance}
        >
          {/* Running low, the glyph and its word take the label's place; read aloud, both are said. */}
          {balanceHint ? (
            <View style={styles.status}>
              <Icon name="triangle-alert" size="sm" color="attention-ink" />
              <Text variant="caption" weight="semibold" color="attention-ink">
                {balanceHint}
              </Text>
            </View>
          ) : (
            <Text variant="caption" color="text-muted">
              {balanceLabel ?? ''}
            </Text>
          )}
          <Text variant="caption" weight="semibold" color="text-body">
            {balance}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  head: {
    paddingTop: theme.space['space-4'],
    paddingBottom: theme.space['space-1'],
    paddingHorizontal: theme.space['space-2'],
  },
  mate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.space['space-10'],
    paddingHorizontal: theme.space['space-2'],
  },
  fill: { flex: 1, minWidth: 0 },
  status: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: theme.size.target,
    marginTop: theme.space['space-1'],
    paddingHorizontal: theme.space['space-2'],
  },
}));

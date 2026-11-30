// Home's money (C-012, HOME-04): at zero sending stops, so the money leads Home's card and Add money is
// its one action; running low, the balance's hint leads it with a quiet Add money after it.
import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { BalanceLine } from './home-parts.tsx';

/** What Home reads of the balance: what is left, how it stands, and the ways to it. */
export interface HomeMoney {
  balance: string;
  balanceLevel?: 'ok' | 'low' | 'zero';
  /** Sending is paused for another reason (bounces): that line leads instead. */
  paused?: unknown;
  /** `false` for anyone but the Owner. */
  owner?: boolean;
  onBalance: () => void;
  /** The Owner's way to add money; anyone else has none. */
  onAddMoney?: () => void;
}

/** Zero (and nothing else paused) leads the card; low leads it only when she can add money. */
export function moneyOf(p: HomeMoney): 'zero' | 'low' | null {
  const level = p.balanceLevel ?? 'ok';
  if (level === 'zero' && !p.paused) return 'zero';
  if (level === 'low' && p.onAddMoney) return 'low';
  return null;
}

/**
 * The card's first line when money is short: at zero, the pause glyph and that sending is paused, in
 * the card's own words; low, the balance with its hint and a ghost Add money at the line's end.
 */
export function MoneyLead({ p }: { p: HomeMoney }) {
  const t = useT();
  const money = moneyOf(p);
  if (money === 'zero') {
    return (
      <View style={styles.zero}>
        <Icon name="pause" size="md" color="attention-ink" />
        <View style={styles.grow}>
          <Text variant="body-lg" weight="semibold" color="text-strong">
            {t(p.owner === false ? 'app.balance.home.zero.team' : 'app.balance.home.zero', {
              amount: p.balance,
            })}
          </Text>
        </View>
      </View>
    );
  }
  if (money !== 'low') return null;
  return (
    <View style={styles.low}>
      <BalanceLine amount={p.balance} level="low" onPress={p.onBalance} start />
      <Button size="sm" variant="ghost" onPress={p.onAddMoney}>
        {t('app.balance.add')}
      </Button>
    </View>
  );
}

/**
 * The balance at the card's foot: none where the lead already says it (low, or zero for the Owner),
 * no hint at zero for anyone else (the lead says it is paused), and on a computer only when it isn't
 * fine, since the rail's foot holds it.
 */
export function footBalance(p: HomeMoney, desktop: boolean): ReactNode {
  const money = moneyOf(p);
  const level = p.balanceLevel ?? 'ok';
  if (money === 'low' || (money === 'zero' && p.onAddMoney)) return null;
  if (money === 'zero') return <BalanceLine amount={p.balance} level="ok" onPress={p.onBalance} />;
  if (desktop && level === 'ok') return null;
  return <BalanceLine amount={p.balance} level={level} onPress={p.onBalance} />;
}

/** At zero, the Owner's one action on Home's card: Add money, primary. */
export function AddMoneyButton({ p }: { p: HomeMoney }) {
  const t = useT();
  return (
    <Button size="md" onPress={p.onAddMoney}>
      {t('app.balance.add')}
    </Button>
  );
}

const styles = StyleSheet.create((theme) => ({
  zero: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  /**
   * The ghost's word keeps the card's end edge, and the line's 44 px taps reach into the card's
   * padding above and the gap below, so the words sit where a caption line would.
   */
  low: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: theme.space['space-2'],
    marginTop: -theme.space['space-3'],
    marginBottom: -theme.space['space-2'],
    marginEnd: -theme.space['space-3'],
  },
}));

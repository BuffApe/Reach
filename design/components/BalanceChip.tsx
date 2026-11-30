import { Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from './Figure.tsx';

export interface BalanceChipProps {
  /** "Balance" */
  label: string;
  /** The amount, formatted with `Intl` by the caller; shown in mono. */
  amount: string;
  /** Running low: the chip turns attention-coloured and says why in `hint`. */
  low?: boolean;
  /** Said only when `low`, in plain words ("About 3 days of texts left"). */
  hint?: string;
  onPress?: () => void;
}

/** What is left to spend. A tap opens the balance; at least 44 high either way. */
export function BalanceChip({ label, amount, low = false, hint, onPress }: BalanceChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ? `${label} ${amount}. ${hint}` : `${label} ${amount}`}
      onPress={onPress}
      style={({ pressed }) => styles.chip(low, pressed)}
    >
      {low ? <Icon name="triangle-alert" size="sm" color="attention-ink" /> : null}
      <View style={styles.text}>
        <Text variant="caption" color={low ? 'attention-ink' : 'text-muted'}>
          {label}
        </Text>
        <Figure tone="strong">{amount}</Figure>
      </View>
      {low && hint ? (
        <Text variant="caption" color="attention-ink">
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  chip: (low: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-4'],
    borderRadius: theme.radius['radius-chip'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color[low ? 'attention-border' : 'border-default'],
    backgroundColor:
      theme.color[pressed ? 'surface-pressed' : low ? 'attention-tint' : 'surface-panel'],
  }),
  text: { flexDirection: 'row', alignItems: 'baseline', gap: theme.space['space-2'] },
}));

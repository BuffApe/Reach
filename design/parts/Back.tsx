import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface BackProps {
  /** Said by screen readers: "Back", or "Back to People" when `to` names it. */
  label: string;
  /** Where it goes, beside the chevron ("People"), as look C's person page has it. Left out, the chevron alone. */
  to?: string;
  onPress: () => void;
}

/**
 * The one way back on a pushed screen (polish PC-04): a chevron at the start, with the section's
 * word beside it when it helps, in a 44 px tap area. The bar's name, a thread's person and a task's
 * Close stand after it; nothing else draws back.
 */
export function Back(p: BackProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.label}
      onPress={p.onPress}
      style={(s: { pressed: boolean; focused?: boolean }) => [
        styles.back(Boolean(p.to)),
        styles.focus(s.focused),
      ]}
    >
      <Icon name="chevron-left" size="md" color="text-strong" />
      {p.to ? (
        <Text variant="body-lg" weight="medium" color="text-strong" numberOfLines={1}>
          {p.to}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The chevron alone is a square tap; with its word it hugs both, never cut. */
  back: (word: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
    minWidth: theme.size.target,
    minHeight: theme.size.target,
    paddingEnd: word ? theme.space['space-2'] : 0,
    borderRadius: theme.radius['radius-control'],
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

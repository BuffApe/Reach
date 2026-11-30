import { Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** One section of the app: where it goes, its icon, and its word (through `t()`). */
export interface NavItem {
  key: string;
  icon: IconName;
  label: string;
}

export interface TabBarProps {
  /** The sections, five at most; each an icon and a word. */
  items: readonly NavItem[];
  /** The `key` of the section the person is in. */
  current: string;
  onSelect?: (key: string) => void;
}

/**
 * The phone's bottom bar on the panel with a hairline top: the sections, the current one in ink and
 * the others subtle, with no pill (the accent is kept for the one primary action). Targets are 44 or more.
 */
export function TabBar({ items, current, onSelect }: TabBarProps) {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {items.map((item) => {
        const on = item.key === current;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={item.label}
            onPress={() => onSelect?.(item.key)}
            style={({ pressed }) => styles.item(pressed)}
          >
            <Icon name={item.icon} size="md" color={on ? 'text-strong' : 'text-subtle'} />
            <Text
              variant="caption"
              weight={on ? 'semibold' : 'medium'}
              color={on ? 'text-strong' : 'text-subtle'}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  bar: {
    flexDirection: 'row',
    paddingTop: theme.space['space-1'],
    paddingBottom: rt.insets.bottom,
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-panel'],
  },
  item: (pressed: boolean) => ({
    flex: 1,
    minWidth: 0,
    minHeight: theme.size['control-lg'],
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['space-1'],
    paddingVertical: theme.space['space-1'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
}));

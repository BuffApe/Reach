import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachRadius } from '../../../../design/reach-tokens.ts';
import type { PreferenceTopic } from './PreferencesView.tsx';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * The topics as hairline rows with an ink tick at the end (START-25), as split delivery's kept
 * addresses are: a tick waits for "Save my choices", where a switch would mean it changed at once,
 * and ink keeps the page's one accent for its primary.
 */
export function PreferenceTicks(p: {
  topics: readonly PreferenceTopic[];
  onToggle: (id: string) => void;
}) {
  return (
    <View>
      {p.topics.map((x, i) => (
        <Pressable
          key={x.id}
          role="checkbox"
          aria-checked={x.on}
          accessibilityLabel={x.label}
          onPress={() => p.onToggle(x.id)}
          style={(s: PressState) => [
            styles.row(s.pressed, Boolean(s.hovered)),
            styles.focus(s.focused),
          ]}
        >
          <View style={styles.inner(i === 0)}>
            <View style={styles.grow}>
              <Text weight="semibold" color="text-strong">
                {x.label}
              </Text>
              <Text variant="body-sm" color="text-muted">
                {x.about}
              </Text>
            </View>
            <View style={styles.box(x.on)}>
              {x.on ? <Icon name="check" size="sm" color="text-inverse" /> : null}
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean, hovered: boolean) => ({
    paddingHorizontal: theme.space['space-4'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  inner: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  /** An ink box, never the accent. */
  box: (on: boolean) => ({
    width: theme.size['icon-md'],
    height: theme.size['icon-md'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: reachRadius(theme, 'radius-key'),
    borderWidth: theme.border['border-width-selected'],
    borderColor: theme.color[on ? 'text-strong' : 'border-control'],
    backgroundColor: on ? theme.color['text-strong'] : 'transparent',
  }),
}));

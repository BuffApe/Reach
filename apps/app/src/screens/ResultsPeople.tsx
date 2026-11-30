import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { FaceStack } from '../../../../design/parts/FaceStack.tsx';
import { useSize } from './size.tsx';

/** A count that opens into the people behind it, by name. */
export interface ResultsList {
  id: string;
  label: string;
  count: string;
  /** What it means or what Reach does about it. */
  help?: string;
  /** The first few behind it, as faces before the label; left out when the names aren't read yet. */
  faces?: readonly FacePerson[];
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * The people behind each number (SEND-08), in one white card: a row per count, led by the first
 * few faces, the label (semibold) with what Reach does about them under it, the count at the end
 * and a chevron, since each opens its people by name.
 */
export function ResultsPeople(p: {
  title: string;
  lists: readonly ResultsList[];
  onList: (id: string) => void;
}) {
  const desk = useSize() !== 'phone';
  const hasFaces = p.lists.some((l) => (l.faces ?? []).length > 0);
  return (
    <Card title={p.title} flush>
      <View style={styles.rows}>
        {p.lists.map((l, i) => (
          <Pressable
            key={l.id}
            accessibilityRole="button"
            onPress={() => p.onList(l.id)}
            style={(s: PressState) => [
              styles.row(desk, i > 0, s.pressed, Boolean(s.hovered)),
              styles.focus(s.focused),
            ]}
          >
            {/* Three faces' room on every row that has faces, so the labels line up. */}
            <FaceStack faces={l.faces ?? []} slot={hasFaces} />
            <View style={styles.main}>
              <Text variant={desk ? 'label' : 'body'} weight="semibold" color="text-strong">
                {l.label}
              </Text>
              {l.help ? (
                <Text variant="caption" color="text-muted">
                  {l.help}
                </Text>
              ) : null}
            </View>
            <Figure tone="strong">{l.count}</Figure>
            <Icon name="chevron-right" size="sm" color="text-muted" />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  rows: { marginTop: -theme.space['space-2'], paddingBottom: theme.space['space-2'] },
  row: (desk: boolean, divider: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: desk ? 48 : 56,
    paddingVertical: theme.space['space-2'],
    paddingHorizontal: theme.space['space-4'],
    borderTopWidth: divider ? theme.border['border-width-hairline'] : 0,
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  main: { flex: 1, minWidth: 0, gap: theme.space['space-1'] / 2 },
}));

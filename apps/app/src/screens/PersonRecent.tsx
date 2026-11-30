import { useT } from '@buffcore/i18n/react';
import { focusRing, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from '../../../../design/components/Face.tsx';
import { Section, useDesk } from './PeopleSection.tsx';

/** One of their conversations, as the person's page lists it. */
export interface RecentRow {
  id: string;
  /** Its newest words, as the inbox's row shows them. */
  words: string;
  /** When, formatted by the route ("Nov 20"). */
  when: string;
  /** Who on the team holds it; nobody, no face. */
  holder?: FacePerson;
}

export interface PersonRecentProps {
  rows: readonly RecentRow[];
  /** How many conversations they have in all ("2 conversations"), quiet at the card's end. */
  count?: string;
  /** Opens one in the inbox. */
  onOpen?: (id: string) => void;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * What happened with them lately (PEOPLE-06, J10): their newest conversations, up to three, each its
 * newest words, when, and the face of who on the team holds it, as the inbox's row ends. A card on a
 * phone, plain in the desk's pane; nothing at all before they have written.
 */
export function PersonRecent(p: PersonRecentProps) {
  const t = useT();
  const desk = useDesk();
  if (p.rows.length === 0) return null;
  return (
    <Section title={t('app.person.recent')} meta={p.count}>
      <View>
        {p.rows.map((r, i) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            disabled={!p.onOpen}
            onPress={() => p.onOpen?.(r.id)}
            style={(s: PressState) => [
              styles.row(i > 0, s.pressed, Boolean(s.hovered)),
              styles.focus(s.focused),
            ]}
          >
            <View style={styles.words}>
              <Text variant={desk ? 'label' : 'body-sm'} color="text-body" numberOfLines={1}>
                {r.words}
              </Text>
            </View>
            <Text variant="caption" color="text-muted" tabular>
              {r.when}
            </Text>
            {r.holder ? <Face {...r.holder} size={20} /> : null}
          </Pressable>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** 44 px rows between hairlines, as a card's list. */
  row: (rule: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    borderTopWidth: rule ? theme.border['border-width-hairline'] : 0,
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  words: { flex: 1, minWidth: 0 },
}));

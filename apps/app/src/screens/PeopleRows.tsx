import { focusRing, Text } from '@buffcore/ui';
import { memo, useCallback, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { ConsentWord, STATE } from './AgreedTo.tsx';
import { useDesk } from './PeopleSection.tsx';
import type { PersonRow } from './PeopleView.tsx';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * The people: in one flush card of 72 px rows on a phone; edge to edge in the list pane, 58 px each,
 * on a tablet or computer. The list fills in a hundred at a time, so a row already drawn is not drawn
 * again for the next.
 */
export function PeopleRows(p: {
  rows: readonly PersonRow[];
  chosen?: string;
  onOpen: (id: string) => void;
}) {
  const desk = useDesk();
  const latest = useRef(p.onOpen);
  latest.current = p.onOpen;
  const open = useCallback((id: string) => latest.current(id), []);
  const rows = (
    <View style={styles.rows(desk)}>
      {p.rows.map((r, i) => (
        <Row
          key={r.id}
          {...r}
          desk={desk}
          selected={r.id === p.chosen}
          divider={i > 0 && r.id !== p.chosen && p.rows[i - 1]?.id !== p.chosen}
          onOpen={open}
        />
      ))}
    </View>
  );
  return desk ? rows : <Card flush>{rows}</Card>;
}

type RowProps = PersonRow & {
  desk: boolean;
  selected: boolean;
  /** A hairline above it, from the name: every row but the first, and not beside the chosen one. */
  divider: boolean;
  onOpen: (id: string) => void;
};

/**
 * One person: their face, name, kind and tags, and at the end what they said about email, only
 * when it isn't a yes (START-13, PEOPLE-24): the header already counts who agreed, so "Agreed" on
 * nearly every row would only cut their kind and tags.
 */
const Row = memo(function Row(r: RowProps) {
  const about = [r.kind, r.tags].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: r.selected }}
      onPress={() => r.onOpen(r.id)}
      style={(s: PressState) => [
        styles.row(r.desk, r.selected, s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {r.divider ? <View style={styles.hairline(r.desk)} /> : null}
      <Face
        name={r.name}
        hue={r.hue}
        size={FACE[r.desk ? 'desk' : 'phone']}
        ring={r.selected ? 'surface-selected' : 'surface-panel'}
      />
      <View style={styles.main}>
        <Text
          variant={r.desk ? 'label' : 'body'}
          weight={r.desk ? 'medium' : 'semibold'}
          color="text-strong"
          numberOfLines={1}
        >
          {r.name}
        </Text>
        {about ? (
          <Text variant={r.desk ? 'caption' : 'body-sm'} color="text-muted" numberOfLines={1}>
            {about}
          </Text>
        ) : null}
      </View>
      {r.consent === 'agreed' ? null : (
        <View style={styles.end}>
          <ConsentWord state={STATE[r.consent]} label={r.consentLabel} />
        </View>
      )}
    </Pressable>
  );
});

/** A row's height on a computer and on a phone, and its face (DESIGN.md, rows). */
const ROW = { desk: 58, phone: 72 } as const;
const FACE = { desk: 32, phone: 40 } as const;

const styles = StyleSheet.create((theme) => ({
  /** In the card, as much space under the last row as over the first; in the pane, 4 px in. */
  rows: (desk: boolean) => ({
    marginTop: desk ? 0 : -theme.space['space-2'],
    paddingHorizontal: desk ? theme.space['space-1'] : 0,
    paddingBottom: theme.space['space-2'],
  }),
  row: (desk: boolean, selected: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: ROW[desk ? 'desk' : 'phone'],
    paddingVertical: theme.space['space-2'],
    paddingHorizontal: theme.space[desk ? 'space-3' : 'space-4'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: selected
      ? theme.color['surface-selected']
      : pressed
        ? theme.color['surface-pressed']
        : hovered
          ? theme.color['surface-hover']
          : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** From where the name starts to the row's end padding. */
  hairline: (desk: boolean) => ({
    position: 'absolute',
    top: 0,
    start:
      theme.space[desk ? 'space-3' : 'space-4'] +
      FACE[desk ? 'desk' : 'phone'] +
      theme.space['space-3'],
    end: theme.space[desk ? 'space-3' : 'space-4'],
    height: theme.border['border-width-hairline'],
    backgroundColor: theme.color['border-hairline'],
  }),
  main: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** What they said about email, at the end: at most about half the row. */
  end: { flexShrink: 1, maxWidth: '45%' },
}));

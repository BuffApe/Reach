import { Icon, Text } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ConversationRow } from '../../../../design/components/ConversationRow.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { useSize } from './size.tsx';

/** One person on a list: their face, their name, and why they are on it. */
export interface PeopleCardRow {
  id: string;
  name: string;
  /** Why they are on this list, in words ("Signup form, Oct 3, 2026"); left out, the name alone. */
  note?: string;
  /** When, at the row's end in tabular figures, as an inbox row ends ("Nov 25"); kept short. */
  time?: string;
  /** Their face's hue, the same on every screen; left out, one is drawn from the name. */
  hue?: number;
}

export interface PeopleCardProps {
  /** The card's head ("Finished"); left out on a screen whose title says it. */
  title?: string;
  rows: readonly PeopleCardRow[];
  /** "and 282 more": a tap shows `rest` in place, the same people and no one else. */
  more?: string;
  rest?: readonly PeopleCardRow[];
  /** Opens a named person's page; the rest behind the count are only their names. */
  onPerson?: (id: string) => void;
}

/**
 * People as one white card of rows (look C, SEND-08): each led by a 40 px face, the name, and why
 * they are on the list in a muted line; 72 px rows on a phone, 58 on a computer. "and N more" opens
 * the rest in place; with no rest to show, it is a quiet line in the card's last row.
 */
export function PeopleCard(p: PeopleCardProps) {
  const density = useSize() === 'phone' ? 'phone' : 'desk';
  const [open, setOpen] = useState(false);
  const rows = [...p.rows, ...(open ? (p.rest ?? []) : [])];
  const opens = Boolean(p.more && !open && p.rest && p.rest.length > 0);
  const onPerson = p.onPerson;
  return (
    <Card title={p.title} flush>
      <View style={styles.rows(Boolean(p.title))}>
        {rows.map((x, i) => {
          const onPress = onPerson && i < p.rows.length ? () => onPerson(x.id) : undefined;
          return x.note ? (
            <ConversationRow
              key={`${x.id}-${x.note}`}
              name={x.name}
              hue={x.hue}
              snippet={x.note}
              time={x.time ?? ''}
              density={density}
              divider={i > 0}
              onPress={onPress}
            />
          ) : (
            <NameRow key={x.id} x={x} divider={i > 0} onPress={onPress} />
          );
        })}
        {p.more && !open ? (
          <Pressable
            accessibilityRole="button"
            disabled={!opens}
            onPress={() => setOpen(true)}
            style={styles.more}
          >
            <Text variant="label" weight="medium" color="text-muted">
              {p.more}
            </Text>
            {opens ? <Icon name="chevron-down" size="sm" color="text-muted" /> : null}
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

/** A name with no reason under it: the face, the name and when, centered in a shorter row. */
function NameRow(p: { x: PeopleCardRow; divider: boolean; onPress?: () => void }) {
  const body = (
    <>
      <Face name={p.x.name} hue={p.x.hue} size={40} />
      <View style={styles.name(p.divider)}>
        <View style={styles.grow}>
          <Text weight="semibold" color="text-strong" numberOfLines={1}>
            {p.x.name}
          </Text>
        </View>
        {p.x.time ? (
          <Text variant="caption" color="text-muted" tabular>
            {p.x.time}
          </Text>
        ) : null}
      </View>
    </>
  );
  if (!p.onPress) return <View style={styles.nameRow}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={p.onPress} style={styles.nameRow}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    paddingStart: theme.space['space-4'],
  },
  /** The hairline runs from the name to the card's inner end, as a conversation row's does. */
  name: (divider: boolean) => ({
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    alignSelf: 'stretch',
    minHeight: 56,
    marginEnd: theme.space['space-4'],
    borderTopWidth: divider ? theme.border['border-width-hairline'] : 0,
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  /** With no head, the flush card's top padding, halved to match its foot. */
  rows: (head: boolean) => ({
    marginTop: head ? 0 : -theme.space['space-2'],
    paddingBottom: theme.space['space-2'],
  }),
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size['control-lg'],
    paddingHorizontal: theme.space['space-4'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
}));

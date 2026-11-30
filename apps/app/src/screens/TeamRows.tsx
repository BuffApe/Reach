import { useT } from '@buffcore/i18n/react';
import { focusRing, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { useSize } from './size.tsx';
import type { TeamInviteRow, TeamMember } from './TeamView.tsx';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** One row's words and face, and what pressing it opens. */
interface Person {
  id: string;
  /** Read in the row: "Maya Torres (you)", or the address invited. */
  name: string;
  /** Who the face is of: the name alone, and its hue when the team has one for them. */
  face: { name: string; hue?: number };
  /** Line two: "Owner · maya@example.com", or "Invited as Watcher · not joined yet". */
  line: string;
  /** On the team: a solid face. Invited, not joined yet: a soft one. */
  joined: boolean;
  onPress?: () => void;
}

/**
 * The team in one card (PEOPLE-07): each person a 72 px row (58 on a desk) led by their solid face,
 * the name, and their role and address on one muted line; then the invites waiting in the same
 * card, each its address and "Invited as Watcher · not joined yet". No chip on any row.
 */
export function TeamRows(p: {
  members: readonly TeamMember[];
  invites: readonly TeamInviteRow[];
  onOpen?: (id: string) => void;
}) {
  const t = useT();
  const desk = useSize() !== 'phone';
  const open = p.onOpen;
  const people: Person[] = [
    ...p.members.map((m) => ({
      id: m.id,
      name: m.you ? t('app.team.you', { name: m.name }) : m.name,
      face: { name: m.name, hue: m.hue },
      // A Teammate is shown no one else's address (C-125): then the role alone.
      line: m.email
        ? t('app.team.line', { role: t(`app.team.role.${m.role}`), email: m.email })
        : t(`app.team.role.${m.role}`),
      joined: true,
      // Her own row opens nothing: the Owner's role isn't changed here.
      onPress: m.role === 'owner' || !open ? undefined : () => open(m.id),
    })),
    ...p.invites.map((x) => ({
      id: x.id,
      name: x.email,
      face: { name: x.email },
      line: t('app.team.invitedLine', { role: t(`app.team.role.${x.role}`) }),
      joined: false,
      onPress: open ? () => open(x.id) : undefined,
    })),
  ];
  return (
    <Card flush>
      <View style={styles.rows}>
        {people.map((x, i) => (
          <Row key={x.id} person={x} desk={desk} divider={i > 0} />
        ))}
      </View>
    </Card>
  );
}

function Row({ person: x, desk, divider }: { person: Person; desk: boolean; divider: boolean }) {
  return (
    <Pressable
      accessibilityRole={x.onPress ? 'button' : undefined}
      accessibilityLabel={`${x.name}, ${x.line}`}
      disabled={!x.onPress}
      onPress={x.onPress}
      style={(s: PressState) => [
        styles.row(desk, Boolean(x.onPress && s.pressed), Boolean(x.onPress && s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {divider ? <View style={styles.hairline(desk)} /> : null}
      <Face {...x.face} team={x.joined} size={desk ? 32 : 40} />
      <View style={styles.main}>
        <Text
          variant={desk ? 'label' : 'body'}
          weight="semibold"
          color="text-strong"
          // A name wraps; an invited address, one unbroken word, is cut in its middle.
          numberOfLines={x.joined ? undefined : 1}
          ellipsizeMode={x.joined ? undefined : 'middle'}
        >
          {x.name}
        </Text>
        <Text variant={desk ? 'caption' : 'body-sm'} color="text-muted">
          {x.line}
        </Text>
      </View>
    </Pressable>
  );
}

const ROW = { desk: 58, phone: 72 } as const;

const styles = StyleSheet.create((theme) => ({
  rows: { paddingVertical: theme.space['space-1'] },
  row: (desk: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: ROW[desk ? 'desk' : 'phone'],
    paddingVertical: theme.space['space-2'],
    paddingHorizontal: theme.space['space-4'],
    backgroundColor: pressed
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
    start: theme.space['space-4'] + (desk ? 32 : 40) + theme.space['space-3'],
    end: theme.space['space-4'],
    height: theme.border['border-width-hairline'],
    backgroundColor: theme.color['border-hairline'],
  }),
  main: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
}));

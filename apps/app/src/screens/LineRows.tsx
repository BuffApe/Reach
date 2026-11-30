import { useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Sep } from '../../../../design/parts/Sep.tsx';
import { type LineOwner, OwnerFace, ownerWord } from './LineOwner.tsx';
import type { LineRow, LineStatus } from './LinesView.tsx';
import { useSize } from './size.tsx';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** One card of lines, led by whose each is: 72 px rows on a phone, 58 on a tablet or computer. */
export function LineRows(p: {
  title?: string;
  rows: readonly LineRow[];
  /** The note above already says every row stands so: the rows don't say it again. */
  said?: LineStatus;
  onOpen: (id: string) => void;
}) {
  const desk = useSize() !== 'phone';
  return (
    <Card title={p.title} flush>
      <View style={styles.rows}>
        {p.rows.map((r, i) => (
          <Row key={r.id} row={r} desk={desk} divider={i > 0} said={p.said} onOpen={p.onOpen} />
        ))}
      </View>
    </Card>
  );
}

/** "Sam can send as you until Thu, Nov 19, 6:00 PM", or until she turns it off. */
function sendAsWords(t: ReturnType<typeof useT>, s: NonNullable<LineRow['sendAs']>) {
  return s.until
    ? t('app.lines.sendAs.until', { name: s.name, until: s.until })
    : t('app.lines.sendAs.open', { name: s.name });
}

interface RowProps {
  row: LineRow;
  desk: boolean;
  divider: boolean;
  said?: LineStatus;
  onOpen: (id: string) => void;
}

const GLYPH = { waiting: 'clock', held: 'pause' } as const;

/**
 * Where it stands, at the end of line two (PEOPLE-12), only when it isn't ready: waiting for the
 * domain, or held (its domain's record changed), in the held color with its word. A ready line
 * says nothing, so the address keeps the row's width.
 */
function Status({ status, desk }: { status: Exclude<LineStatus, 'ready'>; desk: boolean }) {
  const t = useT();
  const color = status === 'held' ? 'attention-ink' : 'text-muted';
  return (
    <View style={styles.status}>
      <Icon name={GLYPH[status]} size="sm" color={color} />
      <Text
        variant={desk ? 'caption' : 'body-sm'}
        weight={status === 'held' ? 'medium' : undefined}
        color={color}
      >
        {t(`app.lines.row.${status}`)}
      </Text>
    </View>
  );
}

function Row(p: RowProps) {
  const t = useT();
  const { row: r, desk } = p;
  const owner: LineOwner | undefined = r.owner;
  const meta = desk ? 'caption' : 'body-sm';
  const status = r.status === 'ready' || r.status === p.said ? null : r.status;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => p.onOpen(r.id)}
      style={(s: PressState) => [
        styles.row(desk, s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {p.divider ? <View style={styles.hairline(desk)} /> : null}
      {owner ? (
        <OwnerFace owner={owner} size={desk ? 32 : 40} />
      ) : (
        <Icon name="mail" size="md" color="text-muted" />
      )}
      <View style={styles.main}>
        <Text
          variant={desk ? 'label' : 'body'}
          weight="semibold"
          color="text-strong"
          numberOfLines={1}
          ellipsizeMode="middle"
        >
          {r.address}
        </Text>
        <View style={styles.meta}>
          <Text variant={meta} color="text-muted">
            {r.purpose}
          </Text>
          {owner ? (
            <>
              <Sep />
              <Text variant={meta} color="text-muted">
                {ownerWord(t, owner)}
              </Text>
            </>
          ) : null}
          {status ? (
            <>
              <Sep />
              <Status status={status} desk={desk} />
            </>
          ) : null}
        </View>
        {r.sendAs ? (
          <Text variant="caption" weight="medium" color="text-body">
            {sendAsWords(t, r.sendAs)}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const ROW = { desk: 58, phone: 72 } as const;

const styles = StyleSheet.create((theme) => ({
  rows: { marginTop: -theme.space['space-2'], paddingBottom: theme.space['space-2'] },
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
  /** From where the address starts to the row's end padding. */
  hairline: (desk: boolean) => ({
    position: 'absolute',
    top: 0,
    start: theme.space['space-4'] + (desk ? 32 : 40) + theme.space['space-3'],
    end: theme.space['space-4'],
    height: theme.border['border-width-hairline'],
    backgroundColor: theme.color['border-hairline'],
  }),
  main: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-1'],
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));

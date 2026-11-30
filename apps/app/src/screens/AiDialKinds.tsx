import { useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Sheet, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Dial, type DialOption, type DialSetting } from '../../../../design/components/Dial.tsx';
import { useSize } from './size.tsx';

/** How the screen groups the kinds: filing mail, replies, the locked ones, remembering answers. */
export type DialGroup = 'sort' | 'reply' | 'locked' | 'memory';

/** One kind of decision and its dial, every word formatted by the route. */
export interface DialKindRow {
  id: string;
  group: DialGroup;
  /** "Sales leads". */
  label: string;
  /** What the kind is, in one line, in its sheet ("Prices, plans and seats."). */
  about: string;
  /** What fell into it this week, from the record: "3 this week · $0.0122", or none. */
  week: string;
  /** Who they were, newest first, for its sheet: "Tomas Rivera, Omar Haddad and Marcus Bell". */
  names?: string;
  /** Who moved it last, and when, or how it started ("As every workspace starts."). */
  moved: string;
  /** Someone moved it: a list that doesn't open says so in its row. */
  changed: boolean;
  setting: DialSetting;
  /** All four settings, each with what it means and costs; some wait for later, or are locked. */
  options: readonly DialOption[];
  /** It stays with a person: a draft at most. */
  locked: boolean;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * A kind: its name, what it got this week, and its setting at the end, quiet while the AI is
 * switched off; it opens when it can change. A list that doesn't open says who moved a dial.
 */
export function KindRow(p: {
  row: DialKindRow;
  divider: boolean;
  still: boolean;
  on: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  const desk = useSize() !== 'phone';
  const chosen = p.row.options.find((o) => o.id === p.row.setting);
  const body = (
    <>
      {p.divider ? <View style={styles.hairline} /> : null}
      <View style={styles.main}>
        <Text variant={desk ? 'label' : 'body'} weight="semibold" color="text-strong">
          {p.row.label}
        </Text>
        <Text variant={desk ? 'caption' : 'body-sm'} color="text-muted" numberOfLines={1}>
          {p.still && p.row.changed ? p.row.moved : p.row.week}
        </Text>
      </View>
      <View style={styles.end}>
        {p.row.locked ? <Icon name="lock" size="sm" color="text-muted" /> : null}
        <Text variant="label" color={p.on ? 'text-body' : 'text-muted'}>
          {chosen?.label ?? ''}
        </Text>
        {p.still ? null : <Icon name="chevron-right" size="sm" color="text-muted" />}
      </View>
    </>
  );
  if (p.still) return <View style={styles.row(desk, false, false)}>{body}</View>;
  const label = { label: p.row.label, setting: chosen?.label ?? '' };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(p.row.locked ? 'app.aiDial.rowLocked' : 'app.aiDial.row', label)}
      onPress={p.onOpen}
      style={(s: PressState) => [
        styles.row(desk, s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {body}
    </Pressable>
  );
}

/**
 * The open kind's dial, in a sheet (a dialog on a computer): what the kind is and what it got this
 * week, its four settings, what the chosen one does and costs, and who moved it. A move saves at
 * once, so the sheet has no button of its own: ✕ closes it.
 */
export function DialSheet(p: {
  row?: DialKindRow;
  onClose: () => void;
  onSet: (id: string, setting: DialSetting) => void;
}) {
  const t = useT();
  const phone = useSize() === 'phone';
  const row = p.row;
  if (!row) return null;
  return (
    <Sheet
      open
      title={row.label}
      onClose={p.onClose}
      closeLabel={t('app.close')}
      placement={phone ? undefined : 'dialog'}
    >
      <View style={styles.sheet}>
        <Text color="text-muted">{row.about}</Text>
        <Text variant="body-sm" color="text-body">
          {row.names ? t('app.aiDial.weekNames', { week: row.week, names: row.names }) : row.week}
        </Text>
        <Dial
          bare
          label={t('app.aiDial.dialLabel')}
          options={row.options}
          value={row.setting}
          onChange={(v) => p.onSet(row.id, v)}
          lockedNote={row.locked ? t('app.aiDial.lockedNote') : undefined}
        />
        <Text variant="caption" color="text-muted">
          {row.moved}
        </Text>
      </View>
    </Sheet>
  );
}

const ROW = { desk: 58, phone: 72 } as const;

const styles = StyleSheet.create((theme) => ({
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
  hairline: {
    position: 'absolute',
    top: 0,
    start: theme.space['space-4'],
    end: theme.space['space-4'],
    height: theme.border['border-width-hairline'],
    backgroundColor: theme.color['border-hairline'],
  },
  main: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  end: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  sheet: { gap: theme.space['space-3'] },
}));

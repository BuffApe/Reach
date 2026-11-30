import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../components/Face.tsx';

/** What became of it: done (a quiet glyph), taken back, or waiting on a person (it stands out). */
export type RecordStatus = 'done' | 'undone' | 'waits';

export interface AiRecordRowProps {
  /** Who the mail was from: their face leads, and their name is line one. */
  name: string;
  hue?: number;
  /** What the AI did, in her words ("Sorted as a sales lead"). */
  what: string;
  /** What it went on ("From your pricing page"). */
  used: string;
  /** What it cost, formatted with `Intl` ("$0.0040"), in tabular figures. */
  cost: string;
  /** When, formatted with `Intl`, in tabular figures. */
  time: string;
  status: RecordStatus;
  /** The result's glyph ("tag" for a sort, "pen-line" for a draft in her reply). */
  icon: IconName;
  /**
   * The result's word ("Sent by Maya", "Waiting for you"), only where it adds to what it did: a sort
   * or a filing already says it ("Sorted as a sales lead"), so it has none.
   */
  statusLabel?: string;
  /** A hairline above it, from the words' start: every row but the first. */
  divider?: boolean;
  /** `desk` (a computer: one line, 58 px) or `phone` (two lines, 72 px, a larger face). */
  density?: 'desk' | 'phone';
  /** Opens its mail. */
  onPress?: () => void;
  /**
   * While the action is open it can be taken back ("Put it back"): on a phone in the result's slot
   * at the end of line two, so the name keeps its line; on a computer at the row's end.
   */
  undoLabel?: string;
  onUndo?: () => void;
}

/** The result as a glyph and a word; what waits on a person is ink, the rest quiet. */
function Result(p: AiRecordRowProps) {
  const waits = p.status === 'waits';
  if (!p.statusLabel) return null;
  return (
    <View style={styles.result}>
      <Icon name={p.icon} size="sm" color={waits ? 'attention-ink' : 'text-muted'} />
      <Text
        variant="caption"
        weight={waits ? 'semibold' : 'medium'}
        color={waits ? 'text-strong' : 'text-muted'}
        numberOfLines={1}
      >
        {p.statusLabel}
      </Text>
    </View>
  );
}

/** Cost and time, tabular, at the end of the first line. */
function When(p: AiRecordRowProps) {
  return (
    <Text variant="caption" color="text-muted" tabular numberOfLines={1}>
      {`${p.cost} · ${p.time}`}
    </Text>
  );
}

/**
 * The words of a row: two lines on a phone, the second (what it did and went on) up to two lines,
 * with the result or Put it back at its end; one line across the pane on a computer, where the
 * result and the cost keep fixed columns so the reason has the rest.
 */
function Words(p: AiRecordRowProps & { desk: boolean; slot: number }) {
  if (p.desk) {
    return (
      <View style={[styles.line, styles.grow]}>
        <View style={styles.name}>
          <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
            {p.name}
          </Text>
        </View>
        <View style={styles.grow}>
          <Text variant="label" color="text-body" numberOfLines={1}>
            {p.what}
            <Text variant="label" color="text-muted">{` · ${p.used}`}</Text>
          </Text>
        </View>
        {/* Put it back sits over this column, outside the row's own tap. */}
        <View style={styles.status}>{p.undoLabel ? null : <Result {...p} />}</View>
        <View style={styles.when}>
          <When {...p} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.grow}>
      <View style={styles.line}>
        <View style={styles.grow}>
          <Text variant="body" weight="semibold" color="text-strong" numberOfLines={1}>
            {p.name}
          </Text>
        </View>
        <When {...p} />
      </View>
      <View style={styles.second}>
        <View style={styles.grow}>
          <Text variant="body-sm" color="text-body" numberOfLines={2}>
            {p.what}
            <Text variant="body-sm" color="text-muted">{` · ${p.used}`}</Text>
          </Text>
        </View>
        {/* Put it back sits over this slot, outside the row's own tap. */}
        {p.undoLabel ? <View style={styles.spacer(p.slot)} /> : <Result {...p} />}
      </View>
    </View>
  );
}

/**
 * One row in the AI's record, as a list of people: the sender's face, who and what it did, what it
 * went on, what became of it, its cost and time. It opens its mail; a filed one can be put back.
 */
export function AiRecordRow(p: AiRecordRowProps) {
  const desk = (p.density ?? 'phone') === 'desk';
  // The width Put it back takes on a phone, kept free at the end of line two.
  const [slot, setSlot] = useState(0);
  const body = (
    <>
      <Face name={p.name} hue={p.hue} size={desk ? 32 : 40} />
      <Words {...p} desk={desk} slot={slot} />
    </>
  );
  const undo = p.undoLabel ? (
    <Button variant="ghost" size="sm" onPress={p.onUndo}>
      {p.undoLabel}
    </Button>
  ) : null;
  return (
    <View style={styles.record(desk)}>
      {p.divider ? <View style={styles.hairline(desk)} /> : null}
      {p.onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[p.name, p.what, p.used, p.statusLabel, p.cost, p.time]
            .filter(Boolean)
            .join('. ')}
          onPress={p.onPress}
          style={(s: { pressed: boolean }) => styles.main(s.pressed)}
        >
          {body}
        </Pressable>
      ) : (
        <View style={styles.main(false)}>{body}</View>
      )}
      {undo ? (
        <View
          style={desk ? styles.deskSlot(slot) : styles.slot}
          onLayout={(e: LayoutChangeEvent) => setSlot(e.nativeEvent.layout.width)}
        >
          {undo}
        </View>
      ) : null}
    </View>
  );
}

/** A record row's height and face, as the inbox's rows (DESIGN.md, ConversationRow). */
const ROW = { desk: 58, phone: 72 } as const;
const FACE = { desk: 32, phone: 40 } as const;

type Theme = { space: Record<'space-12' | 'space-20', number> };

/** The computer's fixed columns at the row's end: the result, then the cost and time. */
const DESK = {
  status: (theme: Theme) => theme.space['space-20'] + theme.space['space-12'],
  when: (theme: Theme) => theme.space['space-20'] + theme.space['space-12'],
};

const styles = StyleSheet.create((theme) => ({
  record: (desk: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: ROW[desk ? 'desk' : 'phone'],
    paddingHorizontal: theme.space[desk ? 'space-3' : 'space-4'],
  }),
  main: (pressed: boolean) => ({
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    paddingVertical: theme.space['space-2'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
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
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  second: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  /** On a phone, Put it back over the end of line two: a ghost's padding past the words' end. */
  slot: {
    position: 'absolute',
    end: theme.space['space-4'] - theme.space['space-3'],
    bottom: theme.space['space-1'],
  },
  spacer: (width: number) => ({ width }),
  /**
   * On a computer, Put it back in the result's column: its word starts where the results' glyphs
   * do (a ghost's padding before it), whatever its width in her language.
   */
  deskSlot: (width: number) => ({
    position: 'absolute',
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    end:
      theme.space['space-3'] +
      DESK.when(theme) +
      theme.space['space-2'] +
      DESK.status(theme) +
      theme.space['space-3'] -
      width,
  }),
  /**
   * On a computer the name, the result, the cost and the time keep fixed columns down the list,
   * so what it did and went on has the rest of the row.
   */
  name: { width: theme.space['space-20'] + theme.space['space-16'], flexShrink: 0 },
  status: { width: DESK.status(theme), flexShrink: 0 },
  when: { width: DESK.when(theme), flexShrink: 0, alignItems: 'flex-end' },
  result: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  grow: { flex: 1, minWidth: 0 },
}));

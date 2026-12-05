import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { Consent } from '../../../../design/components/ConsentChip.tsx';
import type { ConsentCell, ConsentState } from '../../../../design/components/ConsentGrid.tsx';
import { Section, useDesk } from './PeopleSection.tsx';
import type { PersonViewProps } from './PersonView.tsx';

/** Each answer as a glyph and a word: never color alone, and never a box. */
const GLYPH: Record<ConsentState, { icon: IconName; ink: ColorToken; word: ColorToken }> = {
  agreed: { icon: 'check', ink: 'success-ink', word: 'text-strong' },
  stopped: { icon: 'hand', ink: 'error-ink', word: 'text-strong' },
  notAgreed: { icon: 'x', ink: 'text-subtle', word: 'text-muted' },
  unknown: { icon: 'minus', ink: 'text-subtle', word: 'text-muted' },
};

/** The list's answer as a grid state: someone who hasn't answered is never shown as agreed. */
export const STATE: Record<Consent, ConsentState> = {
  agreed: 'agreed',
  waiting: 'unknown',
  stopped: 'stopped',
};

export interface ConsentWordProps {
  state: ConsentState;
  label: string;
  /** When and where, under the word ("Nov 15, 2026 · Yes in your import file"). */
  source?: string;
  /**
   * A grid's cell: the glyph and word keep to one line, and its caption to two (look C wraps "Jun
   * 12, her reply"), cut with an ellipsis only past that.
   */
  oneLine?: boolean;
  /** A quiet "Ask" under it, on an email nobody has answered. */
  ask?: { label: string; onPress: () => void };
  /** Its when and where start under the word, past the glyph (the person panel's one text edge, C-145). */
  hang?: boolean;
}

interface PressState {
  pressed: boolean;
  focused?: boolean;
}

/**
 * What someone said, as a glyph and a word, with when and where under it at the full width: a cell
 * of "Agreed to", and the end of a row in People.
 */
export function ConsentWord(p: ConsentWordProps) {
  const look = GLYPH[p.state];
  const lines = p.oneLine ? 1 : undefined;
  return (
    <View style={styles.answer}>
      <View style={styles.word}>
        <Icon name={look.icon} size="sm" color={look.ink} />
        <View style={styles.fill}>
          <Text variant="label" weight="medium" color={look.word} numberOfLines={lines}>
            {p.label}
          </Text>
        </View>
      </View>
      {p.source ? (
        <View style={p.hang ? styles.hang : undefined}>
          <Text variant="caption" color="text-muted" numberOfLines={p.oneLine ? 2 : undefined}>
            {p.source}
          </Text>
        </View>
      ) : null}
      {p.ask ? (
        <Pressable
          accessibilityRole="button"
          onPress={p.ask.onPress}
          style={(s: PressState) => [styles.ask, styles.focus(s.focused)]}
        >
          <Text variant="label" weight="semibold" color="text-strong">
            {p.ask.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** One line of the grid: a topic (or a channel, before topics) and an answer for each channel. */
interface Line {
  key: string;
  label: string;
  cells: readonly (ConsentCell & { ask?: boolean })[];
}

/** The grid's lines: by topic when there are topics; before them, one line per channel. */
function linesOf({ grid, consent }: Pick<PersonViewProps, 'grid' | 'consent'>): Line[] {
  if (!grid) {
    return consent.map((c) => ({
      key: c.channel,
      label: c.channel,
      cells: [
        { channel: c.channel, state: STATE[c.consent], label: c.consentLabel, source: c.source },
      ],
    }));
  }
  return grid.rows.map((row) => ({
    key: row.topic,
    label: row.label,
    // The ask is an email about the topic: it is offered where email has no answer yet.
    cells: row.cells.map((cell, i) => ({
      ...cell,
      ask: cell.state === 'unknown' && grid.channels[i]?.id === 'email',
    })),
  }));
}

/**
 * "Agreed to" (C-059, look C): its title as a card's head, topics down and Email and Texts across, in a
 * card on a phone and plain in the desk's pane. Each cell is a glyph and a short word, with when and
 * where in two short lines under it ("Your import · Nov 15"); "Ask" is a quiet word, only where an
 * ask can go (`onAsk`), and never offline. Someone who asked us to stop everything is said once,
 * above the grid, and each cell is a dash with its word, "Stopped" (PEOPLE-22).
 */
export function AgreedTo(p: Pick<PersonViewProps, 'grid' | 'consent' | 'offline'>) {
  const t = useT();
  const { grid } = p;
  const lines = linesOf(p);
  const desk = useDesk();
  const width = grid ? (desk ? 'desk' : 'phone') : 'alone';
  const first = lines[0]?.cells[0];
  const stopped = Boolean(first) && lines.every((l) => l.cells.every((c) => c.state === 'stopped'));
  return (
    <Section>
      <View style={styles.line(false)}>
        <View style={styles.topic}>
          <Text
            variant={desk ? 'label' : 'body-lg'}
            weight={desk ? 'bold' : 'semibold'}
            color="text-strong"
          >
            {t('app.person.consent')}
          </Text>
        </View>
        {grid?.channels.map((c) => (
          <View key={c.id} style={styles.cell(width)}>
            <Text variant="caption" weight="semibold" color="text-muted" numberOfLines={1}>
              {c.label}
            </Text>
          </View>
        ))}
      </View>
      {stopped ? (
        <ConsentWord state="stopped" label={t('app.consent.stopped')} source={first?.source} />
      ) : null}
      {lines.map((line) => (
        <View key={line.key} style={styles.line(true)}>
          <View style={styles.topic}>
            <Text variant="body-sm" weight="medium" color="text-strong" numberOfLines={2}>
              {line.label}
            </Text>
          </View>
          {line.cells.map((cell) => (
            <View key={cell.channel} style={styles.cell(width)}>
              {stopped ? (
                <View style={styles.word}>
                  <Icon name="minus" size="sm" color="text-subtle" />
                  <View style={styles.fill}>
                    <Text variant="label" weight="medium" color="text-muted" numberOfLines={1}>
                      {cell.label}
                    </Text>
                  </View>
                </View>
              ) : (
                <ConsentWord
                  oneLine
                  state={cell.state}
                  label={cell.label}
                  source={cell.source}
                  ask={
                    cell.ask && grid?.onAsk && !p.offline
                      ? {
                          label: grid.askLabel,
                          onPress: () => grid.onAsk?.(line.key, cell.channel),
                        }
                      : undefined
                  }
                />
              )}
            </View>
          ))}
        </View>
      ))}
    </Section>
  );
}

/** A channel's column: a glyph and "No answer" on a phone; with its caption in a wide pane. */
const CELL = { phone: 100, desk: 200 } as const;
/** The topic's narrowest: "Newsletter" or "Agreed to" on one line, never broken inside a word. */
const TOPIC = 88;

const styles = StyleSheet.create((theme) => ({
  answer: { gap: theme.space['space-1'] },
  word: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  hang: { paddingStart: theme.size['icon-sm'] + theme.space['space-2'] },
  fill: { flex: 1, minWidth: 0 },
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** A 44 px tap area round the quiet word, drawn into the space around it. */
  ask: {
    alignSelf: 'flex-start',
    minHeight: theme.size.target,
    minWidth: theme.size.target,
    justifyContent: 'center',
    marginVertical: -theme.space['space-2'],
    paddingEnd: theme.space['space-3'],
  },
  /** The head, then each topic under a hairline. */
  line: (rule: boolean) => ({
    flexDirection: 'row',
    alignItems: rule ? 'flex-start' : 'center',
    gap: theme.space['space-2'],
    paddingTop: rule ? theme.space['space-3'] : 0,
    borderTopWidth: rule ? theme.border['border-width-hairline'] : 0,
    borderTopColor: theme.color['border-hairline'],
  }),
  /** The topic takes what the channels leave, and never less than its longest word. */
  topic: { flex: 1, minWidth: TOPIC },
  /**
   * Each channel is as wide as its short word and caption need (the comp's column on a phone, more
   * in a wide pane), and gives way first when the pane is narrow, cutting its caption; before
   * topics, the one answer takes the rest of the line.
   */
  cell: (width: 'phone' | 'desk' | 'alone') =>
    width === 'alone'
      ? { flex: 2, minWidth: 0 }
      : { width: CELL[width], flexShrink: 1, minWidth: 0 },
}));

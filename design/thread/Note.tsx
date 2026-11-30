// What only the team sees: a card on the note cream, never the accent, marked as the team's.
import { Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from '../components/Face.tsx';
import { Figure } from '../components/Figure.tsx';
import { reachRadius } from '../reach-tokens.ts';

export interface NoteCardProps {
  who: FacePerson;
  /** The author as the head says them: a teammate's first name ("Sam"); else `who.name`. */
  name?: string;
  body: string;
  /** The clock time ("8:10 AM") when the day is already in the stamp above; else the day too. */
  time: string;
  /** "Only the team sees this". */
  privateWord: string;
  /** `body` on a phone, `body-sm` on a computer. */
  size: 'body' | 'body-sm';
}

/** The words, with each @mention at 620. */
function Mentions({ body, size }: { body: string; size: NoteCardProps['size'] }) {
  return (
    <Text variant={size} color="text-strong">
      {body.split(/(@[\p{L}\p{N}_]+)/u).map((piece, i) =>
        i % 2 === 1 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move.
          <Text key={i} variant={size} weight="bold" color="text-strong">
            {piece}
          </Text>
        ) : (
          piece
        ),
      )}
    </Text>
  );
}

/**
 * The author's 20 px face, first name and time, a lock and "Only the team sees this" on one line
 * (look C: "Sam 8:10 AM"), then the words. The head never wraps to a second row: where a longer
 * language can't fit, the private words fold within their own column beside the lock, never cut.
 */
export function NoteCard(p: NoteCardProps) {
  return (
    <View style={styles.note}>
      <View style={styles.head}>
        <Face {...p.who} size={20} />
        <View style={styles.name}>
          <Text variant="label" weight="bold" color="text-strong" numberOfLines={1}>
            {p.name ?? p.who.name}
          </Text>
        </View>
        <Figure tone="muted" size="sm">
          {p.time}
        </Figure>
        <View style={styles.private}>
          <Icon name="lock" size="sm" color="text-muted" />
          <View style={styles.word}>
            <Text variant="caption" color="text-muted">
              {p.privateWord}
            </Text>
          </View>
        </View>
      </View>
      <Mentions body={p.body} size={p.size} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  note: {
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-3'],
    paddingHorizontal: theme.space['space-4'],
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.tokens['note-edge'],
    backgroundColor: theme.tokens.note,
  },
  /** One line, never wrapped (SYS-09). */
  head: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  /** The name keeps its width, up to half the line: the private words fold before it is cut. */
  name: { flexShrink: 0, maxWidth: '50%' },
  /** At the end: its words fold beside the lock before anything wraps under the head. */
  private: {
    flexDirection: 'row',
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.space['space-1'],
  },
  word: { flexShrink: 1, minWidth: 0 },
}));

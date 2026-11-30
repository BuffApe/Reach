// The words of a conversation's row (design/components/ConversationRow.tsx): line two, a lead, and
// the words that step aside when their room is too small.
import { Icon, Text, useTheme } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { LeadGlyph, LineProps } from '../components/ConversationRow.tsx';
import { Face, LiveDots } from '../components/Face.tsx';
import { Sep } from '../parts/Sep.tsx';

/**
 * Line two, and the holder's face at its end. Who is replying takes the whole line. A lead (its
 * glyph, then its quiet words) is followed by the words it introduces, the snippet ("Sam
 * mentioned you: Can you join?"), as look C draws it. Otherwise, on a computer the snippet after
 * their kind; on a phone the subject, which a phone list has nowhere else (INBOX-04), and the
 * snippet only when there is none.
 */
export function Bottom(p: LineProps) {
  const { desk, kind, subject, snippet, lead, replying, holder, selected, unread } = p;
  const size = desk ? 'caption' : 'body-sm';
  const title = !desk && !lead && Boolean(subject);
  const quiet = desk && subject && !replying && !lead ? kind : undefined;
  return (
    <View style={[styles.line, styles.tall]}>
      <View style={[styles.fill, styles.live]}>
        {replying ? (
          <>
            <LiveDots />
            <View style={styles.fill}>
              <Text variant={size} weight="semibold" color="success-ink" numberOfLines={1}>
                {replying}
              </Text>
            </View>
          </>
        ) : (
          <>
            {quiet ? (
              <View style={styles.kind}>
                <Text variant={size} weight="medium" color="text-muted">
                  {quiet}
                </Text>
                <Sep />
              </View>
            ) : null}
            {lead ? (
              <Lead
                words={lead}
                glyph={p.leadGlyph}
                size={size}
                ink={p.leadTone === 'risk' ? 'error-ink' : 'text-muted'}
              />
            ) : null}
            <Fit min={lead ? 'words' : undefined}>
              <Text
                variant={size}
                weight={title && unread ? 'semibold' : 'regular'}
                color={title ? (unread ? 'text-strong' : 'text-body') : 'text-muted'}
                numberOfLines={1}
              >
                {title ? subject : snippet}
              </Text>
            </Fit>
          </>
        )}
      </View>
      {holder ? (
        <Face {...holder} size={20} ring={selected ? 'surface-selected' : 'surface-panel'} />
      ) : null}
    </View>
  );
}

/**
 * Why it is here, as look C draws it: a 16 px glyph and quiet words, never bold (SYS-17); in the
 * red ink for what has waited too long. The words are the app's, so they wrap rather than cut when
 * the row is short of room.
 */
function Lead({
  words,
  glyph,
  size,
  ink,
}: {
  words: string;
  glyph?: LeadGlyph;
  size: 'caption' | 'body-sm';
  ink: 'text-muted' | 'error-ink';
}) {
  return (
    <View style={styles.lead}>
      {glyph === '@' ? (
        <Text variant={size} weight="semibold" color={ink} aria-hidden>
          @
        </Text>
      ) : glyph ? (
        <Icon name={glyph} size="sm" color={ink} />
      ) : null}
      {/* The app's own words are never cut: short of room they wrap, and the words after go. */}
      <View style={styles.shrink}>
        <Text variant={size} color={ink}>
          {words}
        </Text>
      </View>
    </View>
  );
}

/**
 * Words that step aside when their room is too small to say anything: a kind under 40 px, or the
 * words after a lead under 48 px, where only a letter or two would show (LIVE-05). They take the
 * rest of their line, so what is measured is the room, and they keep their place, unseen, so it is
 * measured again when it grows.
 */
export function Fit({ min, children }: { min?: 'kind' | 'words'; children: ReactNode }) {
  const theme = useTheme();
  const [room, setRoom] = useState<number | null>(null);
  const least = min ? theme.space[min === 'kind' ? 'space-10' : 'space-12'] : 0;
  const shown = room === null || room >= least;
  return (
    <View
      style={[styles.fill, shown ? null : styles.gone]}
      aria-hidden={!shown}
      onLayout={min ? (e) => setRoom(e.nativeEvent.layout.width) : undefined}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** Line two holds the holder's 20 px face. */
  tall: { minHeight: theme.space['space-5'] },
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1, minWidth: 0 },
  gone: { opacity: 0 },
  live: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  kind: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  lead: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    gap: theme.space['space-1'],
  },
}));

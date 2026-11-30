// The thread's quiet lines: an event (a call, a stage change, what the AI did) as one caption line
// with a glyph, never a box; and "Sam is replying" as live dots and words.
import type { ColorToken } from '@buffcore/tokens';
import { Icon, type IconName, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FaceGround, type FacePerson, LiveDots } from '../components/Face.tsx';
import { Figure } from '../components/Figure.tsx';
import { Sep } from '../parts/Sep.tsx';
import { reachRadius } from '../reach-tokens.ts';

export interface EventLineProps {
  icon?: IconName;
  ink?: ColorToken;
  /** A holder's face, in the glyph's place. */
  who?: FacePerson;
  /** What happened, then its details: "Missed call", "No voicemail was left", "Phone · Sales line". */
  parts: readonly (string | undefined)[];
  time?: string;
  center?: boolean;
}

/** One caption line: a glyph, what happened, its details and when, with quiet dots between. */
export function EventLine(p: EventLineProps) {
  const parts = p.parts.filter((part): part is string => Boolean(part));
  return (
    <View style={styles.line(Boolean(p.center))}>
      {p.who ? <Face {...p.who} size={20} /> : null}
      {p.icon && !p.who ? <Icon name={p.icon} size="sm" color={p.ink ?? 'text-muted'} /> : null}
      {parts.map((part, i) => (
        <Fragment key={part}>
          {i > 0 ? <Sep /> : null}
          <Text
            variant="caption"
            weight={i === 0 ? 'medium' : undefined}
            color={i === 0 ? 'text-body' : 'text-muted'}
          >
            {part}
          </Text>
        </Fragment>
      ))}
      {p.time ? (
        <>
          <Sep />
          <Figure tone="muted" size="sm">
            {p.time}
          </Figure>
        </>
      ) : null}
    </View>
  );
}

export interface ReplyingProps {
  who: FacePerson;
  /** "Sam is replying". */
  label: string;
  /** On a phone: an `us` bubble of dots by their face, the words under it. */
  chat: boolean;
  ring: FaceGround;
}

/** Someone on the team is writing back: three `live` dots and the words, by their face. */
export function Replying(p: ReplyingProps) {
  const words = (
    <Text variant="caption" weight="semibold" color="success-ink">
      {p.label}
    </Text>
  );
  if (!p.chat) {
    return (
      <View style={styles.line(false)}>
        <Face {...p.who} size={24} presence ring={p.ring} />
        <LiveDots />
        {words}
      </View>
    );
  }
  return (
    <View style={styles.ours}>
      <View style={styles.line(false)}>
        <View style={styles.typing}>
          {[0.45, 0.7, 1].map((opacity) => (
            <View key={opacity} style={styles.dot(opacity)} />
          ))}
        </View>
        <Face {...p.who} size={24} presence ring={p.ring} />
      </View>
      {words}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: (center: boolean) => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: center ? 'center' : 'flex-start',
    columnGap: theme.space['space-2'],
    rowGap: theme.space['space-1'],
  }),
  ours: { alignItems: 'flex-end', gap: theme.space['space-1'] },
  /** In an `us` bubble the dots take `on-us`, as its words would. */
  dot: (opacity: number) => ({
    width: 6,
    height: 6,
    opacity,
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.color['on-us'],
  }),
  typing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
    justifyContent: 'center',
    height: 36,
    paddingHorizontal: theme.space['space-4'],
    borderRadius: reachRadius(theme, 'radius-bubble'),
    borderBottomEndRadius: theme.radius['radius-sm'],
    backgroundColor: theme.tokens.us,
  },
}));

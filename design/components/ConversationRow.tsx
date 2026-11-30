import { focusRing, Icon, type IconName, Text, useTheme } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Bottom, Fit } from '../row/Lines.tsx';
import { Face, type FacePerson, type FaceSize } from './Face.tsx';

export type Channel = 'email' | 'text' | 'voicemail';

export const CHANNEL_ICON: Record<Channel, IconName> = {
  email: 'mail',
  text: 'message-square-text',
  voicemail: 'mic',
};

/** The glyph before a lead: a mention's `@`, a reminder's `bell`, a teammate's `users`, a time's `clock`. */
export type LeadGlyph = IconName | '@';

export interface ConversationRowProps {
  /** Who it is with: their name, and the hue, initials or photo of their face. */
  name: string;
  hue?: number;
  initials?: string;
  photo?: string;
  /**
   * What they are to the business ("Investor"), quiet: beside the name, or on a computer, where the
   * subject sits beside the name, at the start of line two. Short of room it leaves before the name
   * is cut.
   */
  kind?: string;
  /** An email's subject: beside the name on a computer, line two on a phone (with no lead). */
  subject?: string;
  /** The latest message, one line, cut with an ellipsis. On a phone, only when there is no subject. */
  snippet: string;
  /**
   * The app's own words, why it is here ("Sam mentioned you:", "No reply since Monday."): quiet,
   * after their glyph, and never cut while they fit; the words after them are, and leave when only
   * a letter or two would show.
   */
  lead?: string;
  leadGlyph?: LeadGlyph;
  /** `risk`: the lead's glyph and words in the red ink, for what has waited too long (Home's brief). */
  leadTone?: 'risk';
  /** When, already formatted with `Intl`. */
  time: string;
  /** Who on the team holds it: their face at the end. Left out, nobody does. */
  holder?: FacePerson;
  /** Someone on the team is writing back ("Sam is replying"): it takes line two's words' place. */
  replying?: string;
  /** A small glyph by the time, when it isn't an email. */
  channel?: Channel;
  /** Not yet read: a yellow dot at the start edge and a bolder name. */
  unread?: boolean;
  /** The one open beside the list. */
  selected?: boolean;
  /** A hairline above it, from the text's start: every row but the first, and not after the chosen one. */
  divider?: boolean;
  /** `desk` (a computer, 58 px) or `phone` (72 px, a larger face, body text). */
  density?: 'desk' | 'phone';
  /** The list's checkbox stands in the face's place (`SelectableList`): the face gives way. */
  faceHidden?: boolean;
  onPress?: () => void;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** One conversation in the inbox: a face, who and what, why it is here, when, and who holds it. */
export function ConversationRow(p: ConversationRowProps) {
  const desk = (p.density ?? 'desk') === 'desk';
  const selected = Boolean(p.selected);
  const face = FACE[desk ? 'desk' : 'phone'];
  const body = (
    <>
      {p.divider && !selected ? <View style={styles.hairline(desk)} /> : null}
      {p.unread ? (
        <View style={styles.lane(desk)}>
          <View style={styles.unread} />
        </View>
      ) : null}
      {p.faceHidden ? (
        <View style={styles.face(face)} />
      ) : (
        <Face name={p.name} hue={p.hue} initials={p.initials} photo={p.photo} size={face} />
      )}
      <View style={styles.main}>
        <Top {...p} desk={desk} />
        <Bottom {...p} desk={desk} />
      </View>
    </>
  );
  // With no `onPress` the row is plain content: a list that owns the tap (SelectableList) wraps it
  // in its one control, so a row never nests a button inside a button.
  if (!p.onPress) return <View style={styles.row(desk, selected, false, false)}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={[
        p.name,
        p.kind,
        p.subject,
        p.replying ?? p.lead,
        p.replying ? '' : p.snippet,
        p.time,
        p.holder?.name,
      ]
        .filter(Boolean)
        .join('. ')}
      onPress={p.onPress}
      style={(s: PressState) => [
        styles.row(desk, selected, s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {body}
    </Pressable>
  );
}

/**
 * How wide a row's face lane is: its padding on both sides of the face, so a list can draw its
 * checkbox centered where the face is (SelectableList's `checks="face"`).
 */
export function useFaceLane(density: 'desk' | 'phone'): number {
  const theme = useTheme();
  return 2 * theme.space[density === 'desk' ? 'space-3' : 'space-4'] + FACE[density];
}

export type LineProps = ConversationRowProps & { desk: boolean };

/**
 * Line one: the name and their kind (the kind leaves first when room is short, LIVE-05), the
 * subject beside the name on a computer, and the time.
 */
function Top({ desk, name, kind, subject, unread, channel, time }: LineProps) {
  const beside = Boolean(subject && desk);
  return (
    <View style={styles.line}>
      <View style={[styles.name(beside), styles.who]}>
        <View style={styles.whole}>
          <Text
            variant={desk ? 'label' : 'body'}
            weight={unread ? 'bold' : desk ? 'medium' : 'semibold'}
            color="text-strong"
            numberOfLines={1}
          >
            {name}
          </Text>
        </View>
        {kind && !beside ? (
          <Fit min="kind">
            <Text variant="caption" color="text-muted" numberOfLines={1}>
              {kind}
            </Text>
          </Fit>
        ) : null}
      </View>
      {beside ? (
        <View style={styles.fill}>
          <Text
            variant="label"
            weight={unread ? 'medium' : 'regular'}
            color={unread ? 'text-strong' : 'text-body'}
            numberOfLines={1}
          >
            {subject}
          </Text>
        </View>
      ) : null}
      {channel ? <Icon name={CHANNEL_ICON[channel]} size="sm" color="text-subtle" /> : null}
      <Text variant="caption" color="text-muted" tabular>
        {time}
      </Text>
    </View>
  );
}

/** A row's height on a computer and on a phone, and its face beside the words (DESIGN.md, ConversationRow). */
const ROW = { desk: 58, phone: 72 } as const;
const FACE: Record<'desk' | 'phone', FaceSize> = { desk: 32, phone: 40 };
/** The unread dot's yellow, inside its ring. */
const DOT = 6;

const styles = StyleSheet.create((theme) => ({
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
  /** The face's place, kept while the list's checkbox stands in it. */
  face: (size: number) => ({ width: size, height: size }),
  /** From where the text starts to the row's end padding. */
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
  /** The start padding, holding the unread dot in its middle. */
  lane: (desk: boolean) => ({
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    width: theme.space[desk ? 'space-3' : 'space-4'],
    alignItems: 'center',
    justifyContent: 'center',
  }),
  /** Yellow with a 1 px `brand-pressed` ring, so it holds its edge on a chosen row too (SYS-20). */
  unread: {
    width: DOT + 2 * theme.border['border-width-hairline'],
    height: DOT + 2 * theme.border['border-width-hairline'],
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['brand-pressed'],
    backgroundColor: theme.color['brand-solid'],
  },
  main: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** Beside a subject the name takes at most about half the line. */
  name: (beside: boolean) =>
    beside ? { flexShrink: 1, maxWidth: '48%' } : { flex: 1, minWidth: 0 },
  fill: { flex: 1, minWidth: 0 },
  /** The name keeps its width while their kind gives way; alone and too long, it is cut. */
  whole: { flexShrink: 0, maxWidth: '100%' },
  who: { flexDirection: 'row', alignItems: 'baseline', gap: theme.space['space-2'] },
  shrink: { flexShrink: 1, minWidth: 0 },
}));

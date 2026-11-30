// A message on a phone: theirs at the start on the panel, ours at the end on `us`.
import type { ColorToken, ProductColorToken } from '@buffcore/tokens';
import { Icon, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { CHANNEL_ICON } from '../components/ConversationRow.tsx';
import { Face, type FacePerson } from '../components/Face.tsx';
import { Figure } from '../components/Figure.tsx';
import { Sep } from '../parts/Sep.tsx';
import { reachRadius, reachShadow } from '../reach-tokens.ts';
import type { MessageBubbleProps } from './types.ts';

/** The sender's 24 px face beside the last bubble of a group; a blank of its width beside the rest. */
function Beside({ who, show }: { who?: FacePerson; show: boolean }) {
  if (!who) return null;
  return show ? <Face {...who} size={24} ring="surface-canvas" /> : <View style={styles.blank} />;
}

/**
 * A mail laid out as a page (pictures, headings, links: a newsletter): the full width, never a
 * bubble. A card on the panel whoever sent it, so its parts keep their ink, led by the sender's
 * face and name; what sits over it (the pictures that wait) is one line above the card. Plain mail
 * with files or history stays a bubble, with them `under` it.
 */
function Wide(p: MessageBubbleProps) {
  return (
    <View style={styles.wide}>
      {p.above}
      <View style={styles.card}>
        {p.who ? (
          <View style={styles.head}>
            <Face {...p.who} size={20} />
            <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
              {p.who.name}
            </Text>
          </View>
        ) : null}
        {p.subject ? (
          <Text variant="label" weight="bold" color="text-strong">
            {p.subject}
          </Text>
        ) : null}
        {p.content}
      </View>
    </View>
  );
}

/** A voicemail's head, always theirs: on the panel, in the quiet ink. */
function Heard(p: MessageBubbleProps) {
  return (
    <View style={styles.head}>
      <Icon name={CHANNEL_ICON.voicemail} size="sm" color="text-muted" />
      <Text variant="caption" color="text-muted">
        {p.channelLabel}
      </Text>
      {p.line ? <Sep /> : null}
      {p.line ? (
        <Text variant="caption" color="text-muted">
          {p.line}
        </Text>
      ) : null}
      {p.duration ? <Sep /> : null}
      {p.duration ? (
        <Figure tone="muted" size="sm">
          {p.duration}
        </Figure>
      ) : null}
    </View>
  );
}

/** What a bubble can't say itself, a caption under it on its own side: "Sent by Sam as Maya". */
function Said({ out, words }: { out: boolean; words?: string }) {
  if (!words) return null;
  return (
    <View style={styles.said(out)}>
      <Text variant="caption" color="text-muted">
        {words}
      </Text>
    </View>
  );
}

/** What a plain mail carries under its bubble (its history, its files), past the face's width. */
function Under({ out, children }: { out: boolean; children?: ReactNode }) {
  if (!children) return null;
  return <View style={styles.under(out)}>{children}</View>;
}

/** One bubble, radius 18, with a tail on the last of a group. */
export function Bubble(p: MessageBubbleProps) {
  if (p.content) return <Wide {...p} />;
  const out = p.direction === 'out';
  const last = p.last ?? true;
  // Text on `us` takes `on-us`, Reach's own color, by name.
  const ink: ColorToken | ProductColorToken = out ? 'on-us' : 'text-body';
  const strong: ColorToken | ProductColorToken = out ? ink : 'text-strong';
  const heard = p.channel === 'voicemail' && p.channelLabel;
  return (
    <View style={styles.group}>
      <View style={styles.row(out)}>
        {out ? null : <Beside who={p.who} show={last} />}
        <View style={styles.bubble(out, last)}>
          {heard ? <Heard {...p} /> : null}
          {p.subject ? (
            <Text variant="label" weight="bold" color={strong}>
              {p.subject}
            </Text>
          ) : null}
          {p.summary ? (
            <Text variant="body" weight="semibold" color={strong}>
              {p.summary}
            </Text>
          ) : null}
          <Text variant="body" color={ink}>
            {p.body}
          </Text>
        </View>
        {out ? <Beside who={p.who} show={last} /> : null}
      </View>
      <Under out={out}>{p.under}</Under>
      <Said out={out} words={p.said} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  group: { gap: theme.space['space-1'] },
  /** Under the bubble, past the face's width (24 px and the gap). */
  said: (out: boolean) => ({
    alignItems: out ? 'flex-end' : 'flex-start',
    paddingStart: out ? 0 : theme.space['space-8'],
    paddingEnd: out ? theme.space['space-8'] : 0,
  }),
  /** The bubble's own column: from the face's width on its side to the gap on the other. */
  under: (out: boolean) => ({
    paddingStart: theme.space[out ? 'space-12' : 'space-8'],
    paddingEnd: theme.space[out ? 'space-8' : 'space-10'],
  }),
  row: (out: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: out ? 'flex-end' : 'flex-start',
    gap: theme.space['space-2'],
    paddingStart: out ? theme.space['space-12'] : 0,
    paddingEnd: out ? 0 : theme.space['space-10'],
  }),
  blank: { width: 24 },
  bubble: (out: boolean, last: boolean) => ({
    flexShrink: 1,
    minWidth: 0,
    gap: theme.space['space-1'],
    paddingVertical: theme.space['space-2'],
    paddingHorizontal: theme.space['space-3'],
    borderRadius: reachRadius(theme, 'radius-bubble'),
    borderBottomStartRadius:
      !out && last ? theme.radius['radius-sm'] : reachRadius(theme, 'radius-bubble'),
    borderBottomEndRadius:
      out && last ? theme.radius['radius-sm'] : reachRadius(theme, 'radius-bubble'),
    backgroundColor: out ? theme.tokens.us : theme.color['surface-panel'],
    boxShadow: out ? 'none' : reachShadow(theme, 'shadow-raised'),
  }),
  wide: { gap: theme.space['space-1'] },
  card: {
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-3'],
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: reachShadow(theme, 'shadow-raised'),
  },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-1'],
  },
}));

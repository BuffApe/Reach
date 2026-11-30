// A message on a computer: an open mail block, or an older one folded to one line.
import { focusRing, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../components/Face.tsx';
import { Figure } from '../components/Figure.tsx';
import { Sep } from '../parts/Sep.tsx';
import { reachRadius } from '../reach-tokens.ts';
import type { MessageBubbleProps } from './types.ts';

/** The face's width: the body starts where the name does. */
const FACE = 32;

/**
 * An open mail block: a 32 px face, the name, "to maya@" and the time (and, on the newest, its
 * quiet tools: Reply all and Forward), then the words.
 */
export function Mail(p: MessageBubbleProps) {
  // Who it went to; for a text or a voicemail, the channel and the line it came on.
  const meta = [p.to, p.channel !== 'email' || !p.who ? p.channelLabel : undefined, p.line].filter(
    (part): part is string => Boolean(part),
  );
  return (
    <View style={styles.mail}>
      <View style={styles.head}>
        {p.who ? <Face {...p.who} size={FACE} /> : null}
        <View style={styles.grow}>
          {p.who ? (
            <Text variant="body-sm" weight="bold" color="text-strong" numberOfLines={1}>
              {p.who.name}
            </Text>
          ) : null}
          <View style={styles.meta}>
            {meta.map((part, i) => (
              <Fragment key={part}>
                {i > 0 ? <Sep /> : null}
                <Text variant="caption" color="text-muted">
                  {part}
                </Text>
              </Fragment>
            ))}
            {p.duration && meta.length > 0 ? <Sep /> : null}
            {p.duration ? (
              <Figure tone="muted" size="sm">
                {p.duration}
              </Figure>
            ) : null}
          </View>
        </View>
        <Figure tone="muted" size="sm">
          {p.time}
        </Figure>
        {p.tools ? <View style={styles.tools}>{p.tools}</View> : null}
      </View>
      <View style={styles.row}>
        {p.who ? <View style={styles.indent} /> : null}
        <View style={styles.body}>
          {p.subject ? (
            <Text variant="label" weight="bold" color="text-strong">
              {p.subject}
            </Text>
          ) : null}
          {p.summary ? (
            <Text variant="body-sm" weight="semibold" color="text-strong">
              {p.summary}
            </Text>
          ) : null}
          {p.content ?? <Text variant="body-sm">{p.body}</Text>}
        </View>
      </View>
    </View>
  );
}

/** An older message as one line on a well: a 24 px face, the name, its first words and when. */
export function Folded(p: MessageBubbleProps) {
  const peek = (p.subject ?? p.body).replace(/\s*\n+\s*/g, ' ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[p.who?.name, peek, p.time].filter(Boolean).join('. ')}
      disabled={!p.onPress}
      onPress={p.onPress}
      style={(s: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        styles.folded(Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {p.who ? <Face {...p.who} size={24} ring="surface-sunken" /> : null}
      {p.who ? (
        <View style={styles.name}>
          <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
            {p.who.name}
          </Text>
        </View>
      ) : null}
      <View style={styles.grow}>
        <Text variant="label" color="text-muted" numberOfLines={1}>
          {peek}
        </Text>
      </View>
      <Figure tone="muted" size="sm">
        {p.time}
      </Figure>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  mail: { gap: theme.space['space-2'] },
  head: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-1'],
  },
  row: { flexDirection: 'row', gap: theme.space['space-3'] },
  /** The newest block's quiet tools after its time (look C's ↶): their taps overhang the head. */
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: -theme.space['space-2'],
    marginStart: -theme.space['space-2'],
  },
  indent: { width: FACE },
  body: { flex: 1, minWidth: 0, maxWidth: 640, gap: theme.space['space-2'] },
  name: { flexShrink: 0, maxWidth: '40%' },
  folded: (hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-3'],
    borderRadius: reachRadius(theme, 'radius-card'),
    backgroundColor: theme.color[hovered ? 'surface-hover' : 'surface-sunken'],
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

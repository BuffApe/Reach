// The quiet lines around a mail: a sender who couldn't be confirmed, pictures that wait, the
// history a reply repeats, and a mail too big to show whole. Each a glyph and words, never a box.
import { Button, focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { MailBodyProps } from './types.ts';

/** A glyph, its words and the actions that answer them. */
function Line(p: { icon: IconName; warn?: boolean; children: ReactNode; actions?: ReactNode }) {
  return (
    <View style={styles.line}>
      <View style={styles.said}>
        <Icon name={p.icon} size="sm" color={p.warn ? 'attention-ink' : 'text-muted'} />
        <View style={styles.grow}>{p.children}</View>
      </View>
      {p.actions ? <View style={styles.actions}>{p.actions}</View> : null}
    </View>
  );
}

/** "We couldn't confirm this came from paypal.example", above the message. */
export function Unconfirmed({ words }: { words: string }) {
  return (
    <Line icon="triangle-alert" warn>
      <Text variant="label" weight="semibold" color="text-strong">
        {words}
      </Text>
    </Line>
  );
}

/** Pictures wait: why, then "Show images" and "Always show from this sender"; offline, only why. */
export function ImagesLine(p: MailBodyProps) {
  const w = p.words;
  if (p.images === 'offline') {
    return (
      <Line icon="image">
        <Text variant="caption" color="text-body">
          {w.imagesOffline}
        </Text>
      </Line>
    );
  }
  return (
    <Line
      icon="image"
      actions={
        <>
          <Button size="sm" variant="secondary" onPress={p.onShowImages}>
            {w.showImages}
          </Button>
          <Button size="sm" variant="ghost" onPress={p.onAlwaysShow}>
            {w.alwaysShow}
          </Button>
        </>
      }
    >
      <Text variant="caption" color="text-body">
        {w.imagesWaiting}
      </Text>
    </Line>
  );
}

/**
 * A phone's pictures line, above the mail's card: a glyph, the short words and the two quiet
 * answers, on one line where they fit (the answers wrap under the words where they don't); offline,
 * only why.
 */
export function ImagesNote(p: MailBodyProps) {
  const w = p.words;
  const offline = p.images === 'offline';
  return (
    <View style={styles.note}>
      <View style={styles.noteSaid}>
        <Icon name="image" size="sm" color="text-muted" />
        <View style={styles.shrink}>
          <Text variant="caption" color="text-body">
            {offline ? w.imagesOffline : (w.imagesShort ?? w.imagesWaiting)}
          </Text>
        </View>
      </View>
      {offline ? null : (
        <View style={styles.actions}>
          <Button size="sm" variant="ghost" onPress={p.onShowImages}>
            {w.showImages}
          </Button>
          <Button size="sm" variant="ghost" onPress={p.onAlwaysShow}>
            {w.alwaysShort ?? w.alwaysShow}
          </Button>
        </View>
      )}
    </View>
  );
}

/** The history a reply repeats: one line, "Show earlier", and the words once open. */
export function Quoted(p: MailBodyProps & { quoted: string }) {
  return (
    <View style={styles.quoted}>
      <View style={styles.start}>
        <Button
          size="sm"
          variant="ghost"
          icon={p.quotedOpen ? 'chevron-up' : 'chevron-down'}
          onPress={p.onQuoted}
        >
          {p.quotedOpen ? p.words.hideEarlier : p.words.earlier}
        </Button>
      </View>
      {p.quotedOpen ? (
        <View style={styles.history}>
          <Text variant={p.size ?? 'body-sm'} color="text-muted">
            {p.quoted}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Under a plain mail's bubble on a phone: the history as a caption that opens it ("Show earlier"),
 * on the bubble's side, and the words once open.
 */
export function QuotedCaption(p: MailBodyProps & { quoted: string; end?: boolean }) {
  return (
    <View style={styles.quoted}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: Boolean(p.quotedOpen) }}
        onPress={p.onQuoted}
        style={(s: { pressed: boolean; focused?: boolean }) => [
          styles.caption(Boolean(p.end)),
          styles.focus(s.focused),
        ]}
      >
        <Icon name={p.quotedOpen ? 'chevron-up' : 'chevron-down'} size="sm" color="text-muted" />
        <Text variant="caption" weight="medium" color="text-muted">
          {p.quotedOpen ? p.words.hideEarlier : p.words.earlier}
        </Text>
      </Pressable>
      {p.quotedOpen ? (
        <View style={styles.history}>
          <Text variant={p.size ?? 'body-sm'} color="text-muted">
            {p.quoted}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Too big to show whole: said plainly, and the way to see the rest. */
export function Clipped(p: MailBodyProps) {
  return (
    <Line
      icon="file-text"
      actions={
        <Button size="sm" variant="secondary" onPress={p.onWhole}>
          {p.words.whole}
        </Button>
      }
    >
      <Text variant="caption" color="text-body">
        {p.words.clipped}
      </Text>
    </Line>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  said: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 220,
    minWidth: 0,
  },
  grow: { flex: 1, minWidth: 0 },
  /** One line where it fits: the words at their width, the answers after them or under them. */
  note: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-1'],
    paddingStart: theme.space['space-1'],
  },
  noteSaid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    flexShrink: 1,
    minWidth: 0,
  },
  shrink: { flexShrink: 1, minWidth: 0 },
  /** Its buttons wrap inside the mail, never past its edge. */
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexShrink: 1,
    maxWidth: '100%',
    gap: theme.space['space-1'],
  },
  quoted: { gap: theme.space['space-2'] },
  start: { alignItems: 'flex-start' },
  /** A caption on the bubble's side: its box is the 44 px tap, overhanging the lines around it. */
  caption: (end: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    alignSelf: end ? ('flex-end' as const) : ('flex-start' as const),
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
    marginVertical: -theme.space['space-2'],
    paddingHorizontal: theme.space['space-1'],
    borderRadius: theme.radius['radius-control'],
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** The repeated history, set off by a hairline at the start edge. */
  history: {
    paddingStart: theme.space['space-3'],
    borderStartWidth: theme.border['border-width-selected'],
    borderStartColor: theme.color['border-default'],
  },
}));

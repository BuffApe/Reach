import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { useSize } from './size.tsx';

/** What a reply was taken as (C-023): an unsubscribe or a stop, honored at once, or a conversation. */
export type ReplyKind = 'unsubscribe' | 'stop' | 'conversation';

export interface ResultsReply {
  id: string;
  name: string;
  hue?: number;
  kind: ReplyKind;
  /** What they wrote, the first line: their words, not the app's. */
  words: string;
  /** When it came, formatted with `Intl` by the route. */
  time: string;
}

/** Each kind as a glyph and a word: honored at once, or a conversation it opens. */
const LOOK: Record<ReplyKind, { icon: IconName; ink: ColorToken }> = {
  unsubscribe: { icon: 'circle-check', ink: 'success-ink' },
  stop: { icon: 'circle-check', ink: 'success-ink' },
  conversation: { icon: 'message-square-text', ink: 'text-muted' },
};

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

function Body({ r, desk }: { r: ResultsReply; desk: boolean }) {
  const t = useT();
  return (
    <>
      <Face name={r.name} hue={r.hue} size={desk ? 32 : 40} />
      <View style={styles.main}>
        <View style={styles.top}>
          <View style={styles.grow}>
            <Text variant={desk ? 'label' : 'body'} weight="semibold" numberOfLines={1}>
              {r.name}
            </Text>
          </View>
          <View style={styles.time}>
            <Figure tone="muted" size="sm">
              {r.time}
            </Figure>
          </View>
        </View>
        <Text variant="body-sm" color="text-body" numberOfLines={1}>
          {t('app.replies.words', { words: r.words })}
        </Text>
        <View style={styles.kind}>
          <Icon name={LOOK[r.kind].icon} size="sm" color={LOOK[r.kind].ink} />
          <Text variant="caption" weight="medium" color="text-muted">
            {t(`app.replies.kind.${r.kind}`)}
          </Text>
        </View>
      </View>
      {/* One chevron slot on every row, so the times line up whether a row opens or not. */}
      <View style={styles.chevron}>
        {r.kind === 'conversation' ? (
          <Icon name="chevron-right" size="sm" color="text-muted" />
        ) : null}
      </View>
    </>
  );
}

/**
 * The replies to an update (C-023), each with what it was taken as: an unsubscribe or a stop,
 * already honored, or a reply that became a conversation in the inbox, which opens.
 */
export function ResultsReplies(p: {
  replies: readonly ResultsReply[];
  onReply: (id: string) => void;
}) {
  const t = useT();
  const desk = useSize() !== 'phone';
  return (
    <Card title={t('app.replies.title')} meta={t('app.replies.meta')} flush>
      <View style={styles.rows}>
        {p.replies.map((r, i) =>
          r.kind === 'conversation' ? (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              onPress={() => p.onReply(r.id)}
              style={(s: PressState) => [
                styles.row(desk, i > 0, s.pressed, Boolean(s.hovered)),
                styles.focus(s.focused),
              ]}
            >
              <Body r={r} desk={desk} />
            </Pressable>
          ) : (
            <View key={r.id} style={styles.row(desk, i > 0, false, false)}>
              <Body r={r} desk={desk} />
            </View>
          ),
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  rows: { marginTop: -theme.space['space-2'], paddingBottom: theme.space['space-2'] },
  row: (desk: boolean, divider: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: desk ? 58 : 72,
    paddingVertical: theme.space['space-3'],
    paddingHorizontal: theme.space['space-4'],
    borderTopWidth: divider ? theme.border['border-width-hairline'] : 0,
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  main: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  top: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** The name gives way first: the time keeps its width. */
  grow: { flex: 1, flexShrink: 1, minWidth: 0 },
  time: { flexShrink: 0 },
  chevron: { width: theme.size['icon-sm'], alignItems: 'center' },
  kind: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));

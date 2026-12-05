import { useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ConsentWord } from './AgreedTo.tsx';
import type { PanelAgreed, PanelRecent } from './inbox-types.ts';
import type { RecentRow } from './PersonRecent.tsx';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** A part's quiet head, as the panel's About is drawn. */
function Head({ children }: { children: ReactNode }) {
  return (
    <Text variant="caption" weight="semibold" color="text-muted">
      {children}
    </Text>
  );
}

/** A Recent row's glyph, its words, and when: "· open now" on the open one, "· from your product" on a send. */
function RowWords({ r }: { r: RecentRow }) {
  const t = useT();
  const when = r.open
    ? t('app.thread.person.openNow', { when: r.when })
    : r.product
      ? t('app.thread.person.recentProduct', { when: r.when })
      : r.when;
  return (
    <>
      <Icon name={r.product ? 'sprout' : 'mail'} size="sm" color="text-muted" />
      <View style={styles.fill}>
        <Text variant="label" color="text-strong" numberOfLines={1}>
          {r.words}
        </Text>
        <Text variant="caption" color="text-muted" numberOfLines={1}>
          {when}
        </Text>
      </View>
    </>
  );
}

/**
 * Under About in the person panel (C-145, look C): their newest conversations, each a glyph, its
 * newest words and when, as their page lists them; then "See all 6", which opens their page.
 */
export function PanelRecentPart({ recent }: { recent: PanelRecent }) {
  const t = useT();
  if (recent.rows.length === 0) return null;
  return (
    <View style={styles.section}>
      <Head>{t('app.person.recent')}</Head>
      <View>
        {recent.rows.map((r) =>
          r.open ? (
            // The conversation beside it: marked as look C marks it, and no button to open it again.
            <View key={r.id} style={[styles.row(false, false), styles.open]}>
              <RowWords r={r} />
            </View>
          ) : (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              disabled={!recent.onOpen}
              onPress={() => recent.onOpen?.(r.id)}
              style={(s: PressState) => [
                styles.row(s.pressed, Boolean(s.hovered)),
                styles.focus(s.focused),
              ]}
            >
              <RowWords r={r} />
            </Pressable>
          ),
        )}
      </View>
      {recent.more ? (
        <Pressable
          accessibilityRole="link"
          disabled={!recent.onMore}
          onPress={recent.onMore}
          style={(s: PressState) => [styles.more, styles.focus(s.focused)]}
        >
          <Text variant="label" weight="semibold" color="text-strong">
            {recent.more}
          </Text>
          <Icon name="chevron-right" size="sm" color="text-muted" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** What they agreed to hear about, each a check and the topic, where and when under it (C-145). */
export function PanelAgreedPart({ agreed }: { agreed: readonly PanelAgreed[] }) {
  const t = useT();
  if (agreed.length === 0) return null;
  return (
    <View style={styles.section}>
      <Head>{t('app.person.consent')}</Head>
      {agreed.map((a) => (
        <ConsentWord key={a.key} state={a.state} label={a.label} source={a.source} hang />
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  section: { gap: theme.space['space-2'] },
  fill: { flex: 1, minWidth: 0 },
  /** A 44 px row whose hover reaches 8 px past the words on each side, so they line up with the heads. */
  row: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-1'],
    paddingHorizontal: theme.space['space-2'],
    marginHorizontal: -theme.space['space-2'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  /** The open conversation: the selected fill, as look C's panel marks it. */
  open: { backgroundColor: theme.color['surface-selected'] },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
  },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

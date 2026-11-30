import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../../../../design/components/Face.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';
import { RouteRows } from './ReceiveRoutes.tsx';
import type { SplitProps } from './SplitDelivery.tsx';
import { comingOf, keptOf, useListWords, useMap } from './split-words.ts';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * Before anything changes (C-117): which of the team's addresses keep their inbox at the provider,
 * as rows led by whose it is (a member's face, the glyph for a shared one) with an ink tick at the
 * end; what keeping means in Reach; and look C's map of where each lands, as she ticks. While
 * sending isn't ready, "Show me the steps" is here; else it is the page's primary.
 */
export function SplitKept(p: SplitProps & { sendHere?: boolean; offline?: boolean }) {
  const t = useT();
  const list = useListWords();
  const kept = keptOf(p.addresses);
  const vars = { provider: p.provider };
  return (
    <>
      <View style={styles.head}>
        <Text weight="semibold" color="text-strong">
          {t('app.split.kept', vars)}
        </Text>
        <Text variant="body-sm" color="text-muted">
          {t('app.split.kept.help')}
        </Text>
      </View>
      <View>
        {p.addresses.map((a, i) => (
          <Pressable
            key={a.address}
            role="checkbox"
            aria-checked={a.kept}
            accessibilityLabel={t('app.split.kept.stays', { ...vars, address: a.address })}
            disabled={p.offline}
            onPress={() => p.onKept(a.address, !a.kept)}
            style={(s: PressState) => [
              styles.row(s.pressed, Boolean(s.hovered)),
              styles.focus(s.focused),
            ]}
          >
            {a.face ? (
              <Face size={24} team name={a.face.name} hue={a.face.hue} />
            ) : (
              <View style={styles.glyph}>
                <Icon name="mail" size="sm" color="text-muted" />
              </View>
            )}
            <View style={styles.words(i === 0)}>
              <View style={styles.grow}>
                <Text weight={a.kept ? 'semibold' : 'regular'} color="text-strong">
                  {a.address}
                </Text>
                <Text variant="caption" color="text-muted">
                  {a.owner ?? t('app.split.shared')}
                </Text>
              </View>
              <View style={styles.box(a.kept)}>
                {a.kept ? <Icon name="check" size="sm" color="text-inverse" /> : null}
              </View>
            </View>
          </Pressable>
        ))}
      </View>
      {kept.length ? (
        <Text variant="body-sm" color="text-muted">
          {t('app.split.kept.means', { ...vars, kept: list(kept), count: kept.length })}
        </Text>
      ) : null}
      <RouteRows routes={useMap(p, false)} />
      {p.sendHere ? (
        <View style={styles.start}>
          <Button
            variant="secondary"
            disabled={p.offline || !comingOf(p.addresses).length}
            onPress={p.onStart}
          >
            {t('app.split.start')}
          </Button>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  head: { gap: theme.space['space-1'] },
  row: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** A shared address's glyph in a 24 px face's round, on the well: never a person's face. */
  glyph: {
    width: theme.size['icon-lg'],
    height: theme.size['icon-lg'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.color['surface-sunken'],
  },
  /** The hairline runs from where the words start, as the ways above it do. */
  words: (first: boolean) => ({
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    alignSelf: 'stretch',
    paddingVertical: theme.space['space-1'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  /** An ink box, as DomainWays' radio is ink: never the accent, so the page's primary keeps it. */
  box: (on: boolean) => ({
    width: theme.size['icon-md'],
    height: theme.size['icon-md'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: reachRadius(theme, 'radius-key'),
    borderWidth: theme.border['border-width-selected'],
    borderColor: theme.color[on ? 'text-strong' : 'border-control'],
    backgroundColor: on ? theme.color['text-strong'] : 'transparent',
  }),
  start: { alignItems: 'flex-start' },
}));

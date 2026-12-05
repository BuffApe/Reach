import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Text } from '@buffcore/ui';
import { useRef } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** What the stop rules hold: a reply, and her product's events (C-138). */
export interface StopRulesShown {
  reply: boolean;
  events: readonly string[];
}

/**
 * The stop rules in one line (C-138): "Stops when they reply or pay", "Stops when they reply, pay
 * or do note_created", or "Stops only when they unsubscribe". Paying is Reach's own `order_paid`;
 * any other event is said by her product's name for it.
 */
export function stopsSum(t: T, locale: string, s: StopRulesShown): string {
  const what = [
    ...(s.reply ? [t('app.flows.stops.sum.reply')] : []),
    ...s.events.map((e) =>
      e === 'order_paid'
        ? t('app.flows.stops.sum.pay')
        : t('app.flows.stops.sum.event', { event: e }),
    ),
  ];
  if (what.length === 0) return t('app.flows.stops.sum.none');
  const list = new Intl.ListFormat(locale, { type: 'disjunction' }).format(what);
  return t('app.flows.stops.sum', { what: list });
}

/**
 * Where "Stop when…" sits, and the way there: the line under the start scrolls to it where the
 * platform can (the web). A phone's frame has no way to scroll to a part yet (a BuffCore request).
 */
export function useStopsTarget() {
  const ref = useRef<View>(null);
  const reveal = () => {
    const node = ref.current as unknown as { scrollIntoView?: (o: object) => void } | null;
    node?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  };
  return { ref, reveal };
}

/**
 * The line under what starts it (C-138): the stop rules summed up, and a chevron down to "Stop
 * when…" under the steps, where they change. Drawn at the detail's size, in a 44 px tap.
 */
export function StopsLine({ s, onPress }: { s: StopRulesShown; onPress: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const words = stopsSum(t, locale, s);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${words}. ${t('app.flows.stops')}`}
      onPress={onPress}
      style={(x: { pressed: boolean; focused?: boolean }) => [
        styles.line(x.pressed),
        styles.focus(x.focused),
      ]}
    >
      <View style={styles.words}>
        <Text variant="body-sm" weight="medium" color="text-body">
          {words}
        </Text>
      </View>
      <View style={styles.glyph}>
        <Icon name="chevron-down" size="sm" color="text-muted" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  /**
   * A 44 px tap around a line of detail, overhanging the row's padding so the row stays calm. The
   * words keep the same room over them on two lines as on one, and the chevron ends the last line.
   */
  line: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-end',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
    paddingVertical: (theme.size.target - theme.lineHeight['line-height-body-sm']) / 2,
    marginVertical: -theme.space['space-2'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
  words: { flexShrink: 1, minWidth: 0 },
  /** The chevron centered on the last line of words. */
  glyph: { height: theme.lineHeight['line-height-body-sm'], justifyContent: 'center' },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

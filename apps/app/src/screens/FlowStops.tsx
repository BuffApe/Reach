import { useT } from '@buffcore/i18n/react';
import { Button, IconButton, SettingRow, Switch, Text } from '@buffcore/ui';
import type { ReactNode, Ref } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceChips } from '../../../../design/components/ChoiceRows.tsx';
import { Head } from './PlaybookFold.tsx';

/** When a flow stops for someone before its last step (C-138), on every flow and playbook. */
export interface FlowStopsProps {
  /** Stop for anyone who replies: on by default. */
  reply: boolean;
  /** Her product's events that stop it for the person they are about (`order_paid`). */
  events: readonly string[];
  /** Her product's last events that aren't in the list yet, to add. */
  recent: readonly string[];
  /** The events to add are showing. */
  adding?: boolean;
  onReply: (on: boolean) => void;
  /** Shows her product's last events to add, or puts them away. */
  onAdding: () => void;
  onAdd: (event: string) => void;
  onRemove: (event: string) => void;
}

/** Her product's events that stop it, one row each with its remove, then Add an event. */
function Events({ s }: { s: FlowStopsProps }) {
  const t = useT();
  return (
    <View style={styles.events}>
      {s.events.map((e) => (
        <View key={e} style={styles.event}>
          <View style={styles.grow}>
            <Text weight="medium" color="text-strong">
              {e}
            </Text>
          </View>
          <IconButton
            icon="x"
            label={t('app.flows.stops.remove', { event: e })}
            onPress={() => s.onRemove(e)}
          />
        </View>
      ))}
      <View style={styles.add}>
        <Button variant="ghost" size="sm" icon="plus" onPress={s.onAdding}>
          {t('app.flows.stops.add')}
        </Button>
      </View>
      {s.adding ? (
        s.recent.length > 0 ? (
          // "Add an event" introduces them; their name is read aloud, never drawn.
          <ChoiceChips
            label={t('app.flows.stops.recent')}
            tap="do"
            options={s.recent.map((e) => ({ id: e, label: e }))}
            onSelect={s.onAdd}
          />
        ) : (
          <Text variant="body-sm" color="text-muted">
            {t('app.flows.stops.noneLeft')}
          </Text>
        )
      ) : null}
    </View>
  );
}

/**
 * "Stop when…" (C-138): they reply (a switch, on by default), they do something her product says
 * (each event a row she can remove, and Add an event from her product's last ones), and they
 * unsubscribe, which is always so and drawn as a word, never a switch. While it runs, one line says
 * a change reaches the people in it from their next step. A card on a phone; between hairlines in a
 * desk pane, as the recipe is. `target` is where the line under the start leads.
 */
export function FlowStops({
  s,
  desk = false,
  running = false,
  target,
}: {
  s: FlowStopsProps;
  desk?: boolean;
  running?: boolean;
  target?: Ref<View>;
}) {
  const t = useT();
  const rows: ReactNode = (
    <>
      <SettingRow first label={t('app.flows.stops.reply')} help={t('app.flows.stops.reply.help')}>
        <Switch on={s.reply} label={t('app.flows.stops.reply')} onChange={s.onReply} />
      </SettingRow>
      <SettingRow label={t('app.flows.stops.event')} help={t('app.flows.stops.event.help')} />
      <Events s={s} />
      <SettingRow
        label={t('app.flows.stops.unsubscribe')}
        help={t('app.flows.stops.unsubscribe.help')}
      >
        <Text variant="body-sm" weight="medium" color="text-muted">
          {t('app.flows.stops.always')}
        </Text>
      </SettingRow>
    </>
  );
  return (
    <View ref={target} style={styles.box}>
      <Head desk={desk}>{t('app.flows.stops')}</Head>
      {running ? (
        <Text variant="body-sm" color="text-muted">
          {t('app.flows.stops.running')}
        </Text>
      ) : null}
      {desk ? <View style={styles.flat}>{rows}</View> : <Card>{rows}</Card>}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
  /** Her events sit under their row's words, before the next hairline. */
  events: { gap: theme.space['space-1'], paddingBottom: theme.space['space-2'] },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingStart: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  /** The ghost's word keeps the rows' start edge. */
  add: { flexDirection: 'row', marginStart: -theme.space['space-3'] },
  flat: {
    borderTopWidth: theme.border['border-width-hairline'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
  },
}));

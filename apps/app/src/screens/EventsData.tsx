import { useLocale, useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { CodeWell, Folded } from './CodeWell.tsx';
import type { EventExample, EventProperty, EventStart } from './EventsView.tsx';
import { listOf } from './formats.ts';
import { KeyLine } from './NewKeySheet.tsx';
import { YOUR_KEY } from './send-example.ts';

/**
 * An event to copy (C-135): curl, or `fetch` for her server, in the code well, with her whole key
 * only right after she made it, else `YOUR_KEY`. One line under it says to send it from her server
 * with the key above; the key card's "Make a new key" is the page's one.
 */
export function ExampleCard(p: {
  examples: readonly EventExample[];
  first?: EventExample['id'];
  whole?: boolean;
  /** A phone: the code waits behind "Show the code". */
  folded?: boolean;
  onCopy?: (text: string) => void;
}) {
  const t = useT();
  return (
    <Card title={t('app.events.example')}>
      <Text variant="body-sm" color="text-muted">
        {t('app.events.example.body')}
      </Text>
      <Folded folded={p.folded}>
        <CodeWell
          examples={p.examples}
          first={p.first}
          onCopy={p.onCopy}
          label={t('app.events.example.how')}
          copyLabel={t('app.events.example.copy')}
        />
        <KeyLine
          text={
            p.whole
              ? t('app.events.example.server')
              : t('app.events.example.key', { placeholder: YOUR_KEY })
          }
        />
      </Folded>
    </Card>
  );
}

/**
 * What one event carried, under its row (C-135): each name in a quiet column of its own and its
 * value beside it, as FactRows reads, at the row's caption and small sizes; a link on one line.
 */
export function Properties(p: { properties: readonly EventProperty[] }) {
  return (
    <View style={styles.props}>
      {p.properties.map((x) => (
        <View key={x.name} style={styles.prop}>
          <View style={styles.name}>
            <Text variant="caption" color="text-muted">
              {x.name}
            </Text>
          </View>
          <View style={styles.grow}>
            {/* A link keeps one line, cut at its end, as a value to copy does (DESIGN, type). */}
            <Text variant="body-sm" color="text-body" numberOfLines={x.link ? 1 : undefined}>
              {x.value}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Each event name her product sent and the flows it starts (C-135), as facts: the name, then the
 * flows that are on, or that it starts nothing yet. A row that starts a flow opens it.
 */
export function StartsCard(p: { starts: readonly EventStart[]; onFlow?: (id: string) => void }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <Card title={t('app.events.starts')}>
      <FactRows
        facts={p.starts.map((s) => ({
          id: s.event,
          label: s.event,
          value: s.flows.length > 0 ? listOf(s.flows, locale) : t('app.events.starts.none'),
          onPress: s.flow && p.onFlow ? () => p.onFlow?.(s.flow ?? '') : undefined,
        }))}
      />
      <Text variant="caption" color="text-muted">
        {t('app.events.starts.help')}
      </Text>
    </Card>
  );
}

/** The names' column, as FactRows' labels: a third of the row, between 96 and 160 px. */
const NAME_MIN = 96;
const NAME_MAX = 160;

const styles = StyleSheet.create((theme) => ({
  props: { gap: theme.space['space-1'], paddingTop: theme.space['space-1'] },
  prop: { flexDirection: 'row', alignItems: 'baseline', gap: theme.space['space-3'] },
  name: { width: '30%', minWidth: NAME_MIN, maxWidth: NAME_MAX },
  grow: { flex: 1, minWidth: 0 },
}));

import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import type { EventRow, EventsViewProps } from './EventsView.tsx';
import { CopyWell } from './ForwardStep.tsx';

/**
 * Her product's key (START-18): its end and the day it was made, or, right after it is made, the
 * whole key once in a well to copy. "Make a new key" asks first, since the old one stops at once.
 */
export function KeyCard(p: EventsViewProps) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  return (
    <Card
      title={t('app.events.key')}
      meta={p.newKey ? undefined : t('app.events.newKey')}
      onMeta={p.offline ? undefined : () => setAsking(true)}
    >
      {p.newKey ? (
        <>
          <CopyWell text={p.newKey} label={t('app.events.copyKey')} small onCopy={p.onCopy} />
          <Text variant="body-sm" color="text-muted">
            {t('app.events.made.body')}
          </Text>
        </>
      ) : (
        <Text color="text-body">{p.keyText}</Text>
      )}
      <Sheet
        open={asking}
        title={t('app.events.newKey.title')}
        onClose={() => setAsking(false)}
        closeLabel={t('app.events.newKey.cancel')}
        footer={
          <>
            <Button variant="ghost" size="lg" onPress={() => setAsking(false)}>
              {t('app.events.newKey.cancel')}
            </Button>
            <Button
              variant="danger"
              size="lg"
              onPress={() => {
                setAsking(false);
                p.onNewKey?.();
              }}
            >
              {t('app.events.newKey')}
            </Button>
          </>
        }
      >
        <Text>{t('app.events.newKey.body')}</Text>
      </Sheet>
    </Card>
  );
}

/** Where her product sends its events, to hand to whoever builds it, and what a sign-up must say. */
export function WhereCard(p: EventsViewProps) {
  const t = useT();
  return (
    <Card title={t('app.events.where')}>
      <Text variant="body-sm" color="text-muted">
        {t('app.events.whereBody')}
      </Text>
      <CopyWell text={p.ingest} label={t('app.events.copyWhere')} small onCopy={p.onCopy} />
      <Text variant="body-sm" color="text-muted">
        {t('app.events.consent')}
      </Text>
    </Card>
  );
}

/** The last events, as rows in one card: what happened in words, who and what they said, when. */
export function EventRows(p: { events: readonly EventRow[] }) {
  const t = useT();
  return (
    <Card title={t('app.events.last')}>
      {p.events.length === 0 ? (
        <Text color="text-muted">{t('app.events.waiting')}</Text>
      ) : (
        p.events.map((e, i) => (
          <View key={e.id} style={styles.row(i === 0)}>
            <View style={styles.grow}>
              <Text weight="semibold" color="text-strong">
                {e.name}
              </Text>
              <Text variant="body-sm" color="text-muted">
                {e.detail}
              </Text>
            </View>
            <Figure tone="muted" size="sm">
              {e.time}
            </Figure>
          </View>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** Hairlines between the rows, as the comp's lists have. */
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.space['space-3'],
    paddingTop: first ? 0 : theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
}));

import { useT } from '@buffcore/i18n/react';
import { Banner, Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ChoiceNav } from '../../../../design/components/ChoiceNav.tsx';
import { FailedToast } from './failed.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface TopicRow {
  id: string;
  /** "Newsletter", or the name she gave it. */
  label: string;
  /** How many agreed, formatted with `Intl` by the route. */
  agreed: string;
  /** Nobody has answered about it yet: it says so in place of a count. */
  none?: boolean;
}

export interface TopicsViewProps {
  rows: readonly TopicRow[];
  /** The name of a topic she just removed: it can be brought back. */
  removed?: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onAdd: () => void;
  onOpen: (id: string) => void;
  /** Opens the unsubscribe page her people see. */
  onPublic?: () => void;
  onRestore?: () => void;
  /** A Watcher reads (C-125): no Add a topic, and no Undo. */
  readOnly?: boolean;
  /** Undo that didn't go through, in one toast over the list as it was. */
  failed?: string;
  onFailedDismiss?: () => void;
  /** The most emails one person gets in a week, in words, and where to change it. */
  limit?: string;
  onLimits?: () => void;
}

/**
 * Topics (C-059): what people can agree to hear about and how many agreed, in one white card of rows
 * (PEOPLE-17): the name, "287 agreed" under it, and a chevron; where the counts come from is said
 * once, under the card. Then the most emails one person gets, and the page her people see.
 */
export function TopicsView(p: TopicsViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.topics.title')}
      intro={t('app.topics.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        p.readOnly ? undefined : (
          <Button size="lg" disabled={p.offline} onPress={p.onAdd}>
            {t('app.topics.add')}
          </Button>
        )
      }
      overlay={<FailedToast message={p.failed} onDismiss={p.onFailedDismiss} />}
    >
      {p.removed ? (
        <Banner
          tone="info"
          icon="info"
          title={t('app.topics.removed', { name: p.removed })}
          action={
            p.readOnly ? undefined : (
              <Button size="sm" variant="secondary" onPress={p.onRestore}>
                {t('app.topics.restore')}
              </Button>
            )
          }
        >
          {t('app.topics.removedBody')}
        </Banner>
      ) : null}
      <View style={styles.list}>
        <ChoiceNav
          label={t('app.topics.title')}
          options={p.rows.map((r) => ({
            id: r.id,
            label: r.label,
            sub: r.none ? t('app.topic.countNone') : t('app.topics.agreed', { agreed: r.agreed }),
          }))}
          onSelect={p.onOpen}
        />
        <Text variant="caption" color="text-muted">
          {t('app.topics.counts')}
        </Text>
      </View>
      {p.onLimits ? (
        <ChoiceNav
          label={t('app.topics.limit')}
          options={[{ id: 'limit', label: t('app.topics.limit'), sub: p.limit, icon: 'clock' }]}
          onSelect={p.onLimits}
        />
      ) : null}
      {p.onPublic ? (
        <View style={styles.start}>
          <Button variant="secondary" onPress={p.onPublic}>
            {t('app.topics.public')}
          </Button>
        </View>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The card and the one caption under it read as one block. */
  list: { gap: theme.space['space-2'] },
  start: { alignItems: 'flex-start' },
}));

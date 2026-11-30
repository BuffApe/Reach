import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ListDetail } from '../../../../design/components/ListDetail.tsx';
import { LoadState } from './LoadState.tsx';
import { NetLine } from './NetBanner.tsx';
import type { Load } from './PageFrame.tsx';
import { useSize } from './size.tsx';

/**
 * People's layout (plan/structure.md): on a phone the list, and a person or the consent screen
 * pushed over it; on a tablet and computer the desk, the list pane with the person's pane beside
 * it, and a quiet hint while nothing is chosen.
 */
export function PeopleSection({ list, detail }: { list: ReactNode; detail?: ReactNode }) {
  const t = useT();
  const size = useSize();
  return (
    <ListDetail
      size={size}
      list={list}
      detail={detail}
      hint={t('app.people.pick')}
      hintIcon="users"
    />
  );
}

/** A tablet or computer shows People as the desk: each screen fills its white pane. */
export const useDesk = () => useSize() !== 'phone';

/**
 * A screen inside one of the desk's panes: its fixed head, then what scrolls, on the pane itself
 * (never a page painted inside it). While it loads or after it failed, it says so, as a page does.
 */
export function PaneBody(p: {
  head?: ReactNode;
  /** The person's pane is padded 24 px; the list runs its rows edge to edge. */
  padded?: boolean;
  /** Names the screen while it loads or failed, when its head doesn't. */
  title?: string;
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
  children: ReactNode;
}) {
  const load = p.load ?? 'ready';
  return (
    <View style={styles.fill}>
      {p.head}
      <ScrollView style={styles.fill} contentContainerStyle={styles.body(Boolean(p.padded))}>
        {p.offline ? (
          <View style={styles.state(Boolean(p.padded))}>
            <NetLine offline />
          </View>
        ) : null}
        {load === 'ready' ? (
          p.children
        ) : (
          <View style={styles.state(Boolean(p.padded))}>
            {p.title ? (
              <Text variant="body-lg" weight="semibold" color="text-strong">
                {p.title}
              </Text>
            ) : null}
            <LoadState load={load} onRetry={p.onRetry} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/**
 * A part of a person's page: a white `Card` on a phone's canvas, with Card's own head; plain inside
 * the desk's pane, its head at `label` 620 over the pane's 13 px rows. A quiet word may end the
 * head ("2 conversations").
 */
export function Section({
  title,
  meta,
  children,
}: {
  title?: string;
  meta?: string;
  children: ReactNode;
}) {
  if (!useDesk()) {
    return (
      <Card title={title} meta={meta}>
        {children}
      </Card>
    );
  }
  return (
    <View style={styles.section}>
      {title ? (
        <View style={styles.head}>
          <Text variant="label" weight="bold" color="text-strong">
            {title}
          </Text>
          {meta ? (
            <Text variant="caption" weight="medium" color="text-muted">
              {meta}
            </Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  fill: { flex: 1, minWidth: 0 },
  body: (padded: boolean) => ({
    gap: theme.space[padded ? 'space-6' : 'space-3'],
    padding: padded ? theme.space['space-6'] : 0,
    paddingBottom: theme.space[padded ? 'space-6' : 'space-2'],
  }),
  state: (padded: boolean) => ({
    gap: theme.space['space-4'],
    padding: padded ? 0 : theme.space['space-4'],
  }),
  section: { gap: theme.space['space-3'] },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.space['space-3'],
  },
}));

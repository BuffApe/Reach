import { useT } from '@buffcore/i18n/react';
import { IconButton, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { PaneHead } from '../../../../design/components/ListDetail.tsx';
import { MenuRows } from '../../../../design/components/MenuRows.tsx';
import { PlaybookRows, PlaybookTile } from '../../../../design/components/PlaybookTile.tsx';
import type { Load } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';

export type FlowState = 'running' | 'waiting' | 'off';

export interface FlowRow {
  id: string;
  name: string;
  /** The recipe in one line: "Someone joins your list, then Send the Welcome email". */
  recipe: string;
  state: FlowState;
  /** What it did, quiet at the end ("126 sent"); a waiting one says it needs her instead. */
  end?: string;
}

/** The flows as a list: on a phone's page, or in the desk's list pane beside the open flow. */
export interface FlowListProps {
  rows: readonly FlowRow[];
  onOpen: (id: string) => void;
  onNew: () => void;
  /** Her templates, below the list. */
  onTemplates: () => void;
  /** The flow open beside the list on a tablet or a computer: its row is marked. */
  open?: string;
}

const GROUPS: readonly FlowState[] = ['running', 'waiting', 'off'];

/**
 * The flows under each state's heading, each a playbook's row (SEND-05), then Templates as one way
 * in. In a desk pane the rows run plain and the headings are labels, since the pane is the card.
 */
export function FlowList({ p, bare = false }: { p: FlowListProps; bare?: boolean }) {
  const t = useT();
  return (
    <>
      {GROUPS.map((g) => {
        const rows = p.rows.filter((r) => r.state === g);
        return rows.length === 0 ? null : (
          <Fragment key={g}>
            <View style={styles.head(bare)}>
              {bare ? (
                <Text variant="label" weight="bold" color="text-strong">
                  {t(`app.flows.group.${g}`)}
                </Text>
              ) : (
                <Text variant="title">{t(`app.flows.group.${g}`)}</Text>
              )}
            </View>
            <PlaybookRows bare={bare}>
              {rows.map((r, i) => (
                <PlaybookTile
                  key={r.id}
                  first={i === 0}
                  bare={bare}
                  selected={bare && r.id === p.open}
                  icon="list-checks"
                  title={r.name}
                  description={r.recipe}
                  end={r.end}
                  need={r.state === 'waiting' ? t('app.flows.needsYou') : undefined}
                  onPress={() => p.onOpen(r.id)}
                />
              ))}
            </PlaybookRows>
          </Fragment>
        );
      })}
      {bare ? (
        // The pane is the card already: Templates is one more plain row, after a space.
        <View style={styles.own}>
          <PlaybookRows bare>
            <PlaybookTile
              first
              bare
              icon="file-text"
              title={t('app.flows.templates')}
              description={t('app.flows.templatesShort')}
              onPress={p.onTemplates}
            />
          </PlaybookRows>
        </View>
      ) : (
        <MenuRows
          items={[
            {
              id: 'templates',
              icon: 'file-text',
              label: t('app.flows.templates'),
              help: t('app.flows.templatesHelp'),
              onPress: p.onTemplates,
            },
          ]}
        />
      )}
    </>
  );
}

/** The flows in the desk's list pane (a tablet or a computer), with New flow in its head. */
export function FlowsPane({
  p,
  load,
  offline,
  onRetry,
}: {
  p: FlowListProps;
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
}) {
  const t = useT();
  return (
    <PaneBody
      head={
        <PaneHead
          title={t('app.flows.title')}
          tools={
            // One quiet "+" as the inbox's pane has, its words read aloud: the title keeps its room.
            <IconButton
              icon="plus"
              label={t('app.flows.new')}
              size="sm"
              disabled={offline}
              onPress={p.onNew}
            />
          }
        />
      }
      load={load}
      offline={offline}
      onRetry={onRetry}
    >
      <FlowList p={p} bare />
    </PaneBody>
  );
}

const styles = StyleSheet.create((theme) => ({
  // In a pane the headings line up with the rows' own padding.
  head: (bare: boolean) => ({
    paddingHorizontal: bare ? theme.space['space-4'] : 0,
    paddingTop: bare ? theme.space['space-3'] : 0,
  }),
  own: {
    marginTop: theme.space['space-3'],
    paddingTop: theme.space['space-2'],
    paddingBottom: theme.space['space-4'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
}));

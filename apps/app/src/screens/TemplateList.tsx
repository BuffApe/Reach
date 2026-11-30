import { useT } from '@buffcore/i18n/react';
import { IconButton, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { PaneHead } from '../../../../design/components/ListDetail.tsx';
import { PlaybookRows, PlaybookTile } from '../../../../design/components/PlaybookTile.tsx';
import type { Load } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';

export interface TemplateRow {
  id: string;
  name: string;
  /**
   * What it sent and when, and which flows use it, in one meta line ("126 sent · last Nov 18 · used
   * by Receipt for every paid order"); one her product starts says so first (SEND-14).
   */
  last: string;
}

export interface TemplateGroup {
  /** `sales`, `newsletter`, `transactional`, `support` or `updates`. */
  purpose: string;
  rows: readonly TemplateRow[];
}

/** The templates as a list: on a phone's page, or in the desk's list pane beside the open one. */
export interface TemplateListProps {
  groups: readonly TemplateGroup[];
  onOpen: (id: string) => void;
  /** Starts a template of her own. */
  onNew: () => void;
  /** The template open beside the list on a tablet or a computer: its row is marked. */
  open?: string;
}

/**
 * The templates by what they are for: a heading per purpose over its rows in one card, each the
 * name over one meta line (two on a phone). No chip repeats the heading (SEND-14). In a desk pane
 * the rows run plain and the headings are labels.
 */
export function TemplateList({ p, bare = false }: { p: TemplateListProps; bare?: boolean }) {
  const t = useT();
  return (
    <>
      {p.groups.map((g) => (
        <Fragment key={g.purpose}>
          <View style={styles.head(bare)}>
            {bare ? (
              <Text variant="label" weight="bold" color="text-strong">
                {t(`app.tpl.purpose.${g.purpose}`)}
              </Text>
            ) : (
              <Text variant="title">{t(`app.tpl.purpose.${g.purpose}`)}</Text>
            )}
          </View>
          <PlaybookRows bare={bare}>
            {g.rows.map((r, i) => (
              <PlaybookTile
                key={r.id}
                first={i === 0}
                bare={bare}
                selected={bare && r.id === p.open}
                icon="file-text"
                title={r.name}
                description={r.last}
                onPress={() => p.onOpen(r.id)}
              />
            ))}
          </PlaybookRows>
        </Fragment>
      ))}
    </>
  );
}

/** The templates in the desk's list pane (a tablet or a computer), with Add in its head. */
export function TemplatesPane({
  p,
  load,
  offline,
  onRetry,
}: {
  p: TemplateListProps;
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
}) {
  const t = useT();
  return (
    <PaneBody
      head={
        <PaneHead
          title={t('app.tpl.title')}
          tools={
            // One quiet "+" as the inbox's pane has, its words read aloud: the title keeps its room.
            <IconButton
              icon="plus"
              label={t('app.tpl.add')}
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
      <TemplateList p={p} bare />
    </PaneBody>
  );
}

const styles = StyleSheet.create((theme) => ({
  // In a pane the headings line up with the rows' own padding.
  head: (bare: boolean) => ({
    paddingHorizontal: bare ? theme.space['space-4'] : 0,
    paddingTop: bare ? theme.space['space-3'] : 0,
  }),
}));

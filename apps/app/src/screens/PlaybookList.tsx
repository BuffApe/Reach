import { useT } from '@buffcore/i18n/react';
import { type IconName, SettingRow, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { PaneHead } from '../../../../design/components/ListDetail.tsx';
import { PlaybookRows, PlaybookTile } from '../../../../design/components/PlaybookTile.tsx';
import type { Load } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';

/** One playbook in the list: what it does in a line, and what it did or what it still needs. */
export interface PlaybookRow {
  id: string;
  icon: IconName;
  name: string;
  /** What it does, in one line. */
  line: string;
  /** What a running one did ("4 sent"), through `t()` by the route. */
  end?: string;
  /** What it needs before it can turn on ("Needs a yes"). */
  need?: string;
  unavailable?: boolean;
}

export interface PlaybookListProps {
  running: readonly PlaybookRow[];
  ready: readonly PlaybookRow[];
  existing?: readonly PlaybookRow[];
  /** The small-business playbooks, after the first release: there to read. */
  later: readonly PlaybookRow[];
  onOpen: (id: string) => void;
  /** The playbook open beside the list on a tablet or a computer: its row is marked. */
  open?: string;
  /** Copy a playbook another founder shared; without it the row is left out (nothing to copy from yet). */
  onShared?: () => void;
  onSentence: () => void;
}

/**
 * The playbooks, as rows in a card under each heading: what is running, what is ready, what comes
 * after the first release, then a shared one or one said in a sentence. In a desk pane the rows
 * run plain, since the pane is already the card.
 */
export function PlaybookList({ p, bare = false }: { p: PlaybookListProps; bare?: boolean }) {
  const t = useT();
  // In a desk pane a section's head is `label` 620, under the pane's own head (DESIGN.md, Card).
  const head = (text: string, help?: string) => (
    <View style={styles.head(bare)}>
      {bare ? (
        <Text variant="label" weight="bold" color="text-strong">
          {text}
        </Text>
      ) : (
        <Text variant="title">{text}</Text>
      )}
      {help ? (
        <Text variant="body-sm" color="text-muted">
          {help}
        </Text>
      ) : null}
    </View>
  );
  const rows = (list: readonly PlaybookRow[]) => (
    <PlaybookRows bare={bare}>
      {list.map((r, i) => (
        <PlaybookTile
          key={r.id}
          icon={r.icon}
          title={r.name}
          description={r.line}
          end={r.end}
          need={r.need}
          first={i === 0}
          bare={bare}
          selected={bare && r.id === p.open}
          disabled={r.unavailable}
          onPress={r.unavailable ? undefined : () => p.onOpen(r.id)}
        />
      ))}
    </PlaybookRows>
  );
  return (
    <>
      {head(t('app.playbooks.running'))}
      {rows(p.running)}
      {head(t('app.playbooks.ready'))}
      {rows(p.ready)}
      {p.existing?.length ? (
        <>
          {head(t('app.starters.ready.existing'))}
          {rows(p.existing)}
        </>
      ) : null}
      {p.later.length > 0 ? (
        <>
          {head(t('app.playbooks.later'), t('app.playbooks.laterHelp'))}
          {rows(p.later)}
        </>
      ) : null}
      {head(t('app.playbooks.own'))}
      <View style={styles.own(bare)}>
        {p.onShared ? (
          <SettingRow
            first
            icon="copy"
            label={t('app.playbooks.shared')}
            help={t('app.playbooks.sharedHelp')}
            onPress={p.onShared}
          />
        ) : null}
        <SettingRow
          first={!p.onShared}
          icon="sparkles"
          label={t('app.playbooks.sentence')}
          help={t('app.playbooks.sentenceHelp')}
          onPress={p.onSentence}
        />
      </View>
    </>
  );
}

/** The list in the desk's list pane (a tablet or a computer), beside the open playbook. */
export function PlaybooksPane({
  p,
  load,
  offline,
  onRetry,
}: {
  p: PlaybookListProps;
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
}) {
  const t = useT();
  return (
    <PaneBody
      head={<PaneHead title={t('app.playbooks.title')} />}
      load={load}
      offline={offline}
      onRetry={onRetry}
    >
      <PlaybookList p={p} bare />
    </PaneBody>
  );
}

const styles = StyleSheet.create((theme) => ({
  // In a pane the headings line up with the rows' own padding.
  head: (bare: boolean) => ({
    gap: theme.space['space-1'],
    paddingHorizontal: bare ? theme.space['space-4'] : 0,
    paddingTop: bare ? theme.space['space-3'] : 0,
  }),
  own: (bare: boolean) => ({ paddingHorizontal: bare ? theme.space['space-4'] : 0 }),
}));

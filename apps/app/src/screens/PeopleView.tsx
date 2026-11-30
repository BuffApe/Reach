import { useT } from '@buffcore/i18n/react';
import { Button, IconButton, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { Consent } from '../../../../design/components/ConsentChip.tsx';
import { EmptyState } from '../../../../design/components/EmptyState.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { PaneHead } from '../../../../design/components/ListDetail.tsx';
import { OwnerLine } from '../../../../design/components/OwnerLine.tsx';
import { SearchField } from '../../../../design/components/SearchField.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { Summary, TagChips } from './PeopleFilters.tsx';
import { PeopleRows } from './PeopleRows.tsx';
import { PaneBody, useDesk } from './PeopleSection.tsx';

export interface PersonRow {
  id: string;
  name: string;
  /** Their face's hue, the same on every screen; left out, it is drawn from their name. */
  hue?: number;
  /** What they are to the business (C-115), before their tags. */
  kind?: string;
  /** Their tags, joined by the route. */
  tags: string;
  /** Their email consent: its look and its words. */
  consent: Consent;
  consentLabel: string;
}

export interface PeopleViewProps {
  /** Counts, formatted with `Intl` by the route. */
  total: string;
  agreed: string;
  rows: readonly PersonRow[];
  /** The person open beside the list (a tablet or computer): their row is selected. */
  chosen?: string;
  search: string;
  /** The chip chosen: "all", a kind or a tag. */
  tag: string;
  tags: readonly { id: string; label: string }[];
  load?: Load;
  offline?: boolean;
  /** There is nobody in yet. */
  empty?: boolean;
  onRetry?: () => void;
  onSearch: (value: string) => void;
  onTag: (tag: string) => void;
  onOpen: (id: string) => void;
  onImport: () => void;
  onConsent: () => void;
  /** A Watcher reads (C-125): no way to bring people in, and who does it, with the Owner's face. */
  readOnly?: boolean;
  owner?: FacePerson & { first: string };
  /** Topics (C-059); left out until that screen is built. */
  onTopics?: () => void;
}

/**
 * Your people (C-006), in look C. On a phone, a page: the large title with its one muted line of how
 * many are in and who said yes (Topics at its end) 4 px under it, then the search pill, the kinds
 * and tags, and the list in one white card, 16 px apart (PEOPLE-18). On a tablet or computer, the
 * desk's list pane: its head with the count, who said yes, the search with "Bring in people" beside
 * it, the filter, and the rows edge to edge. Each person is a face, their name and tags, and what
 * they said about email when it isn't a yes.
 */
export function PeopleView(p: PeopleViewProps) {
  return useDesk() ? <PeoplePane {...p} /> : <PeoplePage {...p} />;
}

function PeoplePage(p: PeopleViewProps) {
  const t = useT();
  return (
    <PageFrame
      top
      title={t('app.people.title')}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        p.empty || p.readOnly ? undefined : (
          <Button size="lg" disabled={p.offline} onPress={p.onImport}>
            {t('app.people.import')}
          </Button>
        )
      }
    >
      {p.empty ? (
        <Empty {...p} />
      ) : (
        <View style={styles.page}>
          <Find {...p} />
          <List {...p} />
        </View>
      )}
    </PageFrame>
  );
}

function PeoplePane(p: PeopleViewProps) {
  const t = useT();
  const ready = (p.load ?? 'ready') === 'ready';
  const head = (
    <>
      <PaneHead title={t('app.people.title')} count={p.empty ? undefined : p.total} />
      {ready && !p.empty ? (
        <View style={styles.tools}>
          <Find {...p} desk />
        </View>
      ) : null}
    </>
  );
  return (
    <PaneBody head={head} load={p.load} offline={p.offline} onRetry={p.onRetry}>
      {p.empty ? (
        <View style={styles.empty}>
          <Empty {...p} />
        </View>
      ) : (
        <List {...p} />
      )}
    </PaneBody>
  );
}

/** Nobody in yet: the way in. */
function Empty(p: PeopleViewProps) {
  const t = useT();
  return (
    <EmptyState
      icon="users"
      title={t('app.people.empty.title')}
      body={t('app.people.empty.body')}
      {...(p.readOnly ? {} : { actionLabel: t('app.people.import'), onAction: p.onImport })}
    />
  );
}

/**
 * Who agreed and Topics; for a Watcher, who brings people in; the search (with "Bring in people"
 * beside it on the desk, for anyone else); the tags.
 */
function Find(p: PeopleViewProps & { desk?: boolean }) {
  const t = useT();
  // No label over it: a pill on a phone, the box on a desk (SYS-16).
  const search = (
    <SearchField
      label={t('app.people.search')}
      hint={t('app.people.searchHint')}
      value={p.search}
      onChange={p.onSearch}
      shape={p.desk ? 'box' : 'pill'}
    />
  );
  return (
    <>
      <Summary
        text={
          p.desk
            ? t('app.people.summaryDesk', { agreed: p.agreed })
            : t('app.people.summary', { total: p.total, agreed: p.agreed })
        }
        under={!p.desk}
        onOpen={p.onConsent}
        topics={p.onTopics ? t('app.topics.title') : undefined}
        onTopics={p.onTopics}
      />
      {p.readOnly && p.owner ? (
        <OwnerLine owner={p.owner}>{t('app.people.watcher', { first: p.owner.first })}</OwnerLine>
      ) : null}
      {p.desk && !p.readOnly ? (
        <View style={styles.search}>
          <View style={styles.fill}>{search}</View>
          <IconButton
            icon="user-plus"
            variant="secondary"
            label={t('app.people.import')}
            disabled={p.offline}
            onPress={p.onImport}
          />
        </View>
      ) : (
        search
      )}
      <TagChips tags={p.tags} selected={p.tag} onSelect={p.onTag} />
    </>
  );
}

function List(p: PeopleViewProps) {
  const t = useT();
  const desk = useDesk();
  if (p.rows.length === 0) {
    return (
      <View style={styles.none(desk)}>
        <Text color="text-muted">{t('app.people.none')}</Text>
      </View>
    );
  }
  return <PeopleRows rows={p.rows} chosen={p.chosen} onOpen={p.onOpen} />;
}

const styles = StyleSheet.create((theme) => ({
  fill: { flex: 1, minWidth: 0 },
  /** The phone page's blocks, 16 px apart: the summary, the search, the chips, the list. */
  page: { gap: theme.space['space-4'] },
  /** Under the pane's head, in line with its title. */
  tools: {
    gap: theme.space['space-3'],
    paddingHorizontal: theme.space['space-5'],
    paddingBottom: theme.space['space-3'],
  },
  /** "Bring in people" beside the field, level with it. */
  search: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  empty: { padding: theme.space['space-5'] },
  none: (desk: boolean) => ({ paddingHorizontal: desk ? theme.space['space-5'] : 0 }),
}));

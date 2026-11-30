import { useT } from '@buffcore/i18n/react';
import { Button, IconButton, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ConversationRow } from '../../../../design/components/ConversationRow.tsx';
import { PaneHead } from '../../../../design/components/ListDetail.tsx';
import { SearchField } from '../../../../design/components/SearchField.tsx';
import { useRowProps } from './InboxRows.tsx';
import type { InboxLoad, InboxRow } from './inbox-types.ts';
import { PageFrame } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { useSize } from './size.tsx';

export interface InboxSearchViewProps extends InboxLoad {
  query: string;
  /** What she searched for; empty until she does. */
  searched: string;
  /** The conversations found, the best first, each with the email that matched. */
  results: readonly InboxRow[];
  /** The thread open beside the results (a tablet or computer). */
  open?: string;
  onQuery: (text: string) => void;
  onFind: () => void;
  onOpen: (id: string) => void;
  onBack: () => void;
}

/**
 * Plain-word search (C-020), `/inbox/search`: she types the way she would ask a friend ("the
 * investor I met at demo day") and gets the conversations that match, the best first, each with
 * the email that matched. On a phone it is pushed with the tab bar kept; on a computer it takes
 * the list pane.
 */
export function InboxSearchView(p: InboxSearchViewProps) {
  const t = useT();
  const size = useSize();
  const content = <Found {...p} desk={size !== 'phone'} />;
  if (size === 'phone') {
    return (
      <PageFrame
        title={t('app.inbox.search')}
        // Its name sits in the bar beside back, so the field comes first (INBOX-05).
        inBar
        onBack={p.onBack}
        load={p.load}
        offline={p.offline}
        onRetry={p.onRetry}
      >
        {content}
      </PageFrame>
    );
  }
  const close = <IconButton icon="x" label={t('app.close')} size="sm" onPress={p.onBack} />;
  return (
    <PaneBody
      head={<PaneHead title={t('app.inbox.search')} tools={close} />}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      {content}
    </PaneBody>
  );
}

/** The field, then the hint before she searches, or how many were found and the rows. */
function Found(p: InboxSearchViewProps & { desk: boolean }) {
  const t = useT();
  const row = useRowProps();
  const rows = p.results.map((r, i) => (
    <ConversationRow
      key={r.id}
      {...row(r)}
      // A phone's line two is the words that matched, not the subject.
      subject={p.desk ? r.subject : undefined}
      density={p.desk ? 'desk' : 'phone'}
      selected={p.desk && r.id === p.open}
      divider={i > 0}
      onPress={() => p.onOpen(r.id)}
    />
  ));
  return (
    <>
      <View style={styles.field(p.desk)}>
        <View style={styles.fill}>
          {/* A phone's search is a pill, as its composer's field is; a computer's keeps the box. */}
          <SearchField
            label={t('app.search.label')}
            hint={t('app.search.hint')}
            value={p.query}
            onChange={p.onQuery}
            onSubmit={p.query.trim() === '' ? undefined : p.onFind}
            shape={p.desk ? 'box' : 'pill'}
          />
        </View>
        <Button size="md" variant="secondary" disabled={p.query.trim() === ''} onPress={p.onFind}>
          {t('app.search.go')}
        </Button>
      </View>
      <View style={styles.said(p.desk)}>
        <Text variant="label" color="text-muted">
          {p.searched
            ? t('app.search.found', { count: p.results.length, query: p.searched })
            : t('app.search.how')}
        </Text>
      </View>
      {rows.length === 0 ? null : p.desk ? (
        <View style={styles.rows}>{rows}</View>
      ) : (
        <Card flush>{rows}</Card>
      )}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** On a desk, 16 px in, with the pane's head and the rows' faces (SYS-18). */
  field: (desk: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingHorizontal: desk ? theme.space['space-4'] : 0,
  }),
  fill: { flex: 1, minWidth: 0 },
  said: (desk: boolean) => ({ paddingHorizontal: desk ? theme.space['space-4'] : 0 }),
  rows: { paddingHorizontal: theme.space['space-1'] },
}));

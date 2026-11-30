// The team's desk drawn from its sample data (DeskData.showcase.ts): the views column, the list, an
// open message and the person, for the showcases of the row, the views column, the desk and the
// person. The thread's own parts (timeline, draft, composer) have showcases of their own.
import { useLocale, useT } from '@buffcore/i18n/react';
import { Icon, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ConversationRow } from './ConversationRow.tsx';
import {
  type DeskSample,
  deskBalance,
  deskGroups,
  deskMates,
  deskRows,
} from './DeskData.showcase.ts';
import { Face } from './Face.tsx';
import { PaneHead } from './ListDetail.tsx';
import { ProfileHeader } from './ProfileHeader.tsx';
import { navItems, noop } from './ShowcaseKit.showcase.tsx';
import { SideRail } from './SideRail.tsx';

/** The desk's sample content, passed down from the scene (its data). */
interface Sampled {
  sample: DeskSample;
}

/** A pane's content that scrolls inside it, as the desk's panes do. */
export function Scroll({ children }: { children: ReactNode }) {
  return <ScrollView style={styles.fill}>{children}</ScrollView>;
}

/** A pane on the canvas, of a given width (or the full width), for a part shown on its own. */
export function Pane({ width, children }: { width?: number; children: ReactNode }) {
  return (
    <View style={styles.canvas}>
      <View style={styles.pane(width)}>{children}</View>
    </View>
  );
}

/** The rows of For me, 4 px in from the pane's sides, as on the desk. */
export function RowsSample({ sample, density = 'desk' }: Sampled & { density?: 'desk' | 'phone' }) {
  const t = useT();
  return (
    <View style={styles.rows}>
      {deskRows(t, sample, density).map((row) => (
        <ConversationRow key={row.name} {...row} onPress={noop} />
      ))}
    </View>
  );
}

/** The list pane: its head ("For me 4") and the rows. */
export function ListSample({ sample, density = 'desk' }: Sampled & { density?: 'desk' | 'phone' }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <View style={styles.fill}>
      <PaneHead
        title={t('design.desk.forMe')}
        count={new Intl.NumberFormat(locale).format(4)}
        tools={<Icon name="filter" size="sm" color="text-muted" />}
      />
      <Scroll>
        <RowsSample sample={sample} density={density} />
      </Scroll>
    </View>
  );
}

/** The views column of the inbox, with Maya's view chosen. */
export function ViewsSample({ sample, sections }: Sampled & { sections?: boolean }) {
  const t = useT();
  const { locale } = useLocale();
  const views = deskGroups(t, sample, locale);
  // With the five sections first, the open view wears the chip and Inbox is ink (Q18, SYS-11).
  return (
    <SideRail
      business={sample.business}
      // A second workspace to switch to: the head is a button with its chevron (C-126).
      onBusiness={noop}
      searchLabel={t('design.desk.search')}
      newLabel={t('design.desk.new')}
      groups={sections ? [{ key: 'sections', items: navItems(t) }, ...views] : views}
      current="for-me"
      section={sections ? 'inbox' : undefined}
      onSelect={noop}
      teamHead={t('design.desk.team')}
      team={deskMates(t, sample)}
      balanceLabel={t('design.desk.balance')}
      balance={deskBalance(locale)}
    />
  );
}

/** The open thread: its subject, who has it, and Priya's message. */
export function ThreadSample({ sample }: Sampled) {
  const t = useT();
  const w = (key: string) => t(`design.desk.thread.${key}`);
  const priya = sample.rows[0];
  return (
    <View>
      <View style={styles.threadHead}>
        <Text variant="title" color="text-strong" numberOfLines={1}>
          {priya?.subject}
        </Text>
        <View style={styles.line}>
          <Icon name="mail" size="sm" color="text-muted" />
          <Text variant="caption" color="text-muted">
            {w('sub')}
          </Text>
        </View>
      </View>
      <View style={styles.message}>
        <View style={styles.line}>
          <Face name={priya?.name ?? ''} initials={priya?.initials} hue={priya?.hue} size={32} />
          <View style={styles.fill}>
            <Text variant="body-sm" weight="bold" color="text-strong">
              {priya?.name}
            </Text>
            <Text variant="caption" color="text-muted">
              {w('to')}
            </Text>
          </View>
          <Text variant="caption" color="text-muted">
            {w('time')}
          </Text>
        </View>
        <View style={styles.body}>
          {['body1', 'body2', 'body3'].map((key) => (
            <Text key={key} variant="body-sm" color="text-body">
              {w(key)}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

/** Priya in the person panel: her face, what she is, quiet buttons and the facts. */
export function PersonSample({ sample }: Sampled) {
  const t = useT();
  const w = (key: string) => t(`design.desk.person.${key}`);
  const priya = sample.rows[0];
  return (
    <ProfileHeader
      name={priya?.name ?? ''}
      initials={priya?.initials}
      hue={priya?.hue}
      kind={w('kind')}
      org={w('org')}
      email={w('email')}
      since={w('since')}
      actions={[
        { id: 'email', label: w('emailAction'), icon: 'mail' },
        { id: 'note', label: w('note'), icon: 'pencil' },
      ]}
      moreLabel={w('more')}
      onAction={noop}
      factsHead={w('about')}
      facts={['updates', 'lastCall', 'conversations'].map((key) => ({
        label: w(`${key}.label`),
        value: w(`${key}.value`),
      }))}
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  canvas: {
    alignItems: 'flex-start',
    padding: theme.space['space-2'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-canvas'],
  },
  pane: (width?: number) => ({
    width: width ?? '100%',
    maxWidth: '100%',
    overflow: 'hidden',
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  }),
  rows: { paddingHorizontal: theme.space['space-1'], paddingBottom: theme.space['space-1'] },
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  fill: { flex: 1, minWidth: 0 },
  threadHead: {
    gap: theme.space['space-1'],
    paddingTop: theme.space['space-3'],
    paddingBottom: theme.space['space-2'],
    paddingHorizontal: theme.space['space-6'],
  },
  message: { gap: theme.space['space-2'], padding: theme.space['space-6'] },
  /** The body lines up with the name, past the 32 px face. */
  body: {
    gap: theme.space['space-3'],
    paddingStart: theme.space['space-10'] + theme.space['space-1'],
  },
}));

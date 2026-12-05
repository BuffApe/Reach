import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, IconButton, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { PaneHead } from '../../../../design/components/ListDetail.tsx';
import { type InboxKindFilter, InboxKinds, InboxKindsMenu } from './InboxKinds.tsx';
import { InboxBar, type InboxBulk, InboxRows, type InboxRowsProps } from './InboxRows.tsx';
import { usePlaceLabel } from './inbox-rail.ts';
import type { InboxLoad, InboxPlace, InboxRow } from './inbox-types.ts';
import { PageFrame } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { useSize } from './size.tsx';

export interface InboxListViewProps extends InboxLoad {
  /** The view open: its word and count head the list. */
  place: InboxPlace;
  rows: readonly InboxRow[];
  /** The thread open beside the list (a tablet or computer). */
  open?: string;
  selected: readonly string[];
  /** Who "Hand to" hands to, by first name; left out for a watcher. */
  handTo?: string;
  onOpen: (id: string) => void;
  onSelect: (ids: string[]) => void;
  onBulk: (action: InboxBulk, ids: string[]) => void;
  /** Back to the views (a phone), or open them from the pane's head (a tablet). */
  onViews: () => void;
  onNew: () => void;
  onSearch: () => void;
  /** The filter by kind (C-115), or Sent's by who sent it (C-144); none on Drafts. */
  kinds?: InboxKindFilter;
  onKind?: (kind: string | null) => void;
  onKindMenu?: (open: boolean) => void;
}

/**
 * A view's conversations (C-020). On a phone, pushed from the views with the tab bar kept: the
 * view's name and count, the rows, and "New email" at the bottom until rows are chosen. On a
 * tablet, the list pane, whose head names the view and opens the views list; on a computer the
 * list pane beside the views column, where a row's face turns into its checkbox (SYS-12).
 */
export function InboxListView(p: InboxListViewProps) {
  const t = useT();
  const size = useSize();
  const label = usePlaceLabel()(p.place);
  // A kind chosen that nobody in this view is: the filter says so in place of the rows.
  const none = Boolean(p.kinds?.value) && p.rows.length === 0;
  const kindProps = {
    kinds: p.kinds,
    none,
    // Lined up with the rows when it sits over them; a bar or a pane's head brings its own edge.
    desk: size === 'tablet' || (size === 'desktop' && none),
    inBar: size === 'phone' && !none,
    atEnd: size !== 'tablet' && !none,
    onKind: p.onKind,
    onKindMenu: p.onKindMenu,
  };
  const kinds = <InboxKinds {...kindProps} />;
  // Kind's chip at a bar's end: its menu floats over the rows, drawn after them so it is on top.
  // Sent's "Open Sent like this each time" is the menu's last row, so nothing stands over the rows.
  const over = (list: ReactNode) =>
    kindProps.atEnd && p.kinds?.open ? (
      <View style={styles.over}>
        {list}
        <InboxKindsMenu {...kindProps} />
      </View>
    ) : (
      list
    );
  const list: InboxRowsProps = {
    view: p.place.key,
    address: p.place.address,
    rows: p.rows,
    open: p.open,
    selected: p.selected,
    handTo: p.handTo,
    density: size === 'phone' ? 'phone' : 'desk',
    onOpen: p.onOpen,
    onSelect: p.onSelect,
    onBulk: p.onBulk,
  };
  const rows = none ? null : <InboxRows {...list} />;
  if (size === 'phone') {
    return (
      // The view's name and count sit in the bar beside back, and Kind at its end, so the first row
      // comes right under them (INBOX-05). Nobody of the kind chosen: the filter says so in the page.
      <PageFrame
        title={label}
        inBar
        count={p.place.count || undefined}
        barEnd={none ? undefined : kinds}
        onBack={p.onViews}
        load={p.load}
        offline={p.offline}
        onRetry={p.onRetry}
        // While rows are chosen, their bar takes New email's place, in thumb reach (INBOX-14).
        wide={p.selected.length > 0}
        primary={
          p.selected.length > 0 ? (
            <InboxBar {...list} />
          ) : (
            <Button size="lg" disabled={p.offline} onPress={p.onNew}>
              {t('app.inbox.new')}
            </Button>
          )
        }
      >
        {none ? kinds : null}
        {over(p.rows.length > 0 ? <Card flush>{rows}</Card> : rows)}
      </PageFrame>
    );
  }
  const head =
    size === 'tablet' ? (
      <ViewsHead {...p} label={label} />
    ) : (
      // Kind sits in the pane's head on a computer, as on a phone's bar.
      <PaneHead title={label} count={p.place.count} tools={none ? undefined : kinds} />
    );
  return (
    <PaneBody head={head} load={p.load} offline={p.offline} onRetry={p.onRetry}>
      {size === 'desktop' && !none ? null : kinds}
      {over(rows)}
    </PaneBody>
  );
}

/** A tablet's list head: the view's name opens the views list; search and the pen at the end. */
function ViewsHead(p: InboxListViewProps & { label: string }) {
  const t = useT();
  return (
    <View style={styles.head}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('app.inbox.views', { name: p.label })}
        onPress={p.onViews}
        style={(s: { pressed: boolean; focused?: boolean }) => [
          styles.views,
          styles.focus(s.focused),
        ]}
      >
        <Text variant="body-lg" weight="semibold" color="text-strong" numberOfLines={1}>
          {p.label}
        </Text>
        {p.place.count ? (
          <Text variant="label" weight="regular" color="text-muted">
            {p.place.count}
          </Text>
        ) : null}
        <Icon name="chevron-down" size="sm" color="text-muted" />
      </Pressable>
      <View style={styles.fill} />
      <IconButton icon="search" label={t('app.inbox.search')} size="sm" onPress={p.onSearch} />
      <IconButton icon="pencil" label={t('app.inbox.new')} size="sm" onPress={p.onNew} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** The same height and padding as a pane's head (`PaneHead`). */
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
    height: theme.size.target + theme.space['space-3'],
    // The view's name starts 16 px in, with the rows' faces (SYS-18).
    paddingStart: theme.space['space-2'],
    paddingEnd: theme.space['space-3'],
  },
  views: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-2'],
    borderRadius: theme.radius['radius-control'],
  },
  fill: { flex: 1 },
  /** The rows, and Kind's menu floating over their top. */
  over: { position: 'relative', zIndex: 1 },
}));

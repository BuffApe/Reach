import { useT } from '@buffcore/i18n/react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import {
  FilterBar,
  type FilterKeep,
  FilterMenu,
} from '../../../../design/components/FilterBar.tsx';

/** The filter by kind (C-115): the kinds of the people she talks to, the one chosen, its menu. */
export interface InboxKindFilter {
  options: readonly { id: string; label: string }[];
  value?: string;
  open: boolean;
  /** A filter of its own in the same place, Sent's "Sent by" (C-144): its name and its words. */
  words?: { label: string; any: string; emptyTitle: string; emptyBody: string };
  /** Under the menu's choices, Sent's "Open Sent like this each time" (C-144), checked once made. */
  keep?: FilterKeep;
}

export interface InboxKindsProps {
  kinds?: InboxKindFilter;
  /** The view has no row of the kind chosen: the bar says so, and offers to clear it. */
  none: boolean;
  desk: boolean;
  /** In a phone's bar, at its end: the chip keeps the page's gutter from the screen's edge. */
  inBar?: boolean;
  /**
   * At the end of a phone's bar or a computer's pane head: the chip alone, since the menu's
   * Everyone clears it, so the view's name keeps its room. Its menu is `InboxKindsMenu`, which the
   * list draws over its rows.
   */
  atEnd?: boolean;
  onKind?: (kind: string | null) => void;
  onKindMenu?: (open: boolean) => void;
}

/** The filter, which chip opens and what a choice does: the bar's and the menu's. */
const menuOf = (p: InboxKindsProps, k: InboxKindFilter, t: ReturnType<typeof useT>) => ({
  filters: [
    {
      id: 'kind',
      label: k.words?.label ?? t('app.inbox.kind.filter'),
      options: k.options,
      value: k.value,
    },
  ],
  openId: k.open ? 'kind' : null,
  onOpen: (id: string | null) => p.onKindMenu?.(id === 'kind'),
  onChange: (_: string, option: string | null) => p.onKind?.(option),
  keep: k.keep,
});

/**
 * The kinds to show, open from a chip at the end of a bar or a pane's head: floating from the end
 * over the top of the rows it comes after (the app's frame lays the page over its bar).
 */
export function InboxKindsMenu(p: InboxKindsProps) {
  const t = useT();
  const k = p.kinds;
  if (!k?.open || k.options.length === 0) return null;
  const any = k.words?.any ?? t('app.inbox.kind.any');
  return <FilterMenu {...menuOf(p, k, t)} any={any} at="end" place="over" />;
}

/**
 * One quiet "Kind" chip above a view's rows; it opens the kinds to show only one. Nothing shows
 * until her conversations have a kind to choose.
 */
export function InboxKinds(p: InboxKindsProps) {
  const t = useT();
  const k = p.kinds;
  if (!k || k.options.length === 0) return null;
  const chosen = k.options.find((o) => o.id === k.value);
  return (
    <View style={styles.bar(p.desk, Boolean(p.inBar))}>
      <FilterBar
        {...menuOf(p, k, t)}
        onClear={() => p.onKind?.(null)}
        status={p.none && chosen ? 'empty' : 'ready'}
        at={p.atEnd ? 'bar-end' : 'rows'}
        words={{
          any: k.words?.any ?? t('app.inbox.kind.any'),
          clear: t('app.inbox.kind.clear'),
          loading: t('app.load.title'),
          loadingBody: t('app.load.body'),
          emptyTitle: k.words?.emptyTitle ?? t('app.inbox.kind.emptyTitle'),
          emptyBody:
            k.words?.emptyBody ?? t('app.inbox.kind.emptyBody', { kind: chosen?.label ?? '' }),
          errorTitle: t('app.load.error.title'),
          errorBody: t('app.load.error.body'),
          retry: t('app.load.retry'),
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /**
   * On the desk the chip lines up with the rows' faces; a phone's page already has its margin, and
   * in a phone's bar the chip's end keeps the gutter that back's 44 px tap gives the start. It sits
   * above the rows that follow, so the Kind menu floats over them.
   */
  bar: (desk: boolean, inBar: boolean) => ({
    paddingStart: desk ? theme.space['space-4'] : 0,
    paddingEnd: desk ? theme.space['space-4'] : inBar ? theme.space['space-3'] : 0,
    zIndex: 1,
  }),
}));

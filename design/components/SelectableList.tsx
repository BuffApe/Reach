import { Banner, Button, Icon, type IconName, Text } from '@buffcore/ui';
import { useRef } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { CheckRow, type CheckRowContent } from '../parts/CheckRow.tsx';
import { EmptyState } from './EmptyState.tsx';

/**
 * One row: what it is called (for screen readers), and the row itself, drawn by the caller: as is,
 * or, with `checks="face"`, told when its checkbox stands in its face's place, so it hides the face.
 */
export interface SelectableItem {
  id: string;
  label: string;
  content: CheckRowContent;
}

/** What can be done to the selection ("Archive"); a verb. */
export interface SelectionAction {
  id: string;
  label: string;
}

/** The words of the list's own states, through the caller's `t()`. */
export interface SelectableWords {
  loading: string;
  loadingBody: string;
  emptyTitle: string;
  emptyBody: string;
  errorTitle: string;
  errorBody: string;
  retry: string;
}

export interface SelectionBarProps {
  /** "3 selected", formatted by the caller. */
  count: string;
  actions: readonly SelectionAction[];
  onAction: (id: string) => void;
  /** Leave out when everything is already selected. */
  selectAllLabel?: string;
  onSelectAll?: () => void;
  clearLabel: string;
  onClear: () => void;
  /** In the screen's action bar (a phone): no surface of its own, and the actions share one row. */
  docked?: boolean;
}

/**
 * What applies to the selection: how many, select all, the actions, and a way to let go. It is
 * drawn in ink on the panel, never the accent, so the screen's one primary keeps it (SYS-02).
 */
export function SelectionBar(p: SelectionBarProps) {
  const docked = p.docked ?? false;
  return (
    <View accessibilityLiveRegion="polite" style={styles.bar(docked)}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={p.clearLabel}
          onPress={p.onClear}
          style={styles.target}
        >
          <Icon name="x" size="md" color="text-strong" />
        </Pressable>
        <View style={styles.count}>
          <Text variant="label" color="text-strong">
            {p.count}
          </Text>
        </View>
        {p.selectAllLabel ? (
          <Button variant="ghost" size="lg" onPress={p.onSelectAll}>
            {p.selectAllLabel}
          </Button>
        ) : null}
      </View>
      <View style={styles.actions(docked)}>
        {p.actions.map((action) => (
          <View key={action.id} style={styles.action(docked)}>
            <Button
              variant="secondary"
              size={docked ? 'md' : 'lg'}
              fullWidth={docked}
              onPress={() => p.onAction(action.id)}
            >
              {action.label}
            </Button>
          </View>
        ))}
      </View>
    </View>
  );
}

export interface SelectableListProps {
  items: readonly SelectableItem[];
  /** The ids selected now. The list is controlled: it asks, the caller keeps the answer. */
  selected: readonly string[];
  onSelect: (ids: string[]) => void;
  /** A tap on a row when nothing is selected. */
  onOpen?: (id: string) => void;
  /**
   * Where the checkboxes are. `face` (a computer): in the face's place, on hover or focus, and on
   * every row once one is chosen, so faces lead the list at rest (SYS-12). `true`: a column on
   * every row. Left out (a phone): a column only while something is selected.
   */
  checks?: boolean | 'face';
  /** With `checks="face"`: the face's lane at the row's start, in px (`useFaceLane`). */
  faceLane?: number;
  /**
   * Where the bar sits: `top` of the list on a computer (the default), or `docked` in the screen's
   * action bar on a phone, in thumb reach however long the list: the caller draws it there, with
   * `selectionBarOf`, and the list draws none.
   */
  barAt?: 'top' | 'docked';
  actions: readonly SelectionAction[];
  onAction: (id: string, ids: string[]) => void;
  /** "3 selected", from a count, through the caller's `t()`. */
  countLabel: (count: number) => string;
  selectAllLabel: string;
  clearLabel: string;
  /** The list's own states: it is `ready` when it has rows to show. */
  status?: 'ready' | 'loading' | 'empty' | 'error';
  words: SelectableWords;
  emptyIcon?: IconName;
  onRetry?: () => void;
}

/**
 * A list whose rows can be chosen in bulk: a long press on a phone, the face's checkbox and
 * shift-click on a computer. Once something is chosen a tap chooses too, and the bar shows the count and the actions.
 * Rows are the caller's (`ConversationRow`, a person); it works inside `ListDetail`.
 */
export function SelectableList(p: SelectableListProps) {
  const anchor = useRef<string | null>(null);
  const ids = p.items.map((item) => item.id);
  const selecting = p.selected.length > 0;

  const toggle = (id: string, range: boolean) => {
    const from = anchor.current === null ? -1 : ids.indexOf(anchor.current);
    const to = ids.indexOf(id);
    anchor.current = id;
    if (range && from >= 0 && to >= 0) {
      const [low, high] = from < to ? [from, to] : [to, from];
      p.onSelect([...new Set([...p.selected, ...ids.slice(low, high + 1)])]);
      return;
    }
    p.onSelect(p.selected.includes(id) ? p.selected.filter((x) => x !== id) : [...p.selected, id]);
  };
  const shift = (event: unknown) => Boolean((event as { shiftKey?: boolean } | null)?.shiftKey);

  const status = p.status ?? 'ready';
  if (status === 'loading') {
    return (
      <Banner tone="info" icon="loader-circle" title={p.words.loading}>
        {p.words.loadingBody}
      </Banner>
    );
  }
  if (status === 'error') {
    return (
      <Banner
        tone="error"
        icon="circle-alert"
        title={p.words.errorTitle}
        action={
          <Button size="sm" variant="secondary" onPress={p.onRetry}>
            {p.words.retry}
          </Button>
        }
      >
        {p.words.errorBody}
      </Banner>
    );
  }
  if (status === 'empty' || p.items.length === 0) {
    return (
      <EmptyState
        icon={p.emptyIcon ?? 'users'}
        title={p.words.emptyTitle}
        body={p.words.emptyBody}
      />
    );
  }
  return (
    <View style={styles.list}>
      {selecting && p.barAt !== 'docked' ? <SelectionBar {...selectionBarOf(p)} /> : null}
      {p.items.map((item) => (
        <CheckRow
          key={item.id}
          label={item.label}
          content={item.content}
          on={p.selected.includes(item.id)}
          selecting={selecting}
          checks={p.checks}
          faceLane={p.faceLane}
          onCheck={(event) => toggle(item.id, shift(event))}
          onPress={(event) => (selecting ? toggle(item.id, shift(event)) : p.onOpen?.(item.id))}
          onLongPress={() => toggle(item.id, false)}
        />
      ))}
    </View>
  );
}

/** The bar's props for a list's selection, for a caller that docks the bar itself (a phone). */
export function selectionBarOf(p: SelectableListProps): SelectionBarProps {
  const ids = p.items.map((item) => item.id);
  return {
    count: p.countLabel(p.selected.length),
    actions: p.actions,
    onAction: (action) => p.onAction(action, [...p.selected]),
    selectAllLabel: p.selected.length < ids.length ? p.selectAllLabel : undefined,
    onSelectAll: () => p.onSelect(ids),
    clearLabel: p.clearLabel,
    onClear: () => p.onSelect([]),
    docked: p.barAt === 'docked',
  };
}

const styles = StyleSheet.create((theme) => ({
  list: { borderRadius: theme.radius['radius-panel'], overflow: 'hidden' },
  /** On a computer it floats over the rows on the panel; docked, the action bar is its surface. */
  bar: (docked: boolean) =>
    docked
      ? { width: '100%', gap: theme.space['space-1'] }
      : {
          zIndex: 1,
          gap: theme.space['space-2'],
          padding: theme.space['space-3'],
          backgroundColor: theme.color['surface-panel'],
          boxShadow: theme.shadow['shadow-overlay'],
        },
  top: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  count: { flex: 1, minWidth: 0 },
  actions: (docked: boolean) => ({
    flexDirection: 'row',
    flexWrap: docked ? 'nowrap' : 'wrap',
    gap: theme.space['space-2'],
  }),
  /** Docked, the actions share the row: each grows from its own width, and none wraps below. */
  action: (docked: boolean) => (docked ? { flexGrow: 1, flexShrink: 1 } : {}),
  target: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: theme.size.target,
    minHeight: theme.size.target,
  },
}));

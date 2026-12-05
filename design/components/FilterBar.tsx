import { Banner, Button, Text, TextField } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ANY, type FilterDef, type FilterKeep, FilterMenu } from '../parts/FilterMenu.tsx';
import { InkChip } from '../parts/InkChip.tsx';
import { EmptyState } from './EmptyState.tsx';

export type { FilterDef, FilterKeep, FilterOption } from '../parts/FilterMenu.tsx';
export { FilterMenu } from '../parts/FilterMenu.tsx';

/** The words of the bar's own states, through the caller's `t()`. */
export interface FilterWords {
  /** The menu's first choice, which turns a filter off ("Any"). */
  any: string;
  /** "Clear filters". */
  clear: string;
  loading: string;
  loadingBody: string;
  emptyTitle: string;
  emptyBody: string;
  errorTitle: string;
  errorBody: string;
  retry: string;
}

export interface FilterBarProps {
  filters: readonly FilterDef[];
  /** The filter whose menu is open, if any. The bar is controlled: it asks, the caller keeps it. */
  openId?: string | null;
  onOpen: (id: string | null) => void;
  /** A choice in a menu; `null` turns the filter off. */
  onChange: (id: string, option: string | null) => void;
  onClear: () => void;
  /** What the list below is doing. `empty` says nothing matches and offers to clear a filter. */
  status?: 'ready' | 'loading' | 'empty' | 'error';
  words: FilterWords;
  onRetry?: () => void;
  /** The list, shown when ready. */
  children?: ReactNode;
  /**
   * At a bar's end the chips stand alone: no Clear beside them (each menu's first choice turns its
   * filter off), and no menu: the page draws `FilterMenu` over its rows, from the end, since the
   * app's frame lays the page over its top bar. `rows` (the default) is above a list's rows.
   */
  at?: 'rows' | 'bar-end';
  /** A row under the open menu's choices that keeps the choice as how the list opens. */
  keep?: FilterKeep;
}

/**
 * Filters as chips; a chip opens a small menu of choices that floats over the list, the chosen one
 * with an ink check. A chosen filter's chip is solid. The list under it has its own states.
 */
export function FilterBar(p: FilterBarProps) {
  const used = p.filters.some((f) => f.value !== undefined);
  const status = p.status ?? 'ready';
  return (
    <View style={styles.bar}>
      <View style={styles.anchor}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {p.filters.map((f) => {
            const chosen = f.options.find((o) => o.id === f.value);
            const text = chosen ? `${f.label}: ${chosen.label}` : f.label;
            return (
              <Pressable
                key={f.id}
                accessibilityRole="button"
                accessibilityLabel={text}
                accessibilityState={{ expanded: f.id === p.openId, selected: Boolean(chosen) }}
                onPress={() => p.onOpen(f.id === p.openId ? null : f.id)}
                style={styles.tap}
              >
                <InkChip on={Boolean(chosen)}>{text}</InkChip>
              </Pressable>
            );
          })}
          {used && p.at !== 'bar-end' ? (
            <Button variant="ghost" size="lg" onPress={p.onClear}>
              {p.words.clear}
            </Button>
          ) : null}
        </ScrollView>
        {p.at === 'bar-end' ? null : (
          <FilterMenu
            filters={p.filters}
            openId={p.openId}
            any={p.words.any}
            onOpen={p.onOpen}
            onChange={p.onChange}
            keep={p.keep}
          />
        )}
      </View>
      {status === 'loading' ? (
        <Banner tone="info" icon="loader-circle" title={p.words.loading}>
          {p.words.loadingBody}
        </Banner>
      ) : status === 'error' ? (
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
      ) : status === 'empty' ? (
        <EmptyState icon="search" title={p.words.emptyTitle} body={p.words.emptyBody} />
      ) : (
        p.children
      )}
    </View>
  );
}

export interface SavedView {
  id: string;
  label: string;
}

export interface SavedViewsProps {
  views: readonly SavedView[];
  /** The view in use; `null` is no saved view ("Everyone"). */
  current: string | null;
  onSelect: (id: string | null) => void;
  /** The first chip, which is no saved view ("Everyone"). */
  allLabel: string;
  /** The filters now are not a saved view, or have changed from the one in use: offer to save. */
  canSave?: boolean;
  /** Said beside the save button when the view in use has changed ("Changed since you saved it"). */
  changedLabel?: string;
  saveLabel: string;
  onSave: () => void;
  /** The name is being asked for, after "Save this view". */
  naming?: boolean;
  name?: string;
  onName?: (name: string) => void;
  nameLabel: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** Saved views: a filter used often, kept with a name. "Save this view" asks for the name. */
export function SavedViews(p: SavedViewsProps) {
  const chip = (id: string | null, label: string) => (
    <Pressable
      key={id ?? ANY}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: id === p.current }}
      onPress={() => p.onSelect(id)}
      style={styles.tap}
    >
      <InkChip on={id === p.current}>{label}</InkChip>
    </Pressable>
  );
  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {chip(null, p.allLabel)}
        {p.views.map((v) => chip(v.id, v.label))}
      </ScrollView>
      {p.naming ? (
        <View style={styles.name}>
          <TextField label={p.nameLabel} value={p.name ?? ''} onChange={p.onName ?? (() => {})} />
          <Button size="lg" onPress={p.onConfirm}>
            {p.confirmLabel}
          </Button>
        </View>
      ) : p.canSave ? (
        <View style={styles.save}>
          {p.changedLabel ? (
            <Text variant="body-sm" color="text-muted">
              {p.changedLabel}
            </Text>
          ) : null}
          <Button variant="secondary" size="lg" onPress={p.onSave}>
            {p.saveLabel}
          </Button>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  bar: { gap: theme.space['space-2'] },
  chips: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  /** The chip looks small; its tap area is as tall as every other target. */
  tap: { minWidth: theme.size.target, minHeight: theme.size.target, justifyContent: 'center' },
  /** The chips and the menu that floats from them, above the list that follows. */
  anchor: { position: 'relative', zIndex: 2 },
  name: { gap: theme.space['space-2'] },
  save: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-3'],
  },
}));

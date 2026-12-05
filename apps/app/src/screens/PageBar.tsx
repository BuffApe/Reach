import { IconButton, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Back, type BackProps } from '../../../../design/parts/Back.tsx';
import { reachShadow } from '../../../../design/reach-tokens.ts';

/** BuffCore's `Page width="narrow"` column (frame.d.ts: "narrow 600"). */
export const NARROW = 600;

/** The bar's name is a level-2 heading, as BuffCore's TopBar's is, so the page's own comes after it. */
const HEADING = { accessibilityRole: 'header', 'aria-level': 2 } as const;

export interface PageBarProps {
  /** A task's bar (look C): on the panel, Close (or a later step's back) at the start, its name centered. */
  task?: boolean;
  /** Inside a sheet, which is the panel already: no edge of its own. */
  flat?: boolean;
  /** The bar's name: a task's, or a pushed list's ("For me"), beside back. */
  title?: string;
  /** Beside a pushed list's name, muted: how many wait. */
  count?: string;
  back?: BackProps;
  /** A task's Close, at the start. */
  close?: { label: string; onPress: () => void };
  /** At most one action, at the end (a list's filter, a thread's More). */
  end?: ReactNode;
  /** The column the bar lines up with on a computer: the page's narrow one, or its reading width. */
  width?: 'narrow' | 'reading';
}

/**
 * The bar over a pushed screen or a task (polish PC-04), with no hairline. A pushed screen's sits
 * on the canvas, as tall as BuffCore's top bar so back stays where a thread's is: back at the start,
 * then the list's name when it has one. A task's is 44 px. A task's sits on the panel with a soft
 * edge: Close at the start and its name in the middle, as look C's tasks are. On a
 * computer its start lines up with the page's column, never the window's.
 */
export function PageBar(p: PageBarProps) {
  const start = p.close ? (
    <IconButton icon="x" label={p.close.label} onPress={p.close.onPress} />
  ) : p.back ? (
    <Back {...p.back} />
  ) : null;
  const name = p.title ? (
    <Text
      variant="body-lg"
      weight="semibold"
      color="text-strong"
      numberOfLines={1}
      {...HEADING}
      align={p.task ? 'center' : undefined}
    >
      {p.title}
    </Text>
  ) : null;
  return (
    <View style={styles.bar(Boolean(p.task), Boolean(p.flat))}>
      <View style={styles.row(p.width ?? 'narrow', Boolean(p.task))}>
        {p.task ? (
          <>
            <View style={styles.side}>{start}</View>
            <View style={styles.fill}>{name}</View>
            <View style={[styles.side, styles.end]}>{p.end}</View>
          </>
        ) : (
          <>
            {start}
            <View style={styles.named}>
              {name}
              {p.count ? (
                <Text variant="body-lg" weight="regular" color="text-muted" tabular>
                  {p.count}
                </Text>
              ) : null}
            </View>
            {p.end}
          </>
        )}
      </View>
    </View>
  );
}

/**
 * A pushed screen's page, under its bar: it starts at the bar's edge, so there is as much room
 * under the bar's words as over them. BuffCore's Page opens with
 * `space-8` over its first block (frame.d.ts, comfortable); `gap` is the Page's own, kept here.
 */
export function UnderBar({ gap, children }: { gap: 'space-4' | 'space-6'; children: ReactNode }) {
  return <View style={styles.under(gap)}>{children}</View>;
}

const styles = StyleSheet.create((theme) => ({
  under: (gap: 'space-4' | 'space-6') => ({
    marginTop: -theme.space['space-8'],
    gap: theme.space[gap],
  }),
  /**
   * A task's bar is the panel with a soft edge under it; a pushed one is the canvas itself. In a
   * sheet it is the sheet's own surface, so it never draws a band of its own (dark mode raises it).
   */
  bar: (task: boolean, flat: boolean) =>
    flat
      ? { zIndex: 2 }
      : {
          zIndex: 2,
          paddingHorizontal: theme.space['space-1'],
          backgroundColor: theme.color[task ? 'surface-panel' : 'surface-canvas'],
          ...(task ? { boxShadow: reachShadow(theme, 'shadow-raised') } : {}),
        },
  /**
   * On a computer the row is the page's column and a little more, so back's chevron starts where
   * the content does (its glyph sits inside a 44 px tap area).
   */
  row: (width: 'narrow' | 'reading', task: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.space['space-1'],
    width: '100%' as const,
    maxWidth:
      (width === 'reading' ? theme.size['width-page'] : NARROW) + 2 * theme.space['space-3'],
    minHeight: task ? theme.size.target : theme.size['height-top-bar'],
    alignSelf: 'center' as const,
  }),
  side: { width: theme.size.target, alignItems: 'flex-start' as const },
  end: { alignItems: 'flex-end' as const },
  fill: { flex: 1, minWidth: 0 },
  named: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: theme.space['space-2'],
  },
}));

// What every Reach showcase view shares: a page titled with the component's name and its states
// side by side, each with a caption above it. Words arrive as props; the view's `t()` supplies them.
import { AppFrame, Page, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { NavItem } from './TabBar.tsx';

/** Taps do nothing in the showcase. */
export const noop = () => {};

export function Board({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AppFrame>
      <Page width="full" density="compact">
        <Text variant="heading-1">{title}</Text>
        <View style={styles.states}>{children}</View>
      </Page>
    </AppFrame>
  );
}

/** One state: its caption above it. `wide` takes the full row. */
export function State({
  caption,
  wide = false,
  children,
}: {
  caption: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.state(wide)}>
      <Text variant="caption" color="text-muted">
        {caption}
      </Text>
      {children}
    </View>
  );
}

/** The five sections, with their words from the caller's `t()`. */
export function navItems(t: (key: string) => string): NavItem[] {
  return [
    { key: 'home', icon: 'house', label: t('design.nav.home') },
    { key: 'people', icon: 'user', label: t('design.nav.people') },
    { key: 'inbox', icon: 'inbox', label: t('design.nav.inbox') },
    { key: 'reaches', icon: 'broadcast', label: t('design.nav.reaches') },
    { key: 'more', icon: 'grid', label: t('design.nav.more') },
  ];
}

/** A screen-sized box of a fixed height, outlined, for components that fill their parent. */
export function Stage({ height, children }: { height: number; children: ReactNode }) {
  return <View style={styles.stage(height)}>{children}</View>;
}

const styles = StyleSheet.create((theme) => ({
  stage: (height: number) => ({
    height,
    overflow: 'hidden',
    borderRadius: theme.radius['radius-panel'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: theme.color['surface-page'],
  }),
  states: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space['space-6'],
    alignItems: 'flex-start',
  },
  state: (wide: boolean) => ({
    gap: theme.space['space-2'],
    flexBasis: wide ? '100%' : theme.size['width-margin'],
    flexGrow: wide ? 0 : 1,
    minWidth: 0,
  }),
}));

import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** What the frame knows of a screen's title (PageFrame's props). */
export interface PageHeadProps {
  title: string;
  heading?: string | null;
  intro?: string;
  top?: boolean;
  inBar?: boolean;
}

/** What the page's heading says, if anything: the bar names a task and a pushed list. */
function headingOf(p: PageHeadProps, task: boolean, ready: boolean): string | undefined {
  if (p.top) return p.title;
  if (p.heading) return p.heading;
  if (task || p.inBar) return undefined;
  // A screen whose content has its own head still names itself while it loads or failed.
  if (p.heading === null && ready) return undefined;
  return p.title;
}

/**
 * The page's title, which the frame owns (polish PC-04): a section's large title on its top screen
 * (`heading-1`), 22 px on every pushed screen and task (`heading-3`), with its one muted line held
 * under it.
 */
export function PageHead({ p, task, ready }: { p: PageHeadProps; task: boolean; ready: boolean }) {
  const words = headingOf(p, task, ready);
  const intro = p.intro && ready ? <Text color="text-muted">{p.intro}</Text> : null;
  if (!words) return intro;
  const title = <Text variant={p.top ? 'heading-1' : 'heading-3'}>{words}</Text>;
  if (!intro) return title;
  return (
    <View style={styles.head}>
      {title}
      {intro}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The heading and its one line read as one block, as look C's task intro does. */
  head: { gap: theme.space['space-1'] },
}));

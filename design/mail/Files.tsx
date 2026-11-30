// A mail's attachments: each its glyph, name, kind and size, and one action (Open or Save).
import { Button, Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../components/Figure.tsx';
import { reachRadius, reachShadow } from '../reach-tokens.ts';
import type { MailFile } from './types.ts';

/**
 * The files that came with it, one well each. Images and PDFs open; other files are saved. Under a
 * phone's bubble, on the canvas, each is `raised`: a small panel with soft light, as a bubble is.
 */
export function MailFiles(p: {
  files: readonly MailFile[];
  onFile?: (id: string) => void;
  raised?: boolean;
}) {
  return (
    <View style={styles.files}>
      {p.files.map((f) => (
        <View
          key={f.id}
          style={[styles.file(Boolean(f.open)), p.raised ? styles.raised(Boolean(f.open)) : null]}
        >
          <Icon name={f.icon} size="md" color="text-muted" />
          <View style={styles.grow}>
            <Text variant="label" weight="semibold" color="text-strong">
              {f.name}
            </Text>
            <Figure tone="muted" size="sm">
              {f.meta}
            </Figure>
          </View>
          <Button size="sm" variant="ghost" onPress={() => p.onFile?.(f.id)}>
            {f.action}
          </Button>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  files: { gap: theme.space['space-2'] },
  /** The one open in the viewer sits on the hover well, with a firmer edge. */
  file: (open: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-1'],
    paddingStart: theme.space['space-3'],
    paddingEnd: theme.space['space-1'],
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color[open ? 'border-default' : 'border-hairline'],
    backgroundColor: open ? theme.color['surface-hover'] : undefined,
  }),
  raised: (open: boolean) => ({
    borderWidth: open ? theme.border['border-width-hairline'] : 0,
    backgroundColor: theme.color[open ? 'surface-hover' : 'surface-panel'],
    boxShadow: reachShadow(theme, 'shadow-raised'),
  }),
  grow: { flex: 1, minWidth: 0 },
}));

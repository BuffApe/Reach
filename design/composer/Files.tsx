import type { ColorToken } from '@buffcore/tokens';
import { Icon, IconButton, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../components/Figure.tsx';
import type { ComposerAttachment, ComposerProps } from './types.ts';

/** A file's glyph: a file, one still going up, or one over the limit (a glyph and a word). */
const LOOK: Record<NonNullable<ComposerAttachment['state']> | 'ready', [IconName, ColorToken]> = {
  ready: ['file-text', 'text-muted'],
  uploading: ['loader-circle', 'text-muted'],
  'too-big': ['circle-alert', 'error-ink'],
};

/** The files going with it, each with its size, how it is going (under its name), and a way to take it off. */
export function Files(p: ComposerProps) {
  if (!p.attachments?.length) return null;
  return (
    <View style={styles.files}>
      {p.attachments.map((a) => {
        const [icon, ink] = LOOK[a.state ?? 'ready'];
        return (
          <View key={a.id} style={styles.file}>
            <Icon name={icon} size="sm" color={ink} />
            <View style={styles.shrink}>
              <Text variant="label" color="text-strong" numberOfLines={1}>
                {a.name}
              </Text>
              {a.note ? (
                <Text variant="caption" weight="medium" color="text-body">
                  {a.note}
                </Text>
              ) : null}
            </View>
            {a.size ? (
              <View style={styles.keep}>
                <Figure tone="muted" size="sm">
                  {a.size}
                </Figure>
              </View>
            ) : null}
            <IconButton
              icon="x"
              label={`${p.words.remove} ${a.name}`}
              size="sm"
              onPress={() => p.onRemove?.(a.id)}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  files: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-2'] },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    maxWidth: '100%',
    paddingStart: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  shrink: { flexShrink: 1, minWidth: 0 },
  /** A size stays on one line ("61 MB"); the name gives way first. */
  keep: { flexShrink: 0 },
}));

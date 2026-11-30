// A cleaned mail's blocks: headings, paragraphs, the sender's pictures (shown, or waiting in their
// place) and links that show the real address they go to.
import { focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachRadius } from '../reach-tokens.ts';
import type { MailBlock, MailBodyProps } from './types.ts';

type BlockProps = Pick<MailBodyProps, 'images' | 'size' | 'onLink' | 'words'> & {
  block: MailBlock;
};

/** One block, drawn with the theme's type: never the sender's fonts or colors. */
export function Block({ block, images, size = 'body-sm', onLink, words }: BlockProps) {
  switch (block.kind) {
    case 'heading':
      return (
        <Text variant={size === 'body' ? 'body-lg' : 'title'} color="text-strong">
          {block.text}
        </Text>
      );
    case 'para':
      return <Text variant={size}>{block.text}</Text>;
    case 'image':
      return <Picture alt={block.alt} shown={images === 'shown'} waiting={words.imageWaiting} />;
    case 'link':
      return (
        <LinkOut text={block.text} address={block.address} onPress={() => onLink?.(block.id)} />
      );
  }
}

/** The sender's picture: drawn in its place, or a quiet box saying it waits. */
function Picture({ alt, shown, waiting }: { alt: string; shown: boolean; waiting: string }) {
  return (
    <View style={styles.figure}>
      <View role="img" aria-label={shown ? alt : waiting} style={styles.picture(shown)}>
        <Icon name="image" size="lg" color="text-muted" />
        {shown ? null : (
          <Text variant="caption" weight="medium" color="text-muted">
            {waiting}
          </Text>
        )}
      </View>
      {shown ? (
        <Text variant="caption" color="text-muted">
          {alt}
        </Text>
      ) : null}
    </View>
  );
}

/** A link's words, and under them the address it really goes to. */
function LinkOut(p: { text: string; address: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${p.text}, ${p.address}`}
      onPress={p.onPress}
      style={(s: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        styles.link(s.pressed || Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.grow}>
        <Text variant="label" weight="semibold" color="text-strong">
          {p.text}
        </Text>
        <View style={styles.address}>
          <Icon name="globe" size="sm" color="text-muted" />
          <View style={styles.grow}>
            <Text variant="caption" color="text-muted" numberOfLines={1}>
              {p.address}
            </Text>
          </View>
        </View>
      </View>
      <Icon name="arrow-up-right" size="sm" color="text-muted" />
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  figure: { gap: theme.space['space-1'] },
  /** A shown picture fills its place with a soft tint; a waiting one is a quiet outlined well. */
  picture: (shown: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['space-1'],
    aspectRatio: 2,
    maxHeight: 280,
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: shown ? 0 : theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: shown ? theme.tokens['face-6'] : theme.color['surface-sunken'],
  }),
  link: (hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space['space-3'],
    maxWidth: '100%',
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-2'],
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color[hovered ? 'surface-hover' : 'surface-sunken'],
  }),
  grow: { flexShrink: 1, minWidth: 0 },
  address: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));

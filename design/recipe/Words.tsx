import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachRadius } from '../reach-tokens.ts';

/**
 * An email's words with each `{variable}` drawn as a chip, as the update card draws them
 * (ApprovalCard): the variable's name on the ink wash, never raw braces. At `body` where the words
 * are the email itself (a template's preview and its editor, SEND-15).
 */
export function Words({
  text,
  variant = 'body-sm',
  numberOfLines,
}: {
  text: string;
  variant?: 'body' | 'body-sm';
  numberOfLines?: number;
}) {
  return (
    <Text variant={variant} color="text-body" numberOfLines={numberOfLines}>
      {text.split(/(\{[^}]+\})/).map((piece, i) =>
        i % 2 === 1 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move.
          <View key={i} style={styles.chip}>
            <Text variant={variant} weight="semibold" color="text-strong">
              {piece.slice(1, -1)}
            </Text>
          </View>
        ) : (
          piece
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create((theme) => ({
  chip: {
    paddingHorizontal: theme.space['space-1'],
    borderRadius: reachRadius(theme, 'radius-key'),
    backgroundColor: theme.tokens['ink-wash'],
  },
}));

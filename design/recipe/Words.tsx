import { Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachRadius } from '../reach-tokens.ts';

/**
 * A variable with no value, as `VariableChip` draws it (C-135): its glyph inside the chip, empty in
 * `attention-ink`, unknown in `error-ink`, and read aloud with what that means.
 */
export interface HeldWord {
  state: 'empty' | 'unknown';
  label: string;
}

type Variant = 'body' | 'body-sm';

/**
 * A chip and the punctuation right after it ("{plan},"), held together, so the mark sits tight
 * against the chip and a line never starts with it.
 */
const PIECE = /(\{[^}]+\}[.,;:!?…)\]”’»]*)/;

/** A chip; `tight` when punctuation follows, its end padding halved so the mark sits close. */
function Chip(p: { name: string; variant: Variant; held?: HeldWord; tight?: boolean }) {
  const { name, variant, held } = p;
  const words = (
    <Text variant={variant} weight="semibold" color="text-strong">
      {name}
    </Text>
  );
  const look = [styles.chip, p.tight ? styles.tight : undefined];
  if (!held) return <View style={look}>{words}</View>;
  return (
    <View style={[...look, styles.held]} accessible accessibilityLabel={`${name}: ${held.label}`}>
      <Icon
        name={held.state === 'empty' ? 'circle-alert' : 'circle-help'}
        size="sm"
        color={held.state === 'empty' ? 'attention-ink' : 'error-ink'}
      />
      {words}
    </View>
  );
}

/**
 * An email's words with each `{variable}` drawn as a chip, as the update card draws them
 * (ApprovalCard): the variable's name on the ink wash, never raw braces. At `body` where the words
 * are the email itself (a template's preview and its editor, SEND-15). A variable that `held`
 * names has no value: its chip carries the glyph, as `VariableChip`'s does, so the gap is seen.
 */
export function Words({
  text,
  variant = 'body-sm',
  numberOfLines,
  held,
}: {
  text: string;
  variant?: Variant;
  numberOfLines?: number;
  held?: Readonly<Record<string, HeldWord>>;
}) {
  return (
    <Text variant={variant} color="text-body" numberOfLines={numberOfLines}>
      {text.split(PIECE).map((piece, i) => {
        if (i % 2 === 0) return piece;
        const end = piece.lastIndexOf('}');
        const name = piece.slice(1, end);
        const tail = piece.slice(end + 1);
        const held1 = held?.[name.trim()];
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move.
        if (!tail) return <Chip key={i} name={name} variant={variant} held={held1} />;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move.
          <View key={i} style={styles.bound}>
            <Chip name={name} variant={variant} held={held1} tight />
            <Text variant={variant} color="text-body">
              {tail}
            </Text>
          </View>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create((theme) => ({
  chip: {
    paddingHorizontal: theme.space['space-1'],
    borderRadius: reachRadius(theme, 'radius-key'),
    backgroundColor: theme.tokens['ink-wash'],
  },
  tight: { paddingEnd: theme.space['space-1'] / 2 },
  /** The glyph and the name on one baseline, as the words around them. */
  held: { flexDirection: 'row', alignItems: 'baseline', gap: theme.space['space-1'] },
  /** The chip and its punctuation as one piece of the line: neither leaves the other. */
  bound: { flexDirection: 'row', alignItems: 'baseline' },
}));

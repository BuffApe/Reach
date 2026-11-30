import { Button, IconButton, Sheet } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { extrasOf } from './extras.ts';
import type { ComposerProps } from './types.ts';

/**
 * The sheet's "+", at the start of the field's row: a tap offers what the mail can take beyond its
 * words (a file, a later time, the reminder), one row each; a tap on one opens its own sheet.
 * Nothing for a note, which takes none of them.
 */
export function More(p: ComposerProps & { locked: boolean }) {
  const [choosing, setChoosing] = useState(false);
  const extras = extrasOf(p);
  if (extras.length === 0) return null;
  const pick = (go: () => void) => {
    setChoosing(false);
    go();
  };
  return (
    <>
      <IconButton
        icon="plus"
        label={p.words.more ?? p.words.attach}
        size="sm"
        variant={choosing || p.open ? 'secondary' : undefined}
        disabled={p.locked}
        onPress={() => setChoosing(true)}
      />
      <Sheet
        open={choosing}
        title={p.words.more}
        onClose={() => setChoosing(false)}
        closeLabel={p.words.close ?? ''}
      >
        <View style={styles.list}>
          {extras.map((x) => (
            <Button
              key={x.key}
              size="lg"
              variant="secondary"
              icon={x.icon}
              fullWidth
              onPress={() => pick(x.onPress)}
            >
              {x.label}
            </Button>
          ))}
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  list: { gap: theme.space['space-2'] },
}));

import { Banner, Button, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { SentenceBoxProps } from './types.ts';

/** A sentence turned into steps: she says what should happen, and the steps come back to confirm. */
export function SentenceBox(p: SentenceBoxProps) {
  return (
    <View style={styles.box}>
      <TextField
        label={p.label}
        value={p.value}
        onChange={p.onChange}
        placeholder={p.hint}
        multiline
        rows={3}
        disabled={p.working}
      />
      {p.problem ? <Banner tone="attention" icon="circle-help" title={p.problem} /> : null}
      <Button
        variant="secondary"
        size="lg"
        icon="sparkles"
        loading={p.working}
        disabled={p.working || p.value.trim() === ''}
        onPress={p.onSubmit}
      >
        {p.buttonLabel}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-3'] },
}));
